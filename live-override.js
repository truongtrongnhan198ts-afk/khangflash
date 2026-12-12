/* KhangFlash Direct Loader + Reciprocal Idiom Antonyms (v3) */
(() => {
  'use strict';
  if (window.__KF_LIVE_OVERRIDE_BOOTED__) return; window.__KF_LIVE_OVERRIDE_BOOTED__ = true;
  const planParams = new URLSearchParams(location.search);
  const loadsDailyPlan = /^(schedule|dashboard)$/.test(document.body?.dataset.page || '')
    || (/^\/flashcard(?:\.html)?\/?$/.test(location.pathname)
      && (planParams.has('day') || planParams.get('lesson') === 'today'));
  const isVocabPage = /^\/(flashcard|flashcards|library|games|due|dashboard)(?:\.html)?\/?$/.test(location.pathname);
  // The local shim serves topic-only pages from their prebuilt deck.
  if (isVocabPage && !window.__KF_STATIC_TOPIC_ID__ && typeof window.fetch === 'function' && !window.__KF_EARLY_FETCH_HOOKED__) { window.__KF_EARLY_FETCH_HOOKED__ = true; const earlyOrigFetch = window.fetch.bind(window); window.fetch = async function(input, init) { const urlStr = typeof input === 'string' ? input : (input && input.url) || ''; let u = null; try { u = new URL(urlStr, location.origin); } catch {} if (u && u.pathname === '/data.json') { const topicId = getSingleTopicId(); if (topicId) { try { const tc = await readTopicCache(topicId); if (tc && Array.isArray(tc.cards)) { window.__KF_BASE_MERGE_DONE__ = true; if (typeof window.__KF_RESOLVE_BASE_MERGE__ === 'function') window.__KF_RESOLVE_BASE_MERGE__(); return { ok: true, status: 200, headers: new Headers({ 'Content-Type': 'application/json' }), json: async () => tc, text: async () => JSON.stringify(tc), clone() { return this; } }; } } catch {} } try { const cached = await readMergedCache(); if (cached && Array.isArray(cached.cards) && cached.cards.length >= 60005) { syncRescuedCuratedCards(cached); window.__KF_BASE_MERGE_DONE__ = true; if (typeof window.__KF_RESOLVE_BASE_MERGE__ === 'function') window.__KF_RESOLVE_BASE_MERGE__(); const out = topicId ? buildTopicSlice(cached, topicId) : cached; if (topicId) Promise.resolve(writeTopicCache(topicId, out)).catch(() => {}); return { ok: true, status: 200, headers: new Headers({ 'Content-Type': 'application/json' }), json: async () => out, text: async () => JSON.stringify(out), clone() { return this; } }; } } catch {} } return earlyOrigFetch(input, init); }; }
  
  /* KF_LOAD_KNOWLEDGE_TREE_V1 */
  (function loadKnowledgeTreeModule() {
    if (typeof window === 'undefined' || window.__KF_KT_LOADER__) return;
    if (!/^\/(flashcards|flashcard|library)(?:\.html)?\/?$/i.test(location.pathname)) return;
    window.__KF_KT_LOADER__ = true;
    const s = document.createElement('script');
    s.src = '/knowledge-tree.js?v=20261122-v1';
    s.defer = true;
    (document.head || document.documentElement).appendChild(s);
  })();

/* KF_COMPACT_DECK_GRID_V1 */
  (function injectCompactDeckGridStyle() {
    if (typeof document === 'undefined' || document.getElementById('kf-compact-deck-grid')) return;
    const css = [
      '.deck-grid{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))!important;gap:12px!important;}',
      '@media(max-width:640px){.deck-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important;}}',
      '.deck-grid .deck{min-height:152px!important;border-radius:18px!important;padding:14px 14px 12px!important;justify-content:space-between!important;}',
      '.deck-grid .deck h2{font-size:18px!important;line-height:1.22!important;margin:0 0 5px!important;}',
      '.deck-grid .deck>p{font-size:12px!important;line-height:1.4!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;}',
      '.deck-grid .deck .deck-meta{font-size:11px!important;margin:8px 0 2px!important;letter-spacing:.02em!important;}',
      '.deck-grid .deck .deck-art{display:none!important;}',
      '.deck-grid .deck .deck-link-label{font-size:11px!important;margin-top:8px!important;}',
      '.deck-grid .deck .deck-stat{font-size:28px!important;margin:6px 0 0!important;}',
      '.deck-grid .deck .deck-grid-lines{height:40%!important;opacity:.65!important;}'
    ].join('\n');
    const st = document.createElement('style');
    st.id = 'kf-compact-deck-grid';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  })();
  if (window.TidianLiveOverrides || /^\/admin-live(?:\.html)?\/?$/.test(location.pathname) || new URLSearchParams(location.search).get('tidianLive') === 'off') return;

  if (!document.getElementById('kf-custom-theme-link')) {
    const link = document.createElement('link');
    link.id = 'kf-custom-theme-link';
    link.rel = 'stylesheet';
    link.href = '/custom-theme.css';
    (document.head || document.documentElement).appendChild(link);
  }

  /* KF_IDIOM_ANTONYMS_V1: reciprocal antonym links across active ForumFlash idioms (both cards stay active) */
  const IDIOM_ANTONYM_PAIRS = [["in the black", "in the red"], ["ahead of the curve", "behind the times"], ["fit as a fiddle", "under the weather"], ["fit as a fiddle", "run-down"], ["full of beans", "run out of steam"], ["beat about the bush", "get to the point"], ["mince one's words", "speak one's mind"], ["hold one's tongue", "speak one's mind"], ["go the distance", "throw in the towel"], ["add fuel to the fire", "clear the air"], ["on the right track", "go off the rails"], ["plain sailing", "in deep water"], ["money to burn", "on a shoestring"], ["money to burn", "from hand to mouth"], ["live beyond one's means", "tighten your belt"], ["live beyond one's means", "watch the pennies"], ["put down roots", "live out of a suitcase"], ["put down roots", "get itchy feet"], ["in the public eye", "under the radar"], ["toe the party line", "swim against the tide"], ["up and running", "out of action"], ["know something inside out", "out of one's depth"], ["know something inside out", "all at sea"], ["the lap of luxury", "the bare necessities"], ["on the same wavelength", "at cross purposes"], ["pull your weight", "pass the buck"], ["take at face value", "read between the lines"]];
  const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
  const antonymMap = new Map();
  for (const [a, b] of IDIOM_ANTONYM_PAIRS) {
    const na = norm(a), nb = norm(b);
    if (!antonymMap.has(na)) antonymMap.set(na, []);
    if (!antonymMap.has(nb)) antonymMap.set(nb, []);
    if (!antonymMap.get(na).includes(b)) antonymMap.get(na).push(b);
    if (!antonymMap.get(nb).includes(a)) antonymMap.get(nb).push(a);
  }

  function enrichCardAntonyms(card) {
    if (!card || !card.term) return card;
    const extras = antonymMap.get(norm(card.term));
    if (!extras || !extras.length) return card;
    const variants = Array.isArray(card.variants) ? card.variants : [];
    for (const v of variants) {
      const parts = String(v.antonyms || '').split(/\s*[·;\n]\s*/).map(x => x.trim()).filter(Boolean);
      const seen = new Set(parts.map(norm));
      let changed = false;
      for (const term of extras) {
        if (!seen.has(norm(term))) {
          parts.push(term);
          seen.add(norm(term));
          changed = true;
        }
      }
      if (changed) v.antonyms = parts.join(' · ');
    }
    return card;
  }

  function applyAntonymsToData(data) {
    if (data && Array.isArray(data.cards)) {
      for (const card of data.cards) enrichCardAntonyms(card);
    }
    return data;
  }


  /* RESCUED_CURATED_SYNC_START */
  const RESCUED_CURATED_SYNC = {"vne500-1422":{"term":"conserve cultural treasures","definition":"bảo tồn các báu vật văn hóa – nghệ thuật","usagePattern":"fund museums to conserve cultural treasures","example":"Public museums require steady funding to conserve cultural treasures so future generations can learn directly from history.","note":"Dịch ví dụ: Các bảo tàng công lập cần nguồn kinh phí ổn định để bảo tồn các báu vật văn hóa nhằm giúp thế hệ sau học trực tiếp từ lịch sử.\nPhân tích: Loại bỏ tính từ thừa \"protected\" (vốn lặp ý với \"conserve\") giúp cụm \"conserve cultural treasures\" tự nhiên, gọn và chính xác hơn hẳn cụm gốc.\nVí dụ 2: Digital scanning now helps curators conserve cultural treasures while allowing students worldwide to inspect them online. — Công nghệ quét số hiện giúp các giám tuyển bảo tồn báu vật văn hóa đồng thời cho phép học sinh toàn cầu chiêm ngưỡng trực tuyến.\nCâu hỏi luyện tập: Writing Task 2: Is it worth spending large amounts of public money to preserve historical artifacts and museums?"},"vne1000-1841":{"term":"elevate living standards","definition":"nâng cao mức sống của người dân","usagePattern":"elevate living standards (through + open design competitions)","example":"Sustained investment in clean water, electricity, and public schools is the surest way to elevate living standards in rural provinces.","note":"Dịch ví dụ: Đầu tư bền vững vào nước sạch, điện và trường công lập là cách chắc chắn nhất để nâng cao mức sống ở các tỉnh nông thôn.\nPhân tích: Động từ trang trọng \"elevate\" ghép với \"living standards\" là lựa chọn band 7.5–8.0 tự nhiên thay cho \"improve the standard of living\".\nVí dụ 2: Economic reforms should aim not only to boost GDP but also to elevate living standards for ordinary working families. — Cải cách kinh tế không chỉ nên hướng tới tăng GDP mà còn phải nâng cao mức sống cho các gia đình lao động bình thường.\nCâu hỏi luyện tập: Writing Task 2: Economic growth does not always lead to better lives for ordinary people. How can governments ensure growth raises living standards for everyone?"},"vnew6-0977":{"term":"garner international acclaim","definition":"giành được sự tán dương, đánh giá cao trên trường quốc tế","usagePattern":"garner international architectural acclaim (for + garner international acclaim","example":"A regional orchestra can garner international acclaim without abandoning repertoire that reflects its own musical traditions.","note":"Dịch ví dụ: Nhiều bộ phim độc lập châu Á đã giành được sự tán dương quốc tế dù kinh phí sản xuất khiêm tốn.\nPhân tích: Cụm \"garner international acclaim\" sang trọng và tự nhiên hơn hẳn \"get famous internationally\", rất nổi bật trong đề Văn hóa – Nghệ thuật.\nVí dụ 2: Traditional street food chefs have begun to garner international acclaim, drawing curious travelers from around the world. — Các đầu bếp ẩm thực đường phố truyền thống đã bắt đầu nhận được sự đánh giá cao quốc tế, thu hút du khách tò mò từ khắp nơi.\nCâu hỏi luyện tập: Speaking Part 2: Describe a film, book, or cultural work from your country that became well known internationally."},"vnew6-1364":{"term":"shatter records","definition":"phá vỡ kỷ lục một cách áp đảo","usagePattern":"V + adj + adj + shatter records","example":"A succession of hot months shattered temperature records in several inland cities, intensifying pressure on water supplies.","note":"Dịch ví dụ: Các đợt nắng nóng mùa hè liên tục phá vỡ kỷ lục khắp châu Âu và châu Á, gây quá tải lưới điện đô thị.\nPhân tích: Động từ \"shatter\" (đập tan) đi với \"records\" biểu đạt sắc thái vượt xa kỷ lục cũ mạnh mẽ hơn nhiều so với \"break records\".\nVí dụ 2: The animated film managed to shatter records in its opening weekend thanks to strong word-of-mouth among families. — Bộ phim hoạt hình đã phá vỡ kỷ lục doanh thu ngay cuối tuần công chiếu nhờ hiệu ứng truyền miệng mạnh từ các gia đình.\nCâu hỏi luyện tập: Speaking Part 2: Describe an impressive achievement or record-breaking event that you heard about recently."},"vnew6-1374":{"term":"incur heavy losses","definition":"gánh chịu tổn thất, thua lỗ nặng nề","usagePattern":"V + adj + adj + incur heavy losses","example":"Farms that rely on one crop may incur heavy losses when a pest damages most of the harvest.","note":"Dịch ví dụ: Các trang trại nhỏ ven biển có thể gánh chịu tổn thất nặng nề mỗi khi bão trái mùa gây ngập ruộng ngay trước vụ thu hoạch.\nPhân tích: Động từ học thuật \"incur\" (gánh chịu chi phí, tổn thất, nợ nần) ghép chuẩn với \"heavy losses\" hoặc \"additional costs\" trong Writing Task 2.\nVí dụ 2: Airlines and hotels often incur heavy losses during global health crises when international travel comes to a halt. — Các hãng hàng không và khách sạn thường chịu thua lỗ nặng trong các cuộc khủng hoảng y tế toàn cầu khi du lịch quốc tế bị đình trệ.\nCâu hỏi luyện tập: Writing Task 2: Should governments use public money to rescue private businesses that suffer severe losses during economic crises?"},"vnew16-0743":{"term":"vie for limited opportunities","definition":"cạnh tranh quyết liệt để giành cơ hội hạn chế","usagePattern":"vie for limited opportunities + in/at [location]","example":"As university graduation rates climb, more young applicants must vie for limited opportunities in major cities.","note":"Dịch ví dụ: Khi tỷ lệ tốt nghiệp đại học tăng cao, ngày càng nhiều ứng viên trẻ phải cạnh tranh quyết liệt cho những cơ hội hạn chế ở thành phố lớn.\nPhân tích: Động từ \"vie for\" ngắn gọn và giàu sắc thái cạnh tranh quyết liệt hơn \"compete for\", rất hiệu quả trong Writing Task 2 về thị trường lao động và truyền thông.\nVí dụ 2: Streaming platforms constantly vie for limited opportunities to capture viewers’ evening leisure time. — Các nền tảng phát trực tuyến liên tục cạnh tranh quyết liệt để giành lấy quỹ thời gian giải trí buổi tối của khán giả.\nCâu hỏi luyện tập: Writing Task 2: Competition for jobs and university places is fiercer than ever. Is this trend positive or negative for young people?"},"vnew16-0747":{"term":"take something by storm","definition":"gây tiếng vang lớn, nhanh chóng chinh phục hoàn toàn","usagePattern":"take something by storm + with N","example":"The start-up took the industry by storm with a low-cost device that small clinics could afford.","note":"Dịch ví dụ: Các ứng dụng video ngắn đã nhanh chóng chinh phục thế hệ trẻ vì mang lại giải trí chỉ trong vài giây.\nPhân tích: Thành ngữ \"take [something] by storm\" mang sắc thái sinh động, giàu hình ảnh cho Speaking Part 2 & 3 khi mô tả xu hướng, phim ảnh, sản phẩm hay nghệ sĩ bùng nổ độ nổi tiếng.\nVí dụ 2: A low-budget animated film from a local studio took the international box office by storm last summer. — Một bộ phim hoạt hình kinh phí thấp từ hãng phim nội địa đã gây tiếng vang lớn tại phòng vé quốc tế mùa hè năm ngoái.\nCâu hỏi luyện tập: Speaking Part 2: Describe a trend, film, or product that recently became hugely popular in your country."},"gdn400-0458":{"term":"reclaim public space","definition":"giành lại không gian công cộng (cho người đi bộ, cộng đồng)","usagePattern":"S + reclaim public space + from + N / for + N","example":"By converting surface parking lots into pocket parks, planners can reclaim public space for families and cyclists.","note":"Dịch ví dụ: Bằng cách chuyển bãi đỗ xe mặt đất thành công viên nhỏ, nhà quy hoạch có thể giành lại không gian công cộng cho gia đình và người đi xe đạp.\nPhân tích: Động từ \"reclaim\" hàm ý lấy lại thứ vốn thuộc về cộng đồng (đã bị xe cộ hay thương mại chiếm chỗ), cực kỳ đắt giá trong Writing Task 2 về quy hoạch đô thị.\nVí dụ 2: Weekend street closures allow residents to reclaim public space for community markets and outdoor exercise. — Việc cấm xe vào cuối tuần cho phép cư dân giành lại không gian công cộng cho chợ cộng đồng và tập thể dục ngoài trời.\nCâu hỏi luyện tập: Writing Task 2: Cities are becoming increasingly crowded with cars. Should urban areas create more car-free public spaces?"},"vne700-0515":{"term":"civic gathering spaces","definition":"không gian sinh hoạt cộng đồng chung","usagePattern":"create / preserve / revitalize + a civic gathering spaces","example":"Well-maintained squares, parks, and libraries serve as vital civic gathering spaces where people of different generations meet.","note":"Dịch ví dụ: Quảng trường, công viên và thư viện được chăm sóc tốt đóng vai trò là không gian sinh hoạt cộng đồng thiết yếu nơi nhiều thế hệ gặp gỡ.\nPhân tích: \"Civic gathering spaces\" là cách diễn đạt rất tinh tế (band 8.0) thay cho \"public places where people meet\" trong đề Đô thị và Cộng đồng.\nVí dụ 2: Replacing free civic gathering spaces with private shopping malls can weaken a city’s sense of belonging. — Thay thế các không gian sinh hoạt cộng đồng miễn phí bằng trung tâm thương mại tư nhân có thể làm suy yếu cảm giác gắn bó của cư dân với thành phố.\nCâu hỏi luyện tập: Writing Task 2: Public parks and community centers are just as important as housing and roads in modern cities. To what extent do you agree?"},"vne1000-0522":{"term":"breach safety thresholds","definition":"vượt quá ngưỡng an toàn cho phép","usagePattern":"S (pollutants/effluents/rivers) + breach + breach safety thresholds","example":"When fine-dust levels breach safety thresholds for several days in a row, schools should move physical education classes indoors.","note":"Dịch ví dụ: Khi nồng độ bụi mịn vượt ngưỡng an toàn nhiều ngày liên tiếp, trường học nên chuyển giờ thể dục vào trong nhà.\nPhân tích: Cặp \"breach safety thresholds\" mang độ chính xác cao khi mô tả ô nhiễm không khí, tiếng ồn hoặc nguồn nước vượt mức giới hạn cho phép.\nVí dụ 2: Industrial runoff can cause river pollution to breach safety thresholds, threatening drinking water supplies downstream. — Nước thải công nghiệp có thể khiến ô nhiễm sông vượt ngưỡng an toàn, đe dọa nguồn nước uống ở hạ lưu.\nCâu hỏi luyện tập: Writing Task 2: Air and water pollution in big cities often exceed safe levels. What immediate and long-term actions should authorities take?"},"vnew10-1994":{"term":"uphold ethical standards","definition":"giữ vững các chuẩn mực đạo đức nghề nghiệp","usagePattern":"S + uphold ethical standards","example":"Universities should uphold ethical standards even when industry sponsors offer to fund expensive research.","note":"Dịch ví dụ: Nhà báo phải giữ vững chuẩn mực đạo đức bằng cách kiểm chứng các câu chuyện nhạy cảm thay vì chạy theo lượt nhấp lan truyền.\nPhân tích: Động từ \"uphold\" (bảo vệ và duy trì chuẩn mực/luật pháp) ghép chuẩn với \"ethical standards / principles / the law\" trong Writing Task 2.\nVí dụ 2: Medical researchers are legally required to uphold ethical standards whenever testing new treatments on human volunteers. — Các nhà nghiên cứu y khoa bị buộc theo luật phải tuân thủ chuẩn mực đạo đức mỗi khi thử nghiệm liệu pháp mới trên tình nguyện viên.\nCâu hỏi luyện tập: Writing Task 2: In the pursuit of profit and speed, many news organizations and tech companies ignore ethical standards. How can accountability be strengthened?"},"vnew16-1721":{"term":"protracted administrative delays","definition":"sự chậm trễ thủ tục hành chính kéo dài","usagePattern":"protracted administrative delays + inflate / stall + N","example":"Major public rail projects often go over budget due to protracted administrative delays and slow land approvals.","note":"Dịch ví dụ: Các dự án đường sắt công cộng lớn thường đội vốn do chậm trễ hành chính kéo dài và phê duyệt đất đai chậm.\nPhân tích: Tính từ \"protracted\" (kéo dài lê thê ngoài mong muốn) kết hợp với \"administrative delays\" nâng hẳn sắc thái học thuật so với \"very long delays\".\nVí dụ 2: Moving business licenses online can eliminate protracted administrative delays for small entrepreneurs. — Chuyển việc cấp phép kinh doanh lên trực tuyến có thể xóa bỏ tình trạng chậm trễ hành chính kéo dài cho các chủ doanh nghiệp nhỏ.\nCâu hỏi luyện tập: Writing Task 2: How can digital government services improve efficiency for citizens and small businesses?"},"vcx-8757a486f459d99122":{"term":"host a community meal","definition":"tổ chức bữa ăn chung gắn kết khu dân cư","usagePattern":"S + can / should + host a community meal","example":"Apartment committees sometimes host a community meal during festivals so busy residents finally get to know their neighbors.","note":"Dịch ví dụ: Ban quản trị chung cư đôi khi tổ chức bữa ăn cộng đồng dịp lễ để những cư dân bận rộn có dịp làm quen với hàng xóm.\nPhân tích: Cụm \"host a community meal\" cụ thể và giàu hình ảnh, làm ví dụ minh họa cực kỳ thuyết phục cho đề về cô đơn đô thị hoặc gắn kết hàng xóm.\nVí dụ 2: Volunteers host a community meal every Sunday to support elderly residents who live alone. — Các tình nguyện viên tổ chức bữa ăn chung vào mỗi Chủ nhật để hỗ trợ những người cao tuổi sống một mình.\nCâu hỏi luyện tập: Speaking Part 3: Why do people living in big cities often know less about their neighbors than people in small towns?"},"vnew7-0142":{"term":"dismantle criminal syndicates","definition":"triệt phá các băng nhóm, đường dây tội phạm có tổ chức","usagePattern":"","example":"Tracking digital payment trails has helped police dismantle criminal syndicates involved in online scams.","note":"Dịch ví dụ: Lần theo dấu vết thanh toán số đã giúp cảnh sát triệt phá các đường dây tội phạm đứng sau những vụ lừa đảo trực tuyến.\nPhân tích: \"Syndicates\" chỉ tổ chức tội phạm quy mô lớn, chuyên nghiệp hơn \"gangs\", ghép với \"dismantle\" tạo độ chính xác cao trong Writing Task 2 về Tội phạm hiện đại.\nVí dụ 2: Because smuggling crosses national borders, governments must share intelligence to dismantle criminal syndicates effectively. — Vì buôn lậu vượt qua biên giới quốc gia, các chính phủ phải chia sẻ thông tin tình báo để triệt phá hiệu quả các tổ chức tội phạm.\nCâu hỏi luyện tập: Writing Task 2: Modern crime increasingly operates across national borders through the internet. How should countries cooperate to tackle it?"},"vcx-80e98566551d734952":{"term":"check factual accuracy","definition":"kiểm tra độ chính xác về mặt sự kiện/dữ liệu","usagePattern":"S + check factual accuracy","example":"Students using AI writing tools should always check factual accuracy because automated models can invent convincing errors.","note":"Dịch ví dụ: Học sinh sử dụng công cụ viết AI luôn cần kiểm tra độ chính xác thông tin vì các mô hình tự động có thể bịa ra lỗi sai nghe rất thuyết phục.\nPhân tích: Cụm \"check factual accuracy\" chuẩn xác và rất thực tế cho các đề IELTS mới về AI, báo chí trực tuyến và kỹ năng học thuật.\nVí dụ 2: Online news outlets often rush to publish first rather than taking time to check factual accuracy. — Các trang tin trực tuyến thường vội vàng đăng bài trước thay vì dành thời gian kiểm tra độ chính xác sự kiện.\nCâu hỏi luyện tập: Writing Task 2: With the rise of AI and social media, how important is it for schools to teach students fact-checking skills?"},"vcx-468055131602b79dba":{"term":"provide significant support","definition":"mang lại sự hỗ trợ đáng kể","usagePattern":"S + provide significant support","example":"Local charities provide significant support to low-income families through free after-school tutoring and meal programs.","note":"Dịch ví dụ: Các tổ chức từ thiện địa phương mang lại sự hỗ trợ đáng kể cho các gia đình thu nhập thấp thông qua dạy kèm miễn phí sau giờ học và suất ăn.\nPhân tích: Collocation \"provide significant support (to someone)\" lịch sự, rõ ràng và dễ kết hợp với trạng từ/tính từ bổ nghĩa như \"financial, practical, emotional\".\nVí dụ 2: Mentorship networks can provide significant support for first-generation university students adjusting to academic life. — Mạng lưới cố vấn có thể hỗ trợ đáng kể cho sinh viên thế hệ đầu tiên làm quen với môi trường đại học.\nCâu hỏi luyện tập: Speaking Part 3: Who should take the main responsibility for supporting elderly people: their families or the government?"},"vnew10-1618":{"term":"supply chain resilience","definition":"khả năng chống chịu và phục hồi của chuỗi cung ứng","usagePattern":"S + build / strengthen + artisanal supply chain resilience","example":"Keeping several suppliers for critical components can improve supply chain resilience if one supplier unexpectedly stops production.","note":"Dịch ví dụ: Các đợt khan hiếm hàng hóa toàn cầu gần đây đã thúc đẩy nhà sản xuất đầu tư mạnh vào sức chống chịu chuỗi cung ứng thay vì phụ thuộc vào một nhà cung cấp nước ngoài duy nhất.\nPhân tích: Cụm danh từ ghép \"supply chain resilience\" cô đọng được cả một ý dài về khả năng đứng vững trước đứt gãy nguồn cung, rất đắt giá trong bài viết về Toàn cầu hóa và Kinh tế.\nVí dụ 2: Improving supply chain resilience helps supermarkets keep essential food prices stable during extreme weather events. — Nâng cao sức chống chịu chuỗi cung ứng giúp siêu thị giữ giá thực phẩm thiết yếu ổn định trong các đợt thời tiết cực đoan.\nCâu hỏi luyện tập: Writing Task 2: Many countries rely heavily on imported food and manufactured goods. Is this a positive or negative development?"},"vnew14-2554":{"term":"reminiscent of the past","definition":"gợi nhớ đến quá khứ / phong cách xưa","usagePattern":"be + unmistakably/strongly + reminiscent of the past","example":"Walking through the lantern-lit old quarter is deeply reminiscent of the past, even though modern cafes now line the streets.","note":"Dịch ví dụ: Dạo bước qua khu phố cổ rực ánh đèn lồng gợi nhớ sâu sắc về quá khứ, dù những quán cà phê hiện đại nay mọc dọc hai bên đường.\nPhân tích: \"Reminiscent of\" là tính từ mô tả giàu cảm xúc, rất dễ ghi điểm Lexical Resource trong Speaking Part 2 khi miêu tả địa điểm lịch sử, món ăn hoặc kỷ niệm.\nVí dụ 2: The warm smell of cinnamon and baked bread was immediately reminiscent of my grandmother’s kitchen. — Mùi quế ấm áp và bánh mì mới nướng lập tức gợi nhớ đến căn bếp của bà tôi.\nCâu hỏi luyện tập: Speaking Part 2: Describe an old building, street, or neighborhood that you enjoyed visiting."},"vnew15-2248":{"term":"dismantle barriers","definition":"gỡ bỏ các rào cản (thương mại, xã hội, tiếp cận)","usagePattern":"design spaces to + dismantle barriers","example":"Recognising qualifications earned abroad could dismantle barriers to employment without lowering professional standards.","note":"Dịch ví dụ: Học bổng và giao thông công cộng miễn phí giúp gỡ bỏ những rào cản ngăn thanh thiếu niên nông thôn theo học cao đẳng ở thành phố.\nPhân tích: Động từ \"dismantle\" (tháo dỡ từng phần một hệ thống rào cản) mạnh và chính xác hơn \"remove\" khi nói về rào cản cấu trúc trong giáo dục, thương mại hoặc bình đẳng.\nVí dụ 2: Regional agreements aim to dismantle barriers between neighboring economies so small producers can export more easily. — Các hiệp định khu vực hướng tới gỡ bỏ rào cản giữa các nền kinh tế láng giềng để nhà sản xuất nhỏ xuất khẩu dễ dàng hơn.\nCâu hỏi luyện tập: Writing Task 2: What are the biggest barriers preventing equal access to higher education, and how can they be addressed?"},"vnew15-2343":{"term":"cultivate empathy","definition":"nuôi dưỡng, bồi đắp lòng thấu cảm","usagePattern":"[Arts/Education] + cultivate empathy","example":"Discussing a novel from the perspectives of several characters can cultivate empathy in readers who initially identify with only one of them.","note":"Dịch ví dụ: Đọc tiểu thuyết giúp người trẻ bồi đắp lòng thấu cảm bằng cách nhìn thế giới qua đôi mắt của những người hoàn toàn khác mình.\nPhân tích: Động từ \"cultivate\" (vun trồng, bồi đắp dần theo thời gian) kết hợp tuyệt đẹp với phẩm chất nội tâm như \"empathy, patience, curiosity, trust\".\nVí dụ 2: Community service projects at school cultivate empathy far more effectively than lectures alone. — Các dự án phục vụ cộng đồng ở trường nuôi dưỡng lòng thấu cảm hiệu quả hơn nhiều so với chỉ nghe giảng lý thuyết.\nCâu hỏi luyện tập: Writing Task 2: Should schools spend time teaching social values like empathy and cooperation alongside academic subjects?"},"vne500-0159":{"term":"heighten health risks","definition":"làm gia tăng các rủi ro sức khỏe","usagePattern":"S (rate hikes / trade wars) + heighten health risks + across N","example":"Diets high in ultra-processed food and sugary drinks significantly heighten health risks such as obesity and diabetes.","note":"Dịch ví dụ: Chế độ ăn nhiều thực phẩm siêu chế biến và đồ uống có đường làm gia tăng đáng kể các rủi ro sức khỏe như béo phì và tiểu đường.\nPhân tích: Động từ \"heighten\" (đẩy mức độ lên cao hơn) ghép chuẩn với \"risks, tension, awareness\", giúp tránh lặp lại \"increase\" quá nhiều lần.\nVí dụ 2: Chronic sleep deprivation can heighten health risks while also reducing workplace alertness and safety. — Thiếu ngủ kéo dài có thể làm tăng nguy cơ bệnh tật đồng thời làm giảm sự tỉnh táo và an toàn khi làm việc.\nCâu hỏi luyện tập: Writing Task 2: Fast food and sedentary habits are harming public health. Should governments tax unhealthy food or focus on education?"},"vne1000-0023":{"term":"poised for rapid expansion","definition":"sẵn sàng bước vào giai đoạn mở rộng nhanh chóng","usagePattern":"S + be poised for rapid expansion + into / across N","example":"With falling battery prices, the electric two-wheeler sector is poised for rapid expansion across Southeast Asian cities.","note":"Dịch ví dụ: Nhờ giá pin giảm, lĩnh vực xe điện hai bánh đang sẵn sàng mở rộng nhanh chóng khắp các thành phố Đông Nam Á.\nPhân tích: \"Be poised for + [noun]\" mang nghĩa đang ở vị thế sẵn sàng bứt phá, rất tự nhiên khi mở đầu hoặc kết luận đoạn phân tích xu hướng tương lai.\nVí dụ 2: Online healthcare consultations are poised for rapid expansion as aging populations seek convenient medical advice. — Dịch vụ tư vấn y tế trực tuyến đang sẵn sàng mở rộng mạnh khi dân số già hóa tìm kiếm lời khuyên y khoa thuận tiện hơn.\nCâu hỏi luyện tập: Writing Task 2: Which industries or technologies do you think will grow most rapidly in the next twenty years, and how will they affect society?"},"vne1000-0162":{"term":"waive application fees","definition":"miễn lệ phí nộp hồ sơ / đăng ký","usagePattern":"waive application fees (for + small vendors)","example":"Top universities can attract more diverse talent if they waive application fees for students from disadvantaged backgrounds.","note":"Dịch ví dụ: Các trường đại học hàng đầu có thể thu hút nhân tài đa dạng hơn nếu miễn lệ phí nộp hồ sơ cho học sinh có hoàn cảnh khó khăn.\nPhân tích: Cặp \"waive application fees\" cụ thể hóa ngay giải pháp giảm rào cản chi phí trong giáo dục hoặc khởi nghiệp mà không bị chung chung.\nVí dụ 2: City councils often waive application fees for small startups to encourage young entrepreneurs to register formally. — Chính quyền thành phố thường miễn lệ phí đăng ký cho doanh nghiệp khởi nghiệp nhỏ nhằm khuyến khích người trẻ đăng ký kinh doanh chính thức.\nCâu hỏi luyện tập: Writing Task 2: What practical steps can universities and governments take to make higher education more accessible to disadvantaged students?"},"vnew6-0245":{"term":"an upward trajectory","definition":"quỹ đạo tăng trưởng, xu hướng đi lên liên tục","usagePattern":"adj + adj + an upward trajectory","example":"Between 2010 and 2024, renewable electricity generation followed a sharp upward trajectory across most European nations.","note":"Dịch ví dụ: Từ năm 2010 đến 2024, sản lượng điện tái tạo đi theo quỹ đạo tăng mạnh tại hầu hết các quốc gia châu Âu.\nPhân tích: \"Follow / remain on an upward trajectory\" là cụm cực kỳ hữu ích cho cả Writing Task 1 (mô tả đường tăng liên tục) lẫn Task 2.\nVí dụ 2: With affordable smartphones widely available, mobile learning apps remain on an upward trajectory worldwide. — Nhờ điện thoại thông minh giá rẻ phổ biến rộng rãi, các ứng dụng học tập trên di động vẫn đang trên đà tăng trưởng toàn cầu.\nCâu hỏi luyện tập: Writing Task 1 & 2: Describe a long-term trend in technology, education, or energy consumption that has increased steadily over the past decade."},"vnew10-0222":{"term":"dampen consumer demand","definition":"làm chững lại, giảm sức mua của người tiêu dùng","usagePattern":"S (factor) + dampen consumer demand","example":"An increase in mortgage repayments may dampen consumer demand for durable goods as households revise their budgets.","note":"Dịch ví dụ: Chi phí nhà ở và thực phẩm tăng cao chắc chắn làm chững lại sức mua của người tiêu dùng đối với hàng giải trí và xa xỉ không thiết yếu.\nPhân tích: Động từ \"dampen\" (làm dịu xuống/giảm nhiệt) ghép chuẩn với \"demand, enthusiasm, growth\", rất tự nhiên trong văn viết kinh tế và môi trường.\nVí dụ 2: Higher taxes on single-use plastics can dampen consumer demand and encourage shoppers to carry reusable bags. — Thuế cao hơn đối với nhựa dùng một lần có thể làm giảm nhu cầu tiêu thụ và khuyến khích người mua mang túi tái sử dụng.\nCâu hỏi luyện tập: Writing Task 2: Are higher taxes an effective way to reduce the consumption of environmentally harmful products?"},"vnew11-1730":{"term":"prohibitive living costs","definition":"chi phí sinh hoạt đắt đỏ đến mức khó kham nổi","usagePattern":"S + face/struggle with + prohibitive living costs","example":"Prohibitive living costs can push nurses out of the districts where hospitals most need staff for overnight shifts.","note":"Dịch ví dụ: Chi phí sinh hoạt đắt đỏ quá sức ở các thành phố thủ đô đang buộc nhiều giáo viên và điều dưỡng trẻ phải chuyển về các thị trấn nhỏ hơn.\nPhân tích: Tính từ \"prohibitive\" không chỉ có nghĩa là \"đắt\" mà là \"đắt tới mức ngăn cản người ta không thể tiếp cận được\" — cực kỳ đắt giá trong Writing Task 2.\nVí dụ 2: Remote work offers relief from prohibitive living costs by letting employees earn city salaries while living in quieter regions. — Làm việc từ xa giúp giảm bớt áp lực chi phí sinh hoạt đắt đỏ bằng cách cho phép nhân viên nhận lương thành phố nhưng sống ở vùng yên tĩnh hơn.\nCâu hỏi luyện tập: Writing Task 2: Housing and living expenses in big cities have become unaffordable for many young people. What are the causes and solutions?"},"vnew13-0103":{"term":"buoyed by strong demand","definition":"được nâng đỡ, thúc đẩy tích cực nhờ nhu cầu mạnh mẽ","usagePattern":"Clause, buoyed by strong demand + ahead of + NP","example":"Local tourism recovered quickly this year, buoyed by strong demand from domestic families taking short weekend trips.","note":"Dịch ví dụ: Du lịch nội địa phục hồi nhanh trong năm nay nhờ được nâng đỡ bởi nhu cầu mạnh từ các gia đình đi chơi cuối tuần ngắn ngày.\nPhân tích: Phân từ \"buoyed by\" (được nâng đỡ/tiếp lực bởi) là cách mở mệnh đề rút gọn cực gọn và tự nhiên trong Writing Task 1 & 2 khi giải thích nguyên nhân tăng trưởng.\nVí dụ 2: Small electric-bike makers expanded hiring, buoyed by strong demand among urban commuters. — Các hãng xe đạp điện nhỏ mở rộng tuyển dụng nhờ sức mua tăng mạnh từ người đi làm ở đô thị.\nCâu hỏi luyện tập: Writing Task 2: How can local governments help tourism and small businesses recover after an economic downturn?"},"vnew13-0456":{"term":"forge a strategic partnership","definition":"xây dựng quan hệ đối tác chiến lược bền chặt","usagePattern":"forge a strategic partnership + with + noun + to-infinitive","example":"Universities should forge a strategic partnership with local employers so students graduate with relevant practical skills.","note":"Dịch ví dụ: Các trường đại học nên thiết lập quan hệ đối tác chiến lược với doanh nghiệp địa phương để sinh viên tốt nghiệp có kỹ năng thực tế phù hợp.\nPhân tích: Động từ \"forge\" (rèn giũa, tạo dựng mối quan hệ bền vững) đi với \"partnership / alliance / ties\" tự nhiên và mạnh hơn hẳn \"make a partnership\".\nVí dụ 2: Neighboring countries can forge a strategic partnership to share renewable electricity across borders during peak demand. — Các quốc gia láng giềng có thể xây dựng quan hệ đối tác chiến lược để chia sẻ điện tái tạo xuyên biên giới vào giờ cao điểm.\nCâu hỏi luyện tập: Writing Task 2: Should universities work closely with private companies to design courses, or remain completely independent?"},"vnew14-0287":{"term":"by a razor-thin margin","definition":"với cách biệt cực kỳ sít sao","usagePattern":"compete within / hold a + by a razor-thin margin","example":"The proposal passed by a razor-thin margin, with 51 members in favour and 50 against.","note":"Dịch ví dụ: Đội bóng đá trường đại học của tôi đã thắng trận chung kết khu vực với cách biệt cực kỳ sít sao sau loạt sút luân lưu căng thẳng.\nPhân tích: \"By a razor-thin margin\" (cách biệt mỏng như lưỡi dao) giàu hình ảnh và tự nhiên hơn nhiều so với \"by a very small difference\" trong Speaking Part 2.\nVí dụ 2: In highly competitive entrance exams, students are sometimes separated by a razor-thin margin of just half a point. — Trong các kỳ thi đầu vào cạnh tranh khốc liệt, thí sinh đôi khi chỉ hơn kém nhau sát nút nửa điểm.\nCâu hỏi luyện tập: Speaking Part 2: Describe an exciting sports match or competition that you watched or took part in."},"vnew6-0046":{"term":"cultivate local talent","definition":"ươm mầm và phát triển nhân tài tại chỗ","usagePattern":"cultivate + adj + adj + cultivate local talent","example":"Instead of relying solely on overseas experts, universities and companies should work together to cultivate local talent.","note":"Dịch ví dụ: Thay vì chỉ phụ thuộc vào chuyên gia nước ngoài, các trường đại học và doanh nghiệp nên phối hợp để ươm mầm nhân tài trong nước.\nPhân tích: Cặp \"cultivate local talent\" mang hàm ý đào tạo bài bản dài hơi, rất phù hợp khi viết về giáo dục, công nghệ, thể thao hoặc chống chảy máu chất xám.\nVí dụ 2: Public sports academies help cultivate local talent by giving promising athletes access to qualified coaches. — Các học viện thể thao công lập giúp phát triển tài năng địa phương bằng cách tạo điều kiện cho vận động viên trẻ tiếp cận huấn luyện viên giỏi.\nCâu hỏi luyện tập: Writing Task 2: Many skilled graduates move abroad for better career opportunities. What are the causes of this trend and how can countries keep their talent?"},"vnew13-1082":{"term":"cultivate emotional resilience","definition":"bồi đắp sức bền tâm lý, khả năng vượt qua khó khăn","usagePattern":"help learners / seek + to cultivate emotional resilience","example":"Team sports and outdoor challenges help adolescents cultivate emotional resilience when dealing with disappointment.","note":"Dịch ví dụ: Thể thao đồng đội và các hoạt động thử thách ngoài trời giúp thanh thiếu niên rèn sức bền tâm lý khi đối diện với thất bại.\nPhân tích: Cặp \"cultivate emotional resilience\" rất tự nhiên và giàu chiều sâu cho các đề về sức khỏe tâm thần, áp lực học đường và nuôi dạy con cái.\nVí dụ 2: Schools should teach practical coping strategies so students can cultivate emotional resilience alongside academic skills. — Nhà trường nên dạy các kỹ năng ứng phó thực tế để học sinh bồi đắp sức bền tâm lý song song với kiến thức học thuật.\nCâu hỏi luyện tập: Writing Task 2: Many young people struggle to cope with stress and failure today. How can families and schools help them become more resilient?"},"vnew13-2234":{"term":"upward social mobility","definition":"sự dịch chuyển lên tầng lớp kinh tế–xã hội cao hơn","usagePattern":"upward social mobility + can rival / depends on + N","example":"Accessible public universities and technical colleges remain the strongest engines of upward social mobility.","note":"Dịch ví dụ: Các trường đại học công lập và cao đẳng kỹ thuật dễ tiếp cận vẫn là động lực mạnh mẽ nhất giúp người trẻ vươn lên trong xã hội.\nPhân tích: \"Upward social mobility\" là cụm học thuật cực kỳ sắc sảo cho các đề về giáo dục, bất bình đẳng giàu nghèo và cơ hội cho giới trẻ.\nVí dụ 2: When housing and tuition become unaffordable, upward social mobility slows down and inequality deepens. — Khi nhà ở và học phí vượt quá khả năng chi trả, cơ hội thăng tiến xã hội chậm lại và bất bình đẳng ngày càng sâu sắc.\nCâu hỏi luyện tập: Writing Task 2: Education is often seen as the main key to escaping poverty. To what extent do you agree that schooling alone guarantees equal opportunity?"},"vnew14-0925":{"term":"offset living costs","definition":"bù đắp chi phí sinh hoạt","usagePattern":"scholarships / Asian hubs + offset living costs","example":"A travel allowance can help apprentices offset living costs while they train away from home.","note":"Dịch ví dụ: Nhiều sinh viên đại học làm thêm ở quán cà phê hoặc nhà sách để bù đắp chi phí sinh hoạt tại các thành phố đắt đỏ.\nPhân tích: Động từ \"offset\" (bù trừ, cân bằng lại một khoản chi/thiệt hại) đi với \"living costs\" cực kỳ tự nhiên và chính xác trong cả Speaking lẫn Writing.\nVí dụ 2: Targeted childcare subsidies help young parents offset living costs while staying active in their careers. — Trợ cấp chăm sóc trẻ đúng đối tượng giúp các bậc cha mẹ trẻ bù đắp chi phí sinh hoạt mà vẫn duy trì được sự nghiệp.\nCâu hỏi luyện tập: Speaking Part 3: Is it a good idea for university students to have a part-time job while studying?"},"vcx-ca721a0e6b3d09b029":{"term":"fund school meal programs","definition":"tài trợ chương trình bữa ăn học đường","usagePattern":"S + can/should + fund school meal programs","example":"Governments that fund school meal programs often see higher attendance rates and better concentration among primary students.","note":"Dịch ví dụ: Các chính phủ tài trợ chương trình bữa ăn học đường thường ghi nhận tỷ lệ đi học đều hơn và khả năng tập trung tốt hơn ở học sinh tiểu học.\nPhân tích: Cụm \"fund school meal programs\" cung cấp dẫn chứng chính sách công cụ thể, thuyết phục cho cả đề Giáo dục, Dinh dưỡng trẻ em lẫn Xóa đói giảm nghèo.\nVí dụ 2: Using local farm produce to fund school meal programs simultaneously improves child nutrition and supports rural farmers. — Sử dụng nông sản địa phương cho chương trình bữa ăn học đường vừa cải thiện dinh dưỡng trẻ em vừa hỗ trợ nông dân.\nCâu hỏi luyện tập: Writing Task 2: Should governments provide free healthy lunches for all schoolchildren, or should parents be responsible for their children’s meals?"},"vne500-0385":{"term":"establish a regulatory framework","definition":"thiết lập khung pháp lý quản lý","usagePattern":"S + establish a regulatory framework + for N / to V","example":"Governments should establish a regulatory framework for food delivery platforms that clarifies who is responsible for worker safety.","note":"Dịch ví dụ: Trước khi xe tự lái trở nên phổ biến, chính phủ phải thiết lập khung pháp lý làm rõ trách nhiệm pháp lý.\nPhân tích: \"Establish a regulatory framework\" là cụm chủ lực của Writing Task 2 khi bàn về cách nhà nước quản lý công nghệ mới, AI, mạng xã hội hoặc thị trường nhà ở.\nVí dụ 2: Policymakers are working to establish a regulatory framework for artificial intelligence without stifling useful innovation. — Các nhà hoạch định chính sách đang xây dựng khung quản lý cho trí tuệ nhân tạo mà không bóp nghẹt sự đổi mới hữu ích.\nCâu hỏi luyện tập: Writing Task 2: Artificial intelligence is developing rapidly. Should governments strictly regulate AI, or allow technology companies to innovate freely?"},"vnew16-1176":{"term":"revoke business licenses","definition":"thu hồi giấy phép kinh doanh / hoạt động","usagePattern":"decisively / permanently + revoke business licenses","example":"When small fines fail to stop food-safety violations, authorities should revoke business licenses of repeat offenders.","note":"Dịch ví dụ: Khi tiền phạt nhỏ không đủ ngăn vi phạm an toàn thực phẩm, cơ quan chức năng nên thu hồi giấy phép kinh doanh của các cơ sở tái phạm.\nPhân tích: Động từ \"revoke\" (thu hồi chính thức giấy phép, bằng lái, quyền hạn) là từ vựng pháp lý chuẩn xác, thay thế hoàn hảo cho \"take away a license\".\nVí dụ 2: Allowing regulators to revoke business licenses sends a clear message that environmental destruction carries severe consequences. — Cho phép cơ quan quản lý thu hồi giấy phép hoạt động gửi đi thông điệp rõ ràng rằng hủy hoại môi trường sẽ phải trả giá nặng nề.\nCâu hỏi luyện tập: Writing Task 2: Financial penalties are often too weak to stop companies from harming consumers or the environment. What stronger actions should governments take?"},"vnew16-1382":{"term":"establish clear safety standards","definition":"thiết lập các tiêu chuẩn an toàn rõ ràng","usagePattern":"establish clear safety standards + for + N + so + clause","example":"Governments must establish clear safety standards for electric scooters and batteries to reduce urban fire risks.","note":"Dịch ví dụ: Chính phủ phải thiết lập các tiêu chuẩn an toàn rõ ràng cho xe máy điện và pin nhằm giảm nguy cơ cháy nổ đô thị.\nPhân tích: Cụm \"establish clear safety standards\" cụ thể và dễ triển khai cho nhiều đề về quản lý nhà nước, thực phẩm, giao thông và công nghệ mới.\nVí dụ 2: When regulators establish clear safety standards for online food delivery, both consumers and couriers benefit. — Khi cơ quan quản lý ban hành tiêu chuẩn an toàn rõ ràng cho dịch vụ giao đồ ăn trực tuyến, cả người tiêu dùng lẫn tài xế đều hưởng lợi.\nCâu hỏi luyện tập: Writing Task 2: Should governments impose strict safety regulations on new technologies, or let companies regulate themselves?"},"vcx-6bb4f9b014d89c8562":{"term":"verify a claim","definition":"kiểm chứng độ xác thực của một tuyên bố hoặc thông tin","usagePattern":"S + verify a claim","example":"Before quoting the survey, journalists should verify a claim about falling rents against independent rental records.","note":"Dịch ví dụ: Dạy học sinh cách kiểm chứng thông tin bằng các nguồn uy tín là điều thiết yếu trong kỷ nguyên tin giả lan truyền chóng mặt.\nPhân tích: Cặp \"verify a claim\" chuẩn xác và ngắn gọn hơn \"check if something is true\", dùng rất đẹp cho đề Tin giả, Mạng xã hội và Giáo dục tư duy phản biện.\nVí dụ 2: Responsible journalists always verify a claim with multiple witnesses before publishing breaking news. — Nhà báo có trách nhiệm luôn kiểm chứng thông tin qua nhiều nhân chứng trước khi đăng tin nóng.\nCâu hỏi luyện tập: Writing Task 2: Fake news spreads easily on social media today. Whose responsibility is it to verify online information: platforms, governments, or users?"},"vnew9-1406":{"term":"lower adoption barriers","definition":"giảm bớt rào cản tiếp cận và áp dụng (công nghệ/thói quen mới)","usagePattern":"S (policies/firms) + lower adoption barriers + for O","example":"Interest-free loans can lower adoption barriers for farmers considering water-saving equipment.","note":"Dịch ví dụ: Mở rộng trạm sạc công cộng và áp dụng hoàn thuế có thể giảm bớt rào cản để người dân chuyển sang dùng xe điện.\nPhân tích: \"Lower adoption barriers\" là cách diễn đạt sắc gọn trong Writing Task 2 khi bàn về giải pháp khuyến khích người dân sử dụng công nghệ hoặc sản phẩm xanh.\nVí dụ 2: Simple user interfaces and free digital workshops help lower adoption barriers for older adults learning online banking. — Giao diện đơn giản và các buổi hướng dẫn miễn phí giúp giảm rào cản cho người lớn tuổi làm quen với ngân hàng trực tuyến.\nCâu hỏi luyện tập: Writing Task 2: How can governments encourage more citizens to switch to electric cars and renewable home energy?"},"vnew12-1113":{"term":"issue a travel advisory","definition":"ban hành khuyến cáo du lịch / cảnh báo sức khỏe công cộng","usagePattern":"S (authorities/agencies) + issue a travel advisory","example":"Foreign ministries quickly issue a travel advisory whenever severe storms or political unrest threaten visitors’ safety.","note":"Dịch ví dụ: Bộ ngoại giao nhanh chóng ban hành khuyến cáo du lịch mỗi khi bão lớn hoặc bất ổn chính trị đe dọa an toàn của du khách.\nPhân tích: Động từ \"issue\" (ban hành chính thức) ghép với \"a travel advisory / health warning\" tạo giọng văn chuẩn xác cho các đề Du lịch, Thời tiết và Y tế.\nVí dụ 2: During peak summer heatwaves, city health agencies issue a travel advisory urging elderly residents to avoid midday outdoor trips. — Trong cao điểm nắng nóng mùa hè, cơ quan y tế thành phố phát đi khuyến cáo khuyên người cao tuổi tránh di chuyển ngoài trời giữa trưa.\nCâu hỏi luyện tập: Writing Task 2: International travel has become more common, but it also brings safety and health risks. How should governments protect travelers?"},"vnew15-0668":{"term":"deprived of basic services","definition":"bị thiếu thốn, không được tiếp cận các dịch vụ thiết yếu","usagePattern":"N + be + (chronically) deprived of basic services","example":"Residents in remote mountain villages should not be deprived of basic services such as clean water and primary clinics.","note":"Dịch ví dụ: Người dân ở các bản làng miền núi xa xôi không nên bị thiếu thốn các dịch vụ thiết yếu như nước sạch và trạm y tế cơ sở.\nPhân tích: Cấu trúc bị động \"be deprived of + [noun]\" thể hiện sắc thái mạnh mẽ về sự thiếu hụt điều đáng lẽ phải có, phù hợp cho đề bất bình đẳng và phúc lợi xã hội.\nVí dụ 2: Children who spend every evening at extra classes are often deprived of basic opportunities for outdoor play. — Trẻ em dành mọi buổi tối để học thêm thường bị tước mất những cơ hội cơ bản để vui chơi ngoài trời.\nCâu hỏi luyện tập: Writing Task 2: How can governments ensure that people living in rural areas enjoy the same standard of living as city residents?"},"vcx-b2e5a91010a8c0749e":{"term":"phase out outdated systems","definition":"loại bỏ dần theo lộ trình (công nghệ/quy định/hệ thống cũ)","usagePattern":"S + can / should + phase out outdated systems","example":"City governments need clear timelines and subsidies to phase out outdated systems without hurting low-income commuters.","note":"Dịch ví dụ: Chính quyền đô thị cần lộ trình rõ ràng và trợ cấp để loại bỏ dần các hệ thống cũ kỹ mà không gây thiệt thòi cho người đi làm thu nhập thấp.\nPhân tích: Phrasal verb \"phase out\" luôn hàm ý bỏ dần theo từng giai đoạn thay vì cấm ngay lập tức — cực kỳ hữu dụng khi đề xuất giải pháp thực tế trong Writing Task 2.\nVí dụ 2: Hospitals are working to phase out outdated systems of paper record-keeping in favor of secure digital files. — Các bệnh viện đang nỗ lực loại bỏ dần hệ thống hồ sơ giấy lỗi thời để chuyển sang hồ sơ số an toàn.\nCâu hỏi luyện tập: Writing Task 2: Should governments ban petrol vehicles and single-use plastics immediately, or phase them out gradually?"},"vnew7-0934":{"term":"build brand loyalty","definition":"xây dựng lòng trung thành và uy tín thương hiệu","usagePattern":"","example":"Honest customer service does far more to build brand loyalty than flashy celebrity endorsements.","note":"Dịch ví dụ: Dịch vụ khách hàng trung thực giúp xây dựng lòng trung thành thương hiệu hiệu quả hơn nhiều so với quảng cáo hào nhoáng của người nổi tiếng.\nPhân tích: \"Build brand loyalty\" tự nhiên và dễ áp dụng rộng hơn \"brand equity\", phù hợp cho mọi đề về quảng cáo, tiêu dùng và cạnh tranh doanh nghiệp.\nVí dụ 2: Local businesses that prioritize sustainability increasingly build brand loyalty among environmentally conscious young buyers. — Các doanh nghiệp địa phương ưu tiên tính bền vững ngày càng tạo dựng được lòng trung thành thương hiệu trong nhóm người mua trẻ quan tâm môi trường.\nCâu hỏi luyện tập: Writing Task 2: What factors make consumers stay loyal to a particular brand, and is celebrity advertising still effective?"},"vnew16-0174":{"term":"mobilize humanitarian aid","definition":"huy động viện trợ nhân đạo / phát triển","usagePattern":"transparently / swiftly / effectively + mobilize humanitarian aid","example":"Global relief organizations can mobilize humanitarian aid within hours of an earthquake to supply clean water and medicine.","note":"Dịch ví dụ: Các tổ chức cứu trợ toàn cầu có thể huy động viện trợ nhân đạo chỉ trong vài giờ sau động đất để cung cấp nước sạch và thuốc men.\nPhân tích: Cụm \"mobilize humanitarian aid\" chuẩn giọng báo chí quốc tế, rất hợp cho các đề về viện trợ nước ngoài và hợp tác toàn cầu.\nVí dụ 2: Transparent distribution systems encourage wealthy nations to mobilize humanitarian aid for long-term recovery projects. — Hệ thống phân bổ minh bạch khuyến khích các quốc gia giàu có huy động viện trợ cho những dự án phục hồi dài hạn.\nCâu hỏi luyện tập: Writing Task 2: Rich countries should provide financial and humanitarian aid to poorer nations rather than focusing only on domestic issues. Do you agree?"},"vnew14-1307":{"term":"shape consumer habits","definition":"định hình thói quen tiêu dùng","usagePattern":"S + can permanently / subtly + shape consumer habits","example":"The placement of cheaper vegetables near the entrance can shape consumer habits without limiting what shoppers may purchase.","note":"Dịch ví dụ: Thuật toán quảng cáo nhắm mục tiêu trên mạng xã hội ngày càng định hình thói quen tiêu dùng bằng cách hiển thị khuyến mãi cá nhân hóa suốt ngày đêm.\nPhân tích: Động từ \"shape\" (uốn nắn, định hình dần) kết hợp chuẩn xác với \"consumer habits\", tự nhiên và học thuật hơn \"change how people buy things\".\nVí dụ 2: Clear eco-labels and plastic bag charges can shape consumer habits toward more environmentally responsible choices. — Nhãn sinh thái rõ ràng và phí túi nhựa có thể định hướng thói quen tiêu dùng sang các lựa chọn có trách nhiệm hơn với môi trường.\nCâu hỏi luyện tập: Writing Task 2: Advertising has a powerful influence on what people buy. Is this a positive or negative development?"},"vne500-0181":{"term":"expedite recovery","definition":"đẩy nhanh quá trình phục hồi (sức khỏe, kinh tế, cộng đồng)","usagePattern":"S (banks / legal reforms) + expedite recovery + through N","example":"Reopening local clinics helped expedite recovery in neighbourhoods where flooding had interrupted routine treatment.","note":"Dịch ví dụ: Vật lý trị liệu sớm và hướng dẫn chăm sóc tại nhà rõ ràng có thể đẩy nhanh đáng kể quá trình hồi phục sau phẫu thuật lớn.\nPhân tích: Động từ trang trọng \"expedite\" (xúc tiến nhanh hơn) đi với \"recovery, approval, process\" tạo văn phong học thuật rõ rệt trong Writing Task 2.\nVí dụ 2: Targeted low-interest loans helped small hotels expedite recovery following months of travel restrictions. — Các khoản vay lãi suất thấp đúng trọng tâm đã giúp khách sạn nhỏ đẩy nhanh phục hồi sau nhiều tháng hạn chế đi lại.\nCâu hỏi luyện tập: Writing Task 2: What role should governments play in helping communities recover quickly after natural disasters or economic shocks?"},"vnew8-1492":{"term":"pare back reliance","definition":"cắt giảm dần sự phụ thuộc","usagePattern":"verb + adv + adj + noun + pare back reliance","example":"Many nations are expanding solar and wind power to pare back reliance on imported coal and gas.","note":"Dịch ví dụ: Nhiều quốc gia đang mở rộng điện mặt trời và điện gió để cắt giảm dần sự phụ thuộc vào than và khí đốt nhập khẩu.\nPhân tích: Phrasal verb \"pare back\" mang sắc thái cắt giảm có kiểm soát từng bước (khác với \"slash\" là cắt mạnh đột ngột), đi cùng \"reliance on\" rất chuẩn giọng Writing Task 2.\nVí dụ 2: Small retailers use direct online sales to pare back reliance on expensive third-party platforms. — Các nhà bán lẻ nhỏ dùng kênh bán trực tuyến trực tiếp để giảm dần sự phụ thuộc vào các nền tảng trung gian đắt đỏ.\nCâu hỏi luyện tập: Writing Task 2: Should countries aim to produce most of their own energy and food rather than relying on imports?"},"vne300-0201":{"term":"avoid tourist traps","definition":"tránh những điểm du lịch chặt chém, thương mại hóa quá mức","usagePattern":"cụm từ cố định (Collocation); S + avoid tourist traps + by V-ing / of + N","example":"When I travel to a new city, I ask local residents for food recommendations so I can avoid tourist traps.","note":"Dịch ví dụ: Khi du lịch tới một thành phố mới, tôi thường hỏi người dân bản địa chỗ ăn ngon để tránh các quán chặt chém khách du lịch.\nPhân tích: \"Tourist trap\" là cụm từ bản xứ siêu tự nhiên trong Speaking Part 1, 2 & 3 về chủ đề Du lịch, ngắn gọn hơn nhiều so với phải giải thích dài dòng.\nVí dụ 2: Independent travelers increasingly prefer small heritage towns to avoid tourist traps and experience genuine culture. — Khách du lịch tự túc ngày càng thích các thị trấn di sản nhỏ để tránh những điểm quá thương mại hóa và cảm nhận văn hóa chân thực.\nCâu hỏi luyện tập: Speaking Part 3: Why do some travelers prefer visiting lesser-known places rather than famous tourist destinations?"},"vnew11-1737":{"term":"excessive competition","definition":"sự cạnh tranh quá mức","usagePattern":"excessive competition + erode/trigger/force + O","example":"Excessive competition for university places can encourage schools to prioritise test preparation over independent inquiry.","note":"Dịch ví dụ: Trong khi thi đua lành mạnh có thể tạo động lực cố gắng, sự cạnh tranh quá mức ở trường học thường dẫn tới lo âu và làm giảm tinh thần hợp tác.\nPhân tích: Cặp \"excessive competition\" đối lập rất rõ với \"healthy competition\", giúp bạn phân tích hai mặt của vấn đề cực kỳ thuyết phục.\nVí dụ 2: Excessive competition among delivery apps has pushed drivers to take dangerous shortcuts on busy roads. — Cạnh tranh quá mức giữa các ứng dụng giao hàng đã đẩy tài xế vào việc chạy ẩu nguy hiểm trên những tuyến đường đông đúc.\nCâu hỏi luyện tập: Writing Task 2: Some people think competition brings out the best in children, while others believe cooperation is more important. Discuss both views."},"vnew15-1949":{"term":"seek refuge","definition":"tìm nơi trú ẩn an toàn (khỏi thiên tai, căng thẳng, tiếng ồn)","usagePattern":"encourage [residents] to + seek refuge at shelters","example":"Residents displaced by flooding sought refuge in community centres that could accommodate families overnight.","note":"Dịch ví dụ: Cư dân thành phố thường tìm chốn bình yên ở các công viên xanh dịp cuối tuần để tránh tiếng ồn xe cộ và sự mỏi mệt trước màn hình.\nPhân tích: \"Seek refuge (in/from)\" dùng linh hoạt ở cả hai sắc thái: tránh thiên tai trong Writing về môi trường và tìm không gian thư giãn trong Speaking về thành phố.\nVí dụ 2: Coastal communities need clear warning systems so families can seek refuge well before a major storm hits. — Các cộng đồng ven biển cần hệ thống cảnh báo rõ ràng để gia đình kịp tìm nơi trú ẩn an toàn trước khi bão lớn đổ bộ.\nCâu hỏi luyện tập: Speaking Part 2: Describe a quiet place you like to go to relax and get away from stress."},"vnew8-1364":{"term":"under public scrutiny","definition":"chịu sự soi xét, giám sát chặt chẽ của công chúng","usagePattern":"prep + adj + adj + under public scrutiny","example":"Spending decisions came under public scrutiny after the council started publishing itemised invoices.","note":"Dịch ví dụ: Các nền tảng mạng xã hội đã chịu sự giám sát gắt gao của công chúng vì để thông tin sức khỏe sai lệch lan truyền không kiểm soát.\nPhân tích: Cụm \"under public scrutiny\" thường đi cùng \"come under / be under / live under\", cực kỳ hữu ích trong đề về quyền riêng tư người nổi tiếng, truyền thông và minh bạch doanh nghiệp.\nVí dụ 2: Celebrities often complain that living under public scrutiny leaves them with almost no private family life. — Người nổi tiếng thường phàn nàn rằng việc sống dưới sự soi xét của công chúng khiến họ hầu như không còn đời sống gia đình riêng tư.\nCâu hỏi luyện tập: Writing Task 2: Do celebrities and public officials have the right to privacy, or is constant media attention part of their role?"},"vnew14-0592":{"term":"retain public oversight","definition":"duy trì quyền giám sát công khai / quản lý nhà nước","usagePattern":"retain public oversight + over + N","example":"Even when private firms operate toll roads or water supplies, governments must retain public oversight to prevent unfair pricing.","note":"Dịch ví dụ: Ngay cả khi doanh nghiệp tư nhân vận hành đường thu phí hay cấp nước, chính phủ vẫn phải duy trì giám sát công để ngăn định giá bất hợp lý.\nPhân tích: \"Retain public oversight\" là cụm lập luận cân bằng tuyệt vời trong Writing Task 2 khi bàn về tư nhân hóa dịch vụ công hoặc ứng dụng tự động hóa.\nVí dụ 2: As hospitals adopt automated diagnostic tools, medical boards should retain public oversight over clinical safety. — Khi bệnh viện ứng dụng công cụ chẩn đoán tự động, hội đồng y khoa cần duy trì quyền giám sát công khai về an toàn lâm sàng.\nCâu hỏi luyện tập: Writing Task 2: Should essential services like water, energy, and public transport be run by private companies or kept under government control?"},"vne500-0909":{"term":"high mortality rates","definition":"tỷ lệ tử vong cao","usagePattern":"exhibit / suffer from / carry + a high mortality rates","example":"Investing in vaccination and clean drinking water has dramatically lowered high mortality rates from preventable infections.","note":"Dịch ví dụ: Đầu tư vào tiêm chủng và nước uống sạch đã làm giảm mạnh tỷ lệ tử vong cao do các bệnh truyền nhiễm có thể phòng ngừa.\nPhân tích: \"High mortality rates\" là thuật ngữ y tế–dân số học chuẩn mực, rất hữu ích trong cả Writing Task 1 (số liệu dân số/y tế) lẫn Task 2.\nVí dụ 2: Severe urban air pollution contributes to high mortality rates among elderly residents with heart and lung conditions. — Ô nhiễm không khí đô thị nghiêm trọng góp phần làm tăng tỷ lệ tử vong cao ở người cao tuổi mắc bệnh tim mạch và hô hấp.\nCâu hỏi luyện tập: Writing Task 2: Prevention is better than cure. Should governments spend more healthcare funding on preventing illness than on building new hospitals?"},"vnew11-1125":{"term":"regional disparities","definition":"sự chênh lệch phát triển giữa các vùng miền","usagePattern":"S + bridge / narrow + the regional disparities","example":"Improved broadband can narrow regional disparities in access to specialist training by reaching learners far from major cities.","note":"Dịch ví dụ: Chi tiêu hạ tầng có trọng tâm là yếu tố thiết yếu để thu hẹp chênh lệch vùng miền về y tế, trường học và tiền lương.\nPhân tích: \"Regional disparities\" (thường đi với \"narrow / widen / address\") là từ vựng chủ lực cho mọi đề về bất bình đẳng thành thị–nông thôn và di cư nội địa.\nVí dụ 2: Wide regional disparities often push young workers to leave their hometowns in search of decent opportunities. — Chênh lệch vùng miền lớn thường buộc lao động trẻ rời bỏ quê hương để tìm kiếm cơ hội sống tốt hơn.\nCâu hỏi luyện tập: Writing Task 2: In many countries, wealth and opportunities are concentrated in major cities while rural regions fall behind. What causes this and how can it be fixed?"},"vnew13-1427":{"term":"administer antibiotics","definition":"Cho bệnh nhân dùng thuốc kháng sinh.","usagePattern":"clinicians + administer antibiotics","example":"Nurses should administer antibiotics at the prescribed times so that the patient receives the intended course of treatment.","note":"Dịch ví dụ: Bác sĩ chỉ nên dùng thuốc kháng sinh khi đã xác định rõ nhiễm khuẩn, thay vì dùng cho cảm cúm do virus thông thường.\nPhân tích: Động từ trang trọng \"administer\" đi rất tự nhiên với thuốc/liệu pháp y tế (antibiotics, vaccines, treatment), chính xác và học thuật hơn \"give medicine\" trong Writing Task 2.\nVí dụ 2: In rural clinics with limited diagnostic tools, healthcare staff sometimes administer antibiotics too early as a precaution. — Tại các phòng khám nông thôn thiếu thiết bị chẩn đoán, nhân viên y tế đôi khi dùng kháng sinh quá sớm để phòng ngừa.\nCâu hỏi luyện tập: Writing Task 2: Antibiotic resistance is becoming a serious global health threat. What are the main causes, and what measures can governments and doctors take?"},"vnew15-1680":{"term":"cultivate a lifelong reading habit","definition":"nuôi dưỡng thói quen đọc sách suốt đời","usagePattern":"encourage [group] to + cultivate a lifelong reading habit","example":"Parents who read aloud with their children every evening help them cultivate a lifelong reading habit before school even begins.","note":"Dịch ví dụ: Cha mẹ đọc sách cùng con mỗi tối giúp trẻ hình thành thói quen đọc sách suốt đời ngay từ trước khi đi học.\nPhân tích: Cụm \"cultivate a lifelong reading habit\" dùng cực mượt ở cả Speaking Part 1/3 về đọc sách lẫn Writing Task 2 về giáo dục trẻ em.\nVí dụ 2: Well-stocked community libraries make it much easier for teenagers to cultivate a lifelong reading habit instead of scrolling endlessly on phones. — Thư viện cộng đồng phong phú giúp thanh thiếu niên dễ nuôi dưỡng thói quen đọc sách lâu dài hơn thay vì lướt điện thoại liên tục.\nCâu hỏi luyện tập: Speaking Part 3: How can parents and schools encourage children to read more books in the digital age?"},"vnew20-0551":{"term":"cultivate scientific literacy","definition":"bồi đắp hiểu biết nền tảng về khoa học","usagePattern":"S + cultivate scientific literacy","example":"Schools need to cultivate scientific literacy so citizens can make informed decisions about vaccines, nutrition, and climate policy.","note":"Dịch ví dụ: Nhà trường cần bồi đắp hiểu biết khoa học nền tảng để công dân có thể đưa ra quyết định sáng suốt về vắc-xin, dinh dưỡng và chính sách khí hậu.\nPhân tích: \"Scientific literacy\" không chỉ là biết làm bài tập khoa học mà là khả năng hiểu và đánh giá bằng chứng khoa học trong đời sống — cụm rất đắt cho đề Giáo dục & Khoa học.\nVí dụ 2: Engaging science museums and documentaries help cultivate scientific literacy among people of all ages. — Bảo tàng khoa học sinh động và phim tài liệu giúp nuôi dưỡng hiểu biết khoa học cho người dân ở mọi lứa tuổi.\nCâu hỏi luyện tập: Writing Task 2: Should science subjects be compulsory for all high school students, even those who plan to study arts or business?"},"vcx-940fb69c286e6aee61":{"term":"separate fact from fiction","definition":"phân biệt sự thật với hư cấu / tin đồn","usagePattern":"S + separate fact from fiction","example":"With realistic AI-generated videos everywhere online, ordinary users find it increasingly difficult to separate fact from fiction.","note":"Dịch ví dụ: Khi video do AI tạo ra giống thật xuất hiện khắp nơi trên mạng, người dùng bình thường ngày càng khó phân biệt thật giả.\nPhân tích: \"Separate fact from fiction\" có nhịp điệu cân đối (alliteration: fact / fiction), rất tự nhiên và giàu ấn tượng trong cả Speaking Part 3 lẫn Writing Task 2.\nVí dụ 2: History classes should train teenagers to examine primary evidence so they can separate fact from fiction. — Giờ học lịch sử nên rèn cho học sinh cách đối chiếu tư liệu gốc để biết phân biệt sự thật với lời đồn thổi.\nCâu hỏi luyện tập: Speaking Part 3: Do you think it is harder for people to trust the news today than it was in the past?"},"vnew9-0689":{"term":"on account of","definition":"bởi vì, do tác động của","usagePattern":"S + V + O + on account of overcrowded classrooms","example":"Many commuters still prefer private motorbikes on account of unreliable bus schedules in suburban areas.","note":"Dịch ví dụ: Nhiều người đi làm vẫn chuộng xe máy cá nhân do lịch trình xe buýt ở vùng ngoại ô thiếu ổn định.\nPhân tích: \"On account of + [cụm danh từ]\" là lựa chọn trang trọng thay thế tự nhiên cho \"because of\", giúp tránh lặp từ nối trong bài luận học thuật.\nVí dụ 2: Rural hospitals struggle to retain specialists on account of lower salaries and limited equipment. — Các bệnh viện nông thôn chật vật giữ chân bác sĩ chuyên khoa vì mức lương thấp hơn và trang thiết bị hạn chế.\nCâu hỏi luyện tập: Writing Task 2: Why do many people continue to use private cars even when public transport is available?"},"vnew19-2468":{"term":"a flexible curriculum","definition":"chương trình học linh hoạt","usagePattern":"offer/follow + a a flexible curriculum","example":"A flexible curriculum allows teenagers to explore arts, coding, or vocational skills alongside core academic subjects.","note":"Dịch ví dụ: Một chương trình học linh hoạt cho phép thanh thiếu niên khám phá nghệ thuật, lập trình hoặc kỹ năng nghề song song với các môn học thuật chính.\nPhân tích: \"A flexible curriculum\" là cụm giải pháp rất dễ áp dụng cho mọi đề Writing Task 2 về đổi mới giáo dục và cá nhân hóa việc học.\nVí dụ 2: Teachers can support both fast learners and struggling students more effectively when schools adopt a flexible curriculum. — Giáo viên có thể hỗ trợ cả học sinh tiếp thu nhanh lẫn học sinh gặp khó khăn hiệu quả hơn khi trường áp dụng chương trình học linh hoạt.\nCâu hỏi luyện tập: Writing Task 2: Should all students follow the exact same national curriculum, or should schools have the freedom to adapt subjects to student interests?"},"vnew17-0207":{"term":"breathe new life into something","definition":"thổi luồng sinh khí mới vào, làm sống dậy điều gì","usagePattern":"idiom + prep + adj + breathe new life into something","example":"Turning abandoned warehouses into art galleries and cafes can breathe new life into older city districts.","note":"Dịch ví dụ: Biến những nhà kho bỏ hoang thành phòng trưng bày nghệ thuật và quán cà phê có thể thổi sức sống mới vào các khu phố cũ.\nPhân tích: Thành ngữ \"breathe new life into\" tạo ấn tượng mạnh về vốn từ tự nhiên (band 7.5+) khi nói về việc phục hồi di sản, khu đô thị cũ hoặc phương pháp giảng dạy.\nVí dụ 2: Young designers have breathed new life into traditional handwoven fabrics by adapting them for everyday wear. — Các nhà thiết kế trẻ đã làm sống dậy chất liệu dệt thủ công truyền thống bằng cách ứng dụng vào trang phục hằng ngày.\nCâu hỏi luyện tập: Writing Task 2: How can governments and communities keep traditional arts and historic neighborhoods alive in modern cities?"},"vnew19-1617":{"term":"at one's own pace","definition":"theo nhịp độ riêng của bản thân","usagePattern":"progress / absorb / explore + at one's own pace","example":"An online course lets carers study at their own pace when regular attendance would conflict with family responsibilities.","note":"Dịch ví dụ: Các khóa học trực tuyến linh hoạt cho phép người đi làm tích lũy chứng chỉ mới theo nhịp độ riêng mà không phải nghỉ việc.\nPhân tích: Cụm \"at one’s own pace\" cần chia đại từ sở hữu theo chủ ngữ (my/your/their own pace), rất tự nhiên trong cả Speaking lẫn Writing về giáo dục trực tuyến và phong cách sống.\nVí dụ 2: Many travelers prefer solo trips because they can wander through museums and cafes at their own pace. — Nhiều người thích du lịch một mình vì họ có thể thong thả dạo quanh bảo tàng và quán cà phê theo nhịp độ của riêng mình.\nCâu hỏi luyện tập: Speaking Part 3: What are the main advantages and disadvantages of online learning compared with classroom study?"},"vnew19-1632":{"term":"driven by curiosity","definition":"được thúc đẩy bởi sự tò mò, ham học hỏi","usagePattern":"be / remain + driven by curiosity","example":"Driven by curiosity about how birds navigate, the team began observing migration routes before it had a formal hypothesis.","note":"Dịch ví dụ: Trẻ em học sâu hơn nhiều khi được thúc đẩy bởi sự tò mò thay vì nỗi sợ thi trượt.\nPhân tích: Cụm phân từ \"driven by curiosity\" đối lập rất đẹp với \"driven by profit/grades\", tạo điểm nhấn lập luận trong cả đề Giáo dục lẫn Khoa học.\nVí dụ 2: Many groundbreaking scientific discoveries began with researchers driven by curiosity rather than immediate commercial profit. — Nhiều phát minh khoa học đột phá bắt đầu từ những nhà nghiên cứu làm việc vì tò mò khoa học chứ không vì lợi nhuận thương mại trước mắt.\nCâu hỏi luyện tập: Writing Task 2: Should scientific research be driven mainly by practical commercial needs or by pure curiosity?"},"vnew19-2268":{"term":"impervious to criticism","definition":"miễn nhiễm, không bị lay chuyển hoặc ảnh hưởng bởi","usagePattern":"walk / appear / remain + impervious to criticism","example":"Large technology monopolies sometimes appear impervious to criticism until strict legislation threatens their profits.","note":"Dịch ví dụ: Các tập đoàn công nghệ độc quyền lớn đôi khi tỏ ra không mảy may lay chuyển trước chỉ trích cho đến khi luật chặt chẽ đe dọa lợi nhuận của họ.\nPhân tích: Tính từ học thuật \"impervious to\" (band 8.0+) diễn tả trạng thái không bị tác động dù có áp lực bên ngoài, dùng rất đắt cho cả kinh tế lẫn hành vi xã hội.\nVí dụ 2: No local economy is entirely impervious to global energy shocks in an interconnected world. — Không nền kinh tế địa phương nào hoàn toàn miễn nhiễm với các cú sốc năng lượng toàn cầu trong một thế giới kết nối chặt chẽ.\nCâu hỏi luyện tập: Writing Task 2: Why do some large corporations continue harmful practices despite widespread public criticism?"},"vnew11-1179":{"term":"take a heavy toll","definition":"gây ra tổn hại hoặc áp lực nặng nề","usagePattern":"S + be take a heavy toll + on + [Group]","example":"Working long overtime hours every week can take a heavy toll on both physical health and personal relationships.","note":"Dịch ví dụ: Làm thêm giờ kéo dài mỗi tuần có thể gây tổn hại nặng nề lên cả sức khỏe thể chất lẫn các mối quan hệ cá nhân.\nPhân tích: Cấu trúc \"take a heavy toll on + [noun]\" diễn tả hậu quả tích tụ dần theo thời gian, tự nhiên và giàu sức nặng hơn \"have a bad effect on\".\nVí dụ 2: Constant academic competition takes a heavy toll on teenagers who already struggle to get enough sleep. — Sự cạnh tranh học tập liên tục gây áp lực nặng nề lên thanh thiếu niên vốn đã thiếu ngủ.\nCâu hỏi luyện tập: Writing Task 2: Many people today experience high levels of work-related stress. What are the causes and what can employers do to help?"},"vnew17-2671":{"term":"go Dutch","definition":"chia đều tiền ăn uống hoặc chi phí cho mỗi người","usagePattern":"Insist on V-ing / Choose to + go Dutch on every anniversary dinner","example":"When university friends eat out together, it is completely normal to go Dutch so nobody feels financially stretched.","note":"Dịch ví dụ: Khi bạn đại học đi ăn cùng nhau, việc chia đều hóa đơn là hoàn toàn bình thường để không ai cảm thấy áp lực tài chính.\nPhân tích: \"Go Dutch\" là thành ngữ khẩu ngữ chuẩn xác, ngắn gọn, rất hợp ghi điểm độ tự nhiên trong Speaking Part 1 và Part 3 về ăn uống, bạn bè và thói quen chi tiêu.\nVí dụ 2: Many young couples choose to go Dutch on early dates as a sign of mutual respect and independence. — Nhiều cặp đôi trẻ chọn chia đôi tiền ăn ở những buổi hẹn đầu như một biểu hiện của sự tôn trọng và độc lập.\nCâu hỏi luyện tập: Speaking Part 3: How have attitudes toward paying for meals with friends or partners changed among younger generations?"},"vnew17-1771":{"term":"flip the script on something","definition":"lật ngược tình thế, thay đổi hoàn toàn cách làm hoặc góc nhìn cũ","usagePattern":"S + flip the script on something + (by + V-ing)","example":"Flexible remote work has flipped the script on the old belief that employees must sit in an office to stay productive.","note":"Dịch ví dụ: Làm việc từ xa linh hoạt đã lật ngược hoàn toàn quan niệm cũ rằng nhân viên phải ngồi ở văn phòng mới làm việc hiệu quả.\nPhân tích: \"Flip the script on\" mang sắc thái hiện đại, năng động trong Speaking Part 3 khi nói về công nghệ hoặc xu hướng xã hội làm đảo lộn thói quen lâu đời.\nVí dụ 2: Free online lectures have flipped the script on who can access top-quality university instruction. — Các bài giảng trực tuyến miễn phí đã thay đổi hoàn toàn cục diện về việc ai có thể tiếp cận giảng dạy đại học chất lượng cao.\nCâu hỏi luyện tập: Speaking Part 3: What recent technological change has dramatically altered the way people work or learn?"},"vnew18-0567":{"term":"walk away empty-handed","definition":"ra về tay trắng, không thu được kết quả gì","usagePattern":"S (film / director) + can / ended up + walk away empty-handed despite nominations","example":"Community groups may walk away empty-handed if grant applications favour organisations with paid administrative staff.","note":"Dịch ví dụ: Ngay cả khi các nhà khởi nghiệp trẻ không gọi được vốn, họ hiếm khi ra về tay trắng vì phản hồi nhận được giúp ý tưởng sắc bén hơn.\nPhân tích: Cụm \"walk away empty-handed\" giàu hình ảnh hơn \"get nothing\", rất tự nhiên khi bàn về thất bại, đàm phán hoặc bài học kinh nghiệm trong Speaking Part 3.\nVí dụ 2: Negotiators compromised on working hours so that neither employers nor staff would walk away empty-handed. — Các bên đàm phán đã nhượng bộ về giờ làm việc để cả chủ doanh nghiệp lẫn nhân viên đều không ra về tay trắng.\nCâu hỏi luyện tập: Speaking Part 3: What can people learn from competitions or projects that do not end in victory?"},"vnew18-1158":{"term":"leave someone high and dry","definition":"đẩy ai vào cảnh khốn đốn, bỏ rơi không có phương án xoay xở","usagePattern":"crop failures / severe droughts + leave someone high and dry","example":"Sudden company closures without notice can leave hundreds of workers high and dry while they search for new jobs.","note":"Dịch ví dụ: Việc công ty đóng cửa đột ngột không báo trước có thể đẩy hàng trăm công nhân vào cảnh khốn đốn trong lúc tìm việc mới.\nPhân tích: Thành ngữ \"leave [someone] high and dry\" thường dùng ở cả thể chủ động lẫn bị động (\"be left high and dry\"), diễn đạt sắc nét tình huống bị bỏ rơi giữa chừng.\nVí dụ 2: When the main sponsor withdrew a week before the festival, the organizers were left high and dry. — Khi nhà tài trợ chính rút lui một tuần trước lễ hội, ban tổ chức rơi vào cảnh trở tay không kịp.\nCâu hỏi luyện tập: Speaking Part 3: Should governments provide stronger financial support when workers lose their jobs unexpectedly?"},"vne500-1448":{"term":"improve service quality","definition":"nâng cao chất lượng dịch vụ","usagePattern":"improve service quality across/through + N","example":"Healthy competition often pushes private healthcare clinics and transport operators to improve service quality.","note":"Dịch ví dụ: Cạnh tranh lành mạnh thường thúc đẩy các phòng khám tư và đơn vị vận tải nâng cao chất lượng dịch vụ.\nPhân tích: Cụm \"improve service quality\" tuy đơn giản nhưng kết hợp rất tự nhiên với các chủ đề Dịch vụ công, Du lịch và Cạnh tranh thị trường.\nVí dụ 2: Collecting regular passenger feedback helps bus companies identify bottlenecks and improve service quality. — Thu thập phản hồi hành khách thường xuyên giúp các hãng xe buýt phát hiện điểm nghẽn và cải thiện chất lượng dịch vụ.\nCâu hỏi luyện tập: Speaking Part 3: What makes a customer service experience memorable, and how can businesses train staff better?"},"vne400-0859":{"term":"leave no room for error","definition":"không còn chỗ cho sai sót hoặc sự tùy hứng","usagePattern":"there is + leave no room for error + in/when + N/V-ing","example":"In safety-critical professions such as surgery and aviation, strict checklists leave no room for error.","note":"Dịch ví dụ: Trong những ngành đòi hỏi an toàn tuyệt đối như phẫu thuật và hàng không, quy trình kiểm tra nghiêm ngặt không cho phép sai sót.\nPhân tích: Cụm \"leave no room for + [danh từ không đếm được]\" (error, doubt, creativity, complacency) cực kỳ gọn và sắc bén cho lập luận Writing Task 2.\nVí dụ 2: Critics argue that rigid exam-focused curricula leave no room for error or independent experimentation. — Giới phê bình cho rằng chương trình học quá nặng thi cử không chừa chỗ cho thử nghiệm hay học từ sai lầm.\nCâu hỏi luyện tập: Writing Task 2: Do modern school systems focus too much on standardized exams at the expense of creativity?"},"vne1000-0736":{"term":"deterred by high costs","definition":"bị chùn bước, ngần ngại vì chi phí quá cao","usagePattern":"be + deterred by high costs","example":"Many middle-income drivers want cleaner vehicles but remain deterred by high costs and limited charging stations.","note":"Dịch ví dụ: Nhiều tài xế thu nhập trung bình muốn dùng xe sạch hơn nhưng vẫn chùn bước vì chi phí cao và trạm sạc còn ít.\nPhân tích: Động từ \"deter\" ở dạng bị động \"be deterred by\" diễn tả rào cản khiến người ta từ bỏ ý định, tự nhiên và học thuật hơn \"stopped by\".\nVí dụ 2: Talented students from rural families are often deterred by high costs when considering studying abroad. — Học sinh giỏi từ gia đình nông thôn thường ngần ngại vì chi phí cao khi cân nhắc việc du học.\nCâu hỏi luyện tập: Writing Task 2: What prevents ordinary people from adopting environmentally friendly products, and how can this be overcome?"},"vne500-0412":{"term":"spearhead a green initiative","definition":"dẫn đầu, tiên phong triển khai một sáng kiến xanh","usagePattern":"S + spearhead a green initiative + to V / across N","example":"University student clubs often spearhead a green initiative on campus by replacing plastic cups with reusable bottles.","note":"Dịch ví dụ: Các câu lạc bộ sinh viên thường tiên phong triển khai sáng kiến xanh trong trường bằng cách thay ly nhựa bằng bình nước tái sử dụng.\nPhân tích: Động từ \"spearhead\" (đứng mũi chịu sào, tiên phong dẫn dắt) tạo sắc thái chủ động và mạnh mẽ hơn hẳn \"lead\" trong Writing Task 2.\nVí dụ 2: Wealthier countries have both the funding and technology to spearhead a green initiative that smaller nations can adopt. — Các quốc gia giàu có vừa có nguồn vốn vừa có công nghệ để đi đầu một sáng kiến xanh mà các nước nhỏ hơn có thể học theo.\nCâu hỏi luyện tập: Writing Task 2: Should wealthy countries take the lead in developing and sharing green technology with developing nations?"},"vne700-0792":{"term":"retain skilled talent","definition":"giữ chân nhân sự có tay nghề cao","usagePattern":"retain skilled talent + [in a competitive market]","example":"Companies that offer flexible hours and fair promotion paths find it much easier to retain skilled talent.","note":"Dịch ví dụ: Những công ty có giờ làm linh hoạt và lộ trình thăng tiến công bằng dễ giữ chân nhân sự giỏi hơn nhiều.\nPhân tích: Động từ \"retain\" (giữ chân lâu dài) đi với \"skilled talent / staff\" chuẩn xác và chuyên nghiệp hơn \"keep good workers\" trong Writing Task 2.\nVí dụ 2: Public hospitals must improve working conditions if they hope to retain skilled talent rather than losing nurses to private clinics. — Bệnh viện công phải cải thiện điều kiện làm việc nếu muốn giữ chân nhân lực giỏi thay vì để điều dưỡng chuyển sang phòng khám tư.\nCâu hỏi luyện tập: Writing Task 2: Apart from high salaries, what factors are most important for keeping employees motivated and loyal to their employers?"},"vnew6-1446":{"term":"cultivate a skilled workforce","definition":"đào tạo và phát triển lực lượng lao động có tay nghề","usagePattern":"cultivate + cultivate a skilled workforce","example":"To transition toward high-value industries, developing nations must cultivate a skilled workforce through vocational partnerships.","note":"Dịch ví dụ: Để chuyển dịch sang các ngành giá trị cao, các nước đang phát triển phải xây dựng đội ngũ lao động lành nghề thông qua hợp tác đào tạo nghề.\nPhân tích: \"Cultivate a skilled workforce\" kết nối mượt mà hai chủ đề lớn Giáo dục và Kinh tế, rất dễ ghi điểm trong Writing Task 2.\nVí dụ 2: Subsidizing adult retraining programs helps countries cultivate a skilled workforce even as older factory jobs disappear. — Trợ cấp các chương trình đào tạo lại cho người trưởng thành giúp quốc gia xây dựng lực lượng lao động có kỹ năng ngay cả khi việc làm nhà máy cũ biến mất.\nCâu hỏi luyện tập: Writing Task 2: Should governments invest more in vocational training or in traditional university education to strengthen the economy?"}};
  function syncRescuedCuratedCards(data) {
    if (!data || !Array.isArray(data.cards)) return;
    for (let i = 0; i < data.cards.length; i++) {
      const c = data.cards[i];
      if (!c || !c.id) continue;
      const fix = RESCUED_CURATED_SYNC[c.id];
      if (!fix || c.reviewedHiddenRestore) continue;
      c.term = fix.term;
      if (fix.definition) c.definition = fix.definition;
      if (fix.usagePattern) c.usagePattern = fix.usagePattern;
      if (Array.isArray(c.variants) && c.variants[0]) {
        if (fix.definition) c.variants[0].definition = fix.definition;
        if (fix.usagePattern) c.variants[0].usagePattern = fix.usagePattern;
        if (fix.example) c.variants[0].example = fix.example;
        if (fix.note) c.variants[0].note = fix.note;
      }
    }
  }
  /* RESCUED_CURATED_SYNC_END */
  function consolidateVnExpressWaves(data) {
    if (!data || !Array.isArray(data.cards)) return data;
    syncRescuedCuratedCards(data);
    const isVneId = id => /^vnexpress-/i.test(String(id || '')) && String(id || '').toLowerCase() !== 'vnexpress-all';
    const isNewsTopicId = id => /^(vnexpress|guardian)-/i.test(String(id || ''));
    const ALIAS = {
      business: 'economy',
      markets: 'economy',
      property: 'housing',
      traffic: 'transport',
      infrastructure: 'transport',
      travel: 'tourism',
      sports: 'sport',
      world: 'globalisation',
      globalization: 'globalisation',
      urbanization: 'cities',
      urbanisation: 'cities',
      tech: 'technology',
      wellness: 'health',
      medicine: 'health',
      law: 'crime',
      policy: 'government',
      politics: 'government',
      climate: 'environment',
      nature: 'environment',
      animals: 'wildlife',
      music: 'arts',
      lifestyle: 'culture',
      career: 'work',
      employment: 'work',
      jobs: 'work',
      money: 'finance',
      banking: 'finance',
      parenting: 'family',
      children: 'family',
      agriculture: 'food',
      cuisine: 'food',
      language: 'language-communication',
      oceans: 'oceans-water',
      ocean: 'oceans-water',
      water: 'oceans-water',
      population: 'population-migration',
      migration: 'population-migration',
    };
    const EXTRA_META = {
      society: { title: 'Society & Modern Life', description: 'Từ vựng về xu hướng xã hội, lối sống hiện đại và biến chuyển cộng đồng.', accent: 'violet' },
      perspectives: { title: 'Society & Modern Life', description: 'Từ vựng về xu hướng xã hội, lối sống hiện đại và biến chuyển cộng đồng.', accent: 'violet' },
      'language-communication': { title: 'Language & Communication', description: 'Từ vựng bổ sung theo chủ đề Language & Communication.', accent: 'mint' },
      'oceans-water': { title: 'Oceans & Water', description: 'Từ vựng bổ sung theo chủ đề Oceans & Water.', accent: 'blue' },
      'population-migration': { title: 'Population & Migration', description: 'Từ vựng bổ sung theo chủ đề Population & Migration.', accent: 'coral' },
      'general-academic': { title: 'Chủ đề học thuật khác', description: 'Các cụm từ IELTS Band 8.5–9.0 thuộc các lĩnh vực học thuật mở rộng khác.', accent: 'sky' },
    };
    const TITLE_PREFIX_MAP = new Map();
    if (Array.isArray(data.topics)) {
      for (const t of data.topics) {
        if (t && t.id && t.title && !t.id.startsWith('speaking-unit-') && !isNewsTopicId(t.id)) {
          const tl = String(t.title).toLowerCase();
          if (tl.includes('language')) { TITLE_PREFIX_MAP.set('language', t.id); TITLE_PREFIX_MAP.set('language-communication', t.id); }
          if (tl.includes('ocean') || tl.includes('water')) { TITLE_PREFIX_MAP.set('oceans', t.id); TITLE_PREFIX_MAP.set('oceans-water', t.id); }
          if (tl.includes('population') || tl.includes('migration')) { TITLE_PREFIX_MAP.set('population', t.id); TITLE_PREFIX_MAP.set('population-migration', t.id); }
        }
      }
    }

    const validTopicIds = new Set();
    if (Array.isArray(data.topics)) {
      for (const t of data.topics) {
        if (t && t.id && !t.id.startsWith('speaking-unit-') && !isNewsTopicId(t.id)) {
          validTopicIds.add(t.id);
        }
      }
    }

    const createdTopics = new Map();
    function ensureCustomTopic(rawId) {
      const cleanId = String(rawId || 'general-academic').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'general-academic';
      const rawFinal = cleanId === 'perspectives' ? 'society'
        : cleanId === 'language' ? 'language-communication'
        : (cleanId === 'oceans' || cleanId === 'ocean' || cleanId === 'water') ? 'oceans-water'
        : (cleanId === 'population' || cleanId === 'migration') ? 'population-migration'
        : cleanId;
      const finalId = TITLE_PREFIX_MAP.get(rawFinal) || rawFinal;
      if (validTopicIds.has(finalId)) return finalId;
      if (!createdTopics.has(finalId)) {
        const preset = EXTRA_META[finalId];
        const title = preset ? preset.title : finalId.split('-').map(w => w ? w[0].toUpperCase() + w.slice(1) : '').join(' ');
        const desc = preset ? preset.description : `Từ vựng IELTS Band 8.5–9.0 chuyên sâu về chủ đề ${title}.`;
        createdTopics.set(finalId, { id: finalId, title, description: desc, accent: preset ? preset.accent : 'sky' });
        validTopicIds.add(finalId);
      }
      return finalId;
    }

    function pickPrimaryTopic(card) {
      const rawList = [];
      if (Array.isArray(card.topics)) rawList.push(...card.topics);
      if (card.sourceTopics && typeof card.sourceTopics === 'object') {
        for (const arr of Object.values(card.sourceTopics)) {
          if (Array.isArray(arr)) rawList.push(...arr);
        }
      }
      let unmappedTag = '';
      for (const tid of rawList) {
        const s = String(tid || '').trim();
        if (!s || s.startsWith('speaking-unit-') || isNewsTopicId(s)) continue;
        if (validTopicIds.has(s)) return s;
        const mappedTitleId = TITLE_PREFIX_MAP.get(s.toLowerCase());
        if (mappedTitleId && validTopicIds.has(mappedTitleId)) return mappedTitleId;
        const aliased = ALIAS[s.toLowerCase()];
        if (aliased && validTopicIds.has(aliased)) return aliased;
        if (!unmappedTag) unmappedTag = s;
      }
      const ctx = String(card.variants && card.variants[0] && card.variants[0].context || '').toLowerCase();
      for (const [k, v] of Object.entries(ALIAS)) {
        if (ctx.includes(k) && validTopicIds.has(v)) return v;
      }
      const blob = (String(card.term || '') + ' ' + String(card.definition || '')).toLowerCase();
      if (/school|student|universit|learn|teach|curriculum|exam|tuition/.test(blob) && validTopicIds.has('education')) return 'education';
      if (/climate|carbon|emission|flood|typhoon|pollut|forest|waste|green|solar|wind/.test(blob) && validTopicIds.has('environment')) return 'environment';
      if (/hospital|patient|disease|health|medical|mental|vaccine|cancer|diet|sleep/.test(blob) && validTopicIds.has('health')) return 'health';
      if (/\bai\b|chip|semiconductor|cyber|digital|software|robot|data|startup|5g/.test(blob) && validTopicIds.has('technology')) return 'technology';
      if (/metro|airport|traffic|highway|expressway|rail|port|flight|commut/.test(blob) && validTopicIds.has('transport')) return 'transport';
      if (/crime|fraud|corrupt|police|court|prison|law|illegal|smuggl/.test(blob) && validTopicIds.has('crime')) return 'crime';
      if (/policy|government|ministry|reform|tax|regulat|public|parliament/.test(blob) && validTopicIds.has('government')) return 'government';
      if (/tourist|tourism|hotel|visa|heritage|island|destination|travel/.test(blob) && validTopicIds.has('tourism')) return 'tourism';
      if (/house|housing|apartment|rent|real estate|urban|city|cities/.test(blob) && validTopicIds.has('housing')) return 'housing';
      if (/worker|salary|job|employ|layoff|labor|labour|career|workplace/.test(blob) && validTopicIds.has('work')) return 'work';
      if (/food|rice|coffee|farm|agricult|seafood|crop|nutrition/.test(blob) && validTopicIds.has('food')) return 'food';
      if (/bank|inflation|interest rate|stock|bond|gold|mortgage|credit/.test(blob) && validTopicIds.has('finance')) return 'finance';
      if (/trade|tariff|export|import|diplomat|global|asean|geopolit/.test(blob) && validTopicIds.has('globalisation')) return 'globalisation';
      return ensureCustomTopic(unmappedTag || 'general-academic');
    }

    const foundVneWaves = new Set();
    let vneCardCount = 0;

    for (const c of data.cards) {
      if (!c) continue;
      const speakingUnits = Array.isArray(c.topics)
        ? c.topics.filter(t => String(t || '').startsWith('speaking-unit-'))
        : [];
      const primary = pickPrimaryTopic(c);
      c.topics = speakingUnits.length ? [primary, ...speakingUnits] : [primary];

      let isVneCard = false;
      if (Array.isArray(c.variants)) {
        for (const v of c.variants) {
          if (v && isVneId(v.source)) {
            foundVneWaves.add(v.source);
            v.source = 'vnexpress-all';
            isVneCard = true;
          } else if (v && v.source === 'vnexpress-all') {
            isVneCard = true;
          }
        }
      }
      if (c.sourceTopics && typeof c.sourceTopics === 'object') {
        const nextSt = {};
        for (const k of Object.keys(c.sourceTopics)) {
          const mappedKey = isVneId(k) ? 'vnexpress-all' : k;
          if (isVneId(k) || mappedKey === 'vnexpress-all') {
            if (isVneId(k)) foundVneWaves.add(k);
            isVneCard = true;
          }
          if (mappedKey === 'pdf-8' && speakingUnits.length) {
            nextSt[mappedKey] = speakingUnits.slice();
          } else {
            nextSt[mappedKey] = [primary];
          }
        }
        c.sourceTopics = nextSt;
      }
      if (isVneCard) vneCardCount++;
    }

    if (Array.isArray(data.topics)) {
      data.topics = data.topics.filter(t => t && t.id && !isNewsTopicId(t.id));
      for (const ct of createdTopics.values()) {
        if (!data.topics.some(t => t && t.id === ct.id)) data.topics.push(ct);
      }
      // Final title-dedup pass: merge any duplicate non-speaking-unit topic boxes sharing the same title or canonical group
      const canonByTitle = new Map();
      const idRemap = new Map();
      const dedupedTopics = [];
      const cardCountsByTopic = Object.create(null);
      for (const c of data.cards) {
        if (!c || !Array.isArray(c.topics)) continue;
        for (const tid of c.topics) {
          if (tid) cardCountsByTopic[tid] = (cardCountsByTopic[tid] || 0) + 1;
        }
      }
      const normTopicKey = (t) => {
        const raw = String(t.title || t.id).normalize('NFKC').toLowerCase().replace(/&amp;/g, '&').replace(/[\u00a0\s]+/g, ' ').trim();
        if (raw === 'language & communication' || raw === 'language and communication' || raw === 'languages & communication') return 'language & communication';
        if (raw === 'population & migration' || raw === 'population and migration') return 'population & migration';
        if (raw === 'oceans & water' || raw === 'oceans and water' || raw === 'ocean & water' || raw === 'ocean and water') return 'oceans & water';
        return raw;
      };
      // Sort so the box with MORE cards (or non-generic description) wins as canonical keepId
      const groupedByKey = new Map();
      for (const t of data.topics) {
        if (!t || !t.id) continue;
        if (String(t.id).startsWith('speaking-unit-')) continue;
        const tk = normTopicKey(t);
        if (!groupedByKey.has(tk)) groupedByKey.set(tk, []);
        groupedByKey.get(tk).push(t);
      }
      for (const [tk, list] of groupedByKey.entries()) {
        if (list.length > 1) {
          list.sort((a, b) => (cardCountsByTopic[b.id] || 0) - (cardCountsByTopic[a.id] || 0));
          const keepId = list[0].id;
          canonByTitle.set(tk, keepId);
          for (let i = 1; i < list.length; i++) {
            if (list[i].id !== keepId) idRemap.set(list[i].id, keepId);
          }
        } else {
          canonByTitle.set(tk, list[0].id);
        }
      }
      for (const t of data.topics) {
        if (!t || !t.id) continue;
        if (String(t.id).startsWith('speaking-unit-') || !idRemap.has(t.id)) {
          dedupedTopics.push(t);
        }
      }
      if (idRemap.size > 0) {
        data.topics = dedupedTopics;
        for (const c of data.cards) {
          if (!c) continue;
          if (Array.isArray(c.topics)) {
            c.topics = Array.from(new Set(c.topics.map(tid => idRemap.get(tid) || tid)));
          }
          if (c.sourceTopics && typeof c.sourceTopics === 'object') {
            for (const k of Object.keys(c.sourceTopics)) {
              if (Array.isArray(c.sourceTopics[k])) {
                c.sourceTopics[k] = Array.from(new Set(c.sourceTopics[k].map(tid => idRemap.get(tid) || tid)));
              }
            }
          }
        }
      }
      // Rebalance oversized topics (>1050 cards) into under-1000 thematic topics with strict donor floor >=1050 (strictly idempotent)
      if (Array.isArray(data.cards) && data.cards.length > 5000 && Array.isArray(data.topics)) {
        const topicIdByAlias = new Map();
        for (const t of data.topics) {
          if (!t || !t.id) continue;
          const id = String(t.id);
          const tk = String(t.title || id).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
          topicIdByAlias.set(id, id);
          if (tk === 'oceans & water' || tk === 'ocean & water') { topicIdByAlias.set('oceans', id); topicIdByAlias.set('oceans-water', id); }
          if (tk === 'language & communication' || tk === 'languages & communication') { topicIdByAlias.set('language', id); topicIdByAlias.set('language-communication', id); }
          if (tk === 'population & migration') { topicIdByAlias.set('population', id); topicIdByAlias.set('population-migration', id); }
        }
        const RULES = [
          { alias: 'energy', rx: /\b(energy|solar|wind power|renewable|electricity|power grid|fossil fuel|coal|crude oil|natural gas|nuclear power|hydropower|power plant|battery|carbon emission|greenhouse gas|clean fuel|megawatt|kilowatt|decarboniz|geothermal|biofuel)\b/gi },
          { alias: 'oceans', rx: /\b(ocean|marine|sea level|coral|reef|coastal|maritime|fishery|fisheries|seafood|tide|wave|offshore|island|beach|waterway|river|aquatic|flood|water supply|watershed|estuary|mangrove|shipping lane|seaport|plastic waste)\b/gi },
          { alias: 'speaking-weather-seasons', rx: /\b(weather|season|monsoon|typhoon|storm|heatwave|drought|rainfall|temperature|forecast|humid|winter|summer|autumn|spring|cold snap|hot spell|cyclone|el nino|precipitation|extreme heat|landslide)\b/gi },
          { alias: 'housing', rx: /\b(housing|apartment|rent|rental|tenant|landlord|mortgage|real estate|homeowner|condo|property market|living space|residential|affordable home|home price|housing crisis|homebuyer|eviction|suburban home)\b/gi },
          { alias: 'cities', rx: /\b(city|cities|urban|metropolitan|municipal|downtown|suburb|skyline|urban infrastructure|sidewalk|public space|megacity|urbanization|district|street life|civic|smart city|zoning|commuter)\b/gi },
          { alias: 'media', rx: /\b(media|advertising|advertisement|journalis|press|broadcast|social media|influencer|viral|headline|newsroom|propaganda|misinformation|disinformation|marketing campaign|brand awareness|publicity|tabloid|podcast|streaming platform)\b/gi },
          { alias: 'science', rx: /\b(science|scientific|research|laboratory|experiment|scientist|breakthrough|discovery|hypothesis|quantum|genetic|biotech|space exploration|astronomy|physics|chemistry|clinical trial|peer-reviewed|researcher|genome)\b/gi },
          { alias: 'family', rx: /\b(family|parent|parenting|childcare|sibling|elderly care|intergenerational|marriage|divorce|upbringing|kinship|relatives|motherhood|fatherhood|childhood|juvenile|family bond|nuclear family|extended family)\b/gi },
          { alias: 'population', rx: /\b(population|demograph|aging|ageing|birth rate|fertility|migration|migrant|immigrant|emigrant|overpopulation|census|depopulation|elderly ratio|labor force|brain drain|refugee|resettlement)\b/gi },
          { alias: 'language', rx: /\b(language|linguist|bilingual|multilingual|dialect|accent|vocabulary|fluency|translation|interpret|communication skill|slang|mother tongue|literacy|rhetoric|proficiency|native speaker|english|phonetic)\b/gi },
          { alias: 'sport', rx: /\b(sport|exercise|workout|fitness|athlete|marathon|football|soccer|tennis|badminton|swim|gym|training|coach|tournament|championship|match|stadium|medal|olympic|athletic|endurance|league)\b/gi },
          { alias: 'speaking-daily-routine-time-management', rx: /\b(daily|routine|morning|schedule|time management|deadline|habit|productivity|workday|punctual|procrastinat|work-life balance|sleep|burnout|overwork|shift work|daily commute|time-saving|multitask)\b/gi },
          { alias: 'speaking-hobbies-free-time', rx: /\b(hobby|hobbies|leisure|free time|pastime|recreation|collect|gardening|craft|hiking|cycling|camping|weekend getaway|unwinding|outdoor activity|amateur|enthusiast|club|photography)\b/gi },
          { alias: 'speaking-gifts-celebrations', rx: /\b(gift|present|souvenir|festival|holiday|celebrat|tet|lunar new year|ceremony|anniversary|feast|firework|festive|tradition|hospitality|banquet|ritual|commemorat)\b/gi },
          { alias: 'wildlife', rx: /\b(wildlife|species|endangered|biodiversity|habitat|ecosystem|conservation|poaching|animal|fauna|flora|mammal|bird|reptile|sanctuary|national park|extinction|predator|forest)\b/gi },
          { alias: 'arts', rx: /\b(art|artist|music|concert|museum|gallery|exhibition|painting|sculpture|theater|theatre|opera|symphony|literature|poetry|cinema|aesthetic|artistic|masterpiece|craftsmanship)\b/gi },
          { alias: 'equality', rx: /\b(equality|inequality|gender|discrimination|diversity|inclusion|inclusive|minority|marginalized|equity|human rights|empowerment|glass ceiling|pay gap|social justice|accessibility|bias|stereotype)\b/gi }
        ];
        const resolvedRules = [];
        const targetIds = new Set();
        for (const r of RULES) {
          const realId = topicIdByAlias.get(r.alias);
          if (realId) { resolvedRules.push({ id: realId, rx: r.rx }); targetIds.add(realId); }
        }
        const DONOR_FLOOR = 1050;
        const TARGET_CAP = 1060;
        const counts = Object.create(null);
        for (const c of data.cards) {
          if (!c || !Array.isArray(c.topics)) continue;
          const tid = c.topics.find(t => t && !String(t).startsWith('speaking-unit-'));
          if (tid) counts[tid] = (counts[tid] || 0) + 1;
        }
        const candidates = [];
        for (const c of data.cards) {
          if (!c || !Array.isArray(c.topics)) continue;
          const tid = c.topics.find(t => t && !String(t).startsWith('speaking-unit-'));
          if (!tid || targetIds.has(tid) || (counts[tid] || 0) <= DONOR_FLOOR) continue;
          if (/^(grammar|lexical-patterns|phrasal|speaking-cum-|speaking-tranh-)/.test(tid)) continue;
          const v0 = (Array.isArray(c.variants) && c.variants[0]) || {};
          const titleText = String(v0.sourceTitle || '');
          const bodyText = String(c.term || '') + ' ' + String(v0.example || '');
          let bestTarget = null, bestScore = 0;
          for (const r of resolvedRules) {
            const tm = titleText.match(r.rx);
            const bm = bodyText.match(r.rx);
            const score = (tm ? tm.length * 2 : 0) + (bm ? bm.length : 0);
            if (score >= 2 && score > bestScore) { bestScore = score; bestTarget = r.id; }
          }
          if (bestTarget && (counts[bestTarget] || 0) < TARGET_CAP) {
            candidates.push({ card: c, from: tid, to: bestTarget, score: bestScore });
          }
        }
        candidates.sort((a, b) => (b.score - a.score) || String(a.card.id || '').localeCompare(String(b.card.id || '')));
        for (const cand of candidates) {
          if ((counts[cand.from] || 0) <= DONOR_FLOOR) continue;
          if ((counts[cand.to] || 0) >= TARGET_CAP) continue;
          const su = cand.card.topics.filter(t => String(t).startsWith('speaking-unit-'));
          cand.card.topics = [cand.to, ...su];
          if (cand.card.sourceTopics && typeof cand.card.sourceTopics === 'object') {
            for (const k of Object.keys(cand.card.sourceTopics)) {
              cand.card.sourceTopics[k] = [cand.to];
            }
          }
          counts[cand.from]--;
          counts[cand.to] = (counts[cand.to] || 0) + 1;
        }
      }
    }

    if (Array.isArray(data.sources) && vneCardCount > 0) {
      for (const s of data.sources) {
        if (s && isVneId(s.id)) foundVneWaves.add(s.id);
      }
      const wc = Math.max(foundVneWaves.size, Number(data.__kfVneWaveCount || 0));
      if (wc > 0) data.__kfVneWaveCount = wc;
      const wl = wc > 0 ? `${wc} đợt báo chí` : 'nhiều đợt báo chí';
      data.sources = data.sources.filter(s => s && !isVneId(s.id) && s.id !== 'vnexpress-all');
      data.sources.push({
        id: 'vnexpress-all',
        title: `VnExpress International · Tổng hợp (${wl})`,
        category: 'Academic vocabulary',
        originalCount: vneCardCount,
        supplements: 0
      });
    }

    if (typeof data.cardCount === 'number') data.cardCount = data.cards.length;

      // Pass 2: Strict term-only spillover from oversized topics (>1500 cards) into smaller thematic topics (cap 1500, donor floor 1450, strictly idempotent)
      if (Array.isArray(data.cards) && data.cards.length > 5000 && Array.isArray(data.topics)) {
        const SPILL_FLOOR = 1500;
        const SPILL_CAP = 1500;
        const SPILL_RULES = [
          { target: 'finance', rx: /\b(bank|banking|mortgage|loan|credit|debt|savings|household budget|personal finance|interest rate|inflation|recession|pension|insurance|stock market|equity|bond|investor|investment|dividend|bankruptcy|taxpayer|cryptocurrency|fintech|remittance|microfinance|cashless|wallet|overdraft|borrowing|lending|interest-bearing)\b/i },
          { target: 'globalisation', rx: /\b(export|import|tariff|trade war|free trade|supply chain|multinational|cross-border|foreign direct investment|fdi|geopolitic|bilateral|multilateral|customs|outsourcing|offshoring|global market|worldwide|international trade|protectionism|sanction|diplomatic|asean|wto|embargo)\b/i },
          { target: 'work', rx: /\b(worker|employee|employer|workplace|layoff|redundancy|wage|salary|payroll|minimum wage|remote work|hybrid work|gig economy|freelance|unemployment|labor force|labour force|recruitment|hiring|promotion|burnout|overtime|trade union|strike|career|job market|apprenticeship|intern|reskilling|upskilling|workforce)\b/i },
          { target: 'housing', rx: /\b(housing|real estate|property|apartment|condo|mortgage|rent|rental|tenant|landlord|homeowner|homebuyer|eviction|homeless|affordable home|residential|suburban|gentrification|slum|social housing)\b/i },
          { target: 'tourism', rx: /\b(tourist|tourism|hospitality|hotel|resort|airline|aviation|visa|passport|sightseeing|ecotourism|backpacker|itinerary|traveler|traveller|cruise|destination|holidaymaker|souvenir|charter flight)\b/i },
          { target: 'transport', rx: /\b(highway|expressway|metro|subway|railway|railroad|commuter|traffic|congestion|airport|seaport|shipping|logistics|freight|electric vehicle|ev charging|autonomous vehicle|public transit|bus rapid|toll|pedestrian|cycling lane|bike lane|ride-hailing|infrastructure)\b/i },
          { target: 'cities', rx: /\b(urban|city|cities|metropolitan|municipal|downtown|skyline|megacity|urbanization|urbanisation|zoning|sidewalk|public space|civic|smart city|borough|district|sprawl|inner-city)\b/i },
          { target: 'crime', rx: /\b(crime|criminal|fraud|scam|embezzlement|bribery|corruption|money laundering|cybercrime|phishing|ransomware|hacking|theft|robbery|smuggling|trafficking|prosecution|indictment|verdict|prison|detention|law enforcement|police|judiciary|courtroom|litigation|penalty|crackdown|illegal|illicit)\b/i },
          { target: 'equality', rx: /\b(inequality|discrimination|gender gap|pay gap|minority|marginalized|marginalised|disadvantaged|social mobility|inclusivity|diversity|human rights|civil rights|poverty|low-income|welfare|social safety net|empowerment|vulnerable group|underrepresented|prejudice|bias|equity)\b/i },
          { target: 'energy', rx: /\b(solar|wind power|renewable|hydropower|nuclear power|fossil fuel|coal|crude oil|natural gas|electricity|power grid|power plant|battery|megawatt|kilowatt|decarboniz|biofuel|geothermal|energy transition|net-zero|clean energy|green hydrogen|lng|petroleum)\b/i },
          { target: 'oceans-water', rx: /\b(ocean|marine|sea level|coral|reef|coastal|maritime|fishery|fisheries|aquaculture|seafood|tide|offshore|waterway|river|estuary|mangrove|watershed|freshwater|desalination|salinity|seawater|aquifer|groundwater|shipping lane|seaport|oil spill|marine plastic)\b/i },
          { target: 'wildlife', rx: /\b(wildlife|endangered|biodiversity|poaching|habitat|species|ecosystem|conservation|deforestation|reforestation|fauna|flora|predator|mammal|migratory|sanctuary|national park|extinction|animal welfare)\b/i },
          { target: 'speaking-weather-seasons', rx: /\b(typhoon|hurricane|cyclone|monsoon|heatwave|drought|flooding|flash flood|storm|rainfall|precipitation|el nino|la nina|cold snap|blizzard|wildfire|landslide|extreme weather|temperature|seasonal|humidity|forecast)\b/i },
          { target: 'food', rx: /\b(agriculture|agricultural|farming|farmer|crop|harvest|livestock|poultry|fertilizer|pesticide|organic food|food security|nutrition|malnutrition|obesity|diet|dietary|processed food|ultra-processed|restaurant|cuisine|beverage|dairy|grain|rice|coffee|agribusiness|famine)\b/i },
          { target: 'science', rx: /\b(research|researcher|laboratory|experiment|clinical trial|genome|genetic|dna|biotech|quantum|physics|chemistry|astronomy|spacecraft|satellite|observatory|peer-reviewed|hypothesis|breakthrough|molecular|neuroscience|stem cell|microbiology|archaeolog)\b/i },
          { target: 'media', rx: /\b(social media|journalism|journalist|newsroom|broadcast|advertising|advertisement|propaganda|misinformation|disinformation|fake news|algorithmic feed|influencer|content creator|podcast|streaming|tabloid|censorship|press freedom|publicity|viral|clickbait)\b/i },
          { target: 'family', rx: /\b(family|parent|parenting|childcare|childhood|sibling|elderly care|nursing home|intergenerational|marriage|divorce|upbringing|maternity|paternity|juvenile|adolescent|teenager|household|caregiver|kinship)\b/i },
          { target: 'population-migration', rx: /\b(demographic|aging population|ageing population|birth rate|fertility rate|life expectancy|migration|migrant|immigrant|emigrant|refugee|asylum|brain drain|depopulation|overpopulation|census|urban-rural migration|diaspora|resettlement)\b/i },
          { target: 'sport', rx: /\b(athlete|athletic|championship|tournament|olympic|marathon|fitness|workout|exercise|sedentary|stadium|coach|referee|doping|sportsmanship|league|training regimen|physical activity|cardiovascular fitness)\b/i },
          { target: 'arts', rx: /\b(museum|gallery|exhibition|sculpture|painting|architecture|concert|symphony|cinema|film|theater|theatre|literature|novel|poetry|aesthetic|artistic|craftsmanship|performing arts|orchestra)\b/i },
          { target: 'culture', rx: /\b(heritage|tradition|traditional|custom|ritual|festival|folklore|cultural identity|indigenous|multicultural|subculture|etiquette|monument|historic site|unesco|ancestral|gastronomy)\b/i },
          { target: 'language-communication', rx: /\b(language|linguistic|bilingual|multilingual|dialect|accent|translation|interpreter|literacy|rhetoric|persuasion|negotiation|public speaking|interpersonal|miscommunication|jargon|slang|mother tongue|vernacular|proficiency)\b/i }
        ];
        const validSet = new Set(data.topics.filter(t => t && t.id && !String(t.id).startsWith('speaking-unit-')).map(t => t.id));
        const spCounts = Object.create(null);
        const byPrimary = new Map();
        for (const c of data.cards) {
          if (!c || !Array.isArray(c.topics) || !c.topics.length) continue;
          const prim = c.topics.find(tid => tid && !String(tid).startsWith('speaking-unit-'));
          if (!prim) continue;
          spCounts[prim] = (spCounts[prim] || 0) + 1;
          if (!byPrimary.has(prim)) byPrimary.set(prim, []);
          byPrimary.get(prim).push(c);
        }
        const oversized = [...byPrimary.keys()]
          .filter(tid => (spCounts[tid] || 0) > SPILL_CAP)
          .sort((a, b) => (spCounts[b] || 0) - (spCounts[a] || 0) || a.localeCompare(b));
        for (const donorId of oversized) {
          const pool = (byPrimary.get(donorId) || []).slice().sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));
          for (const c of pool) {
            if ((spCounts[donorId] || 0) <= SPILL_FLOOR) break;
            const term = String(c.term || '');
            if (!term) continue;
            let dest = null;
            for (const rule of SPILL_RULES) {
              if (rule.target === donorId) continue;
              if (!validSet.has(rule.target)) continue;
              if ((spCounts[rule.target] || 0) >= SPILL_CAP) continue;
              if (rule.rx.test(term)) { dest = rule.target; break; }
            }
            if (!dest) continue;
            const speakingUnits = Array.isArray(c.topics) ? c.topics.filter(t => String(t || '').startsWith('speaking-unit-')) : [];
            c.topics = speakingUnits.length ? [dest, ...speakingUnits] : [dest];
            if (c.sourceTopics && typeof c.sourceTopics === 'object') {
              for (const k of Object.keys(c.sourceTopics)) {
                if (k === 'pdf-8' && speakingUnits.length) continue;
                c.sourceTopics[k] = [dest];
              }
            }
            spCounts[donorId]--;
            spCounts[dest] = (spCounts[dest] || 0) + 1;
          }
        }
      }

    return data;
  }

  function dedupeMergedCards(d) {
    if (!d || !Array.isArray(d.cards)) return d;
    const byId = new Map();
    for (const c of d.cards) {
      if (!c || !c.id) continue;
      const prev = byId.get(c.id);
      if (!prev || (c.reviewedHiddenRestore && !prev.reviewedHiddenRestore)) { byId.set(c.id, c); continue; }
      if (prev.reviewedHiddenRestore && !c.reviewedHiddenRestore) continue;
      const pScore = (prev.curatedRewrite ? 4 : 0) + (prev.variants?.length || 0) + (prev.usagePattern ? 1 : 0);
      const cScore = (c.curatedRewrite ? 4 : 0) + (c.variants?.length || 0) + (c.usagePattern ? 1 : 0);
      if (cScore > pScore) byId.set(c.id, c);
    }
    const cards = [...byId.values()];
    const normT = s => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9'\-\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const stemT = s => normT(s).split(/\s+/).filter(Boolean).map(w => w.replace(/(?:ies)$/, 'y').replace(/(?:es|s)$/, '')).join(' ');
    const seenTerms = new Map();
    for (const c of cards) {
      if (c.studyKind === 'grammar') continue;
      if (window.FullPlan?.isDictionaryOnlyCard?.(c)) continue;
      const k = stemT(c.term);
      if (!k) continue;
      const prev = seenTerms.get(k);
      if (!prev) { seenTerms.set(k, c); continue; }
      const pScore = (prev.curatedRewrite ? 2 : 0) + (prev.variants?.[0]?.example ? 2 : 0) + (prev.usagePattern ? 1 : 0);
      const cScore = (c.curatedRewrite ? 2 : 0) + (c.variants?.[0]?.example ? 2 : 0) + (c.usagePattern ? 1 : 0);
      if (cScore > pScore) { prev.dupHidden = true; seenTerms.set(k, c); }
      else { c.dupHidden = true; }
    }
    d.cards = cards;
    return d;
  }

  function applyAllExpansionPacks(d) {
    const names = [
      'KFVnExpressPhrases300','KFGuardianPhrases400','KFVnExpressPhrases400','KFVnExpressPhrases500',
      'KFVnExpressPhrases700','KFVnExpressPhrases1000','KFVnExpressPhrasesW6','KFVnExpressPhrasesW7',
      'KFVnExpressPhrasesW8','KFVnExpressPhrasesW9','KFVnExpressPhrasesW10','KFVnExpressPhrasesW11',
      'KFVnExpressPhrasesW12','KFVnExpressPhrasesW13','KFVnExpressPhrasesW14','KFVnExpressPhrasesW15',
      'KFVnExpressPhrasesW16','KFVnExpressPhrasesW17','KFVnExpressPhrasesW18','KFVnExpressPhrasesW19',
      'KFVnExpressPhrasesW20'
    ];
    for (const nm of names) {
      const p = window[nm];
      if (p && typeof p.apply === 'function') d = p.apply(d);
    }
    d = consolidateVnExpressWaves(d);
    if (window.KFShortenedCuratedPack && typeof window.KFShortenedCuratedPack.apply === 'function') d = window.KFShortenedCuratedPack.apply(d);
    return dedupeMergedCards(d);
  }

  const IDB_NAME = 'kf_merged_data_cache_v1', IDB_STORE = 'kv', IDB_KEY = 'data_v20261210_reviewed_hidden'; let _memMergedCache = null, _memMergedCachePromise = null; function openCacheDB() { return new Promise((resolve, reject) => { try { if (typeof indexedDB === 'undefined') return reject(new Error('No indexedDB')); const req = indexedDB.open(IDB_NAME, 1); req.onupgradeneeded = () => { try { const db = req.result; if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE); } catch {} }; req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); } catch (e) { reject(e); } }); } async function readMergedCache() { if (_memMergedCache && Array.isArray(_memMergedCache.cards) && _memMergedCache.cards.length >= 60005) return _memMergedCache; if (_memMergedCachePromise) return _memMergedCachePromise; _memMergedCachePromise = (async () => { try { const db = await openCacheDB(); const res = await new Promise((resolve) => { try { const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(IDB_KEY); req.onsuccess = () => resolve(req.result || null); req.onerror = () => resolve(null); } catch { resolve(null); } }); if (res && Array.isArray(res.cards) && res.cards.length >= 60005) _memMergedCache = res; return res; } catch { return null; } finally { _memMergedCachePromise = null; } })(); return _memMergedCachePromise; } async function writeMergedCache(data) { if (data && Array.isArray(data.cards) && data.cards.length >= 60005) _memMergedCache = data; try { const db = await openCacheDB(); await new Promise((resolve) => { try { const req = db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(data, IDB_KEY); req.onsuccess = () => resolve(true); req.onerror = () => resolve(false); } catch { resolve(false); } }); } catch {} } function getSingleTopicId() { try { const p = location.pathname || ''; if (p !== '/flashcard' && p !== '/flashcard.html') return null; const sp = new URLSearchParams(location.search || ''); const topic = (sp.get('topic') || '').trim(); if (!topic || topic === 'all') return null; if (['source', 'category', 'plan', 'day', 'recommended', 'ids', 'reviewSession'].some(key => sp.get(key)) || sp.get('lesson') === 'today') return null; return topic; } catch { return null; } } function buildTopicSlice(data, topicId) { return Object.assign({}, data, { cards: (data && Array.isArray(data.cards) ? data.cards : []).filter(c => c && (Array.isArray(c.topics) ? c.topics.includes(topicId) : (c.topicId || c.topic) === topicId)) }); } async function readTopicCache(topicId) { try { const db = await openCacheDB(); const res = await new Promise((resolve) => { try { const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get('topic_v9_' + topicId); req.onsuccess = () => resolve(req.result || null); req.onerror = () => resolve(null); } catch { resolve(null); } }); if (Array.isArray(res?.cards) && res.cards.length) return res; return null; } catch { return null; } } async function writeTopicCache(topicId, slice) { if (!Array.isArray(slice?.cards) || !slice.cards.length) return false; try { const db = await openCacheDB(); return await new Promise((resolve) => { try { const req = db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(slice, 'topic_v9_' + topicId); req.onsuccess = () => resolve(true); req.onerror = () => resolve(false); } catch { resolve(false); } }); } catch { return false; } } function hookFetchForAntonyms() {
    if (window.fetch && window.fetch.__kfFinalConsolidateV2) return;
    window.__KF_ANTONYM_FETCH_HOOKED__ = true;
    const prevFetch = window.fetch;
    const wrapped = async function (input, init) {
      let u = null; try { u = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href); } catch {} const topicId = getSingleTopicId(); if (u && u.origin === location.origin && u.pathname === '/data.json') { if (topicId) { try { const tc = await readTopicCache(topicId); if (tc && Array.isArray(tc.cards)) { window.__KF_BASE_MERGE_DONE__ = true; return { ok: true, status: 200, headers: new Headers({ 'Content-Type': 'application/json' }), json: async () => tc, text: async () => tc, clone() { return this; } }; } } catch {} } try { const cached = await readMergedCache(); if (cached && Array.isArray(cached.cards) && cached.cards.length >= 60005) { window.__KF_BASE_MERGE_DONE__ = true; const out = topicId ? buildTopicSlice(cached, topicId) : cached; if (topicId) Promise.resolve(writeTopicCache(topicId, out)).catch(() => {}); return { ok: true, status: 200, headers: new Headers({ 'Content-Type': 'application/json' }), json: async () => out, text: async () => out, clone() { return this; } }; } } catch {} if (window.__KF_BASE_MERGE_READY__ && typeof window.__KF_BASE_MERGE_READY__.then === 'function') { try { await window.__KF_BASE_MERGE_READY__; } catch {} } } const response = await prevFetch.apply(this, arguments);
      try {
        const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
        if (url.origin === location.origin && url.pathname === '/data.json' && response.ok) {
          const prevJson = response.json.bind(response);
          Object.defineProperty(response, 'json', {
            configurable: true,
            value: async () => { if (window.__KF_BASE_MERGE_READY__ && typeof window.__KF_BASE_MERGE_READY__.then === 'function') { try { await window.__KF_BASE_MERGE_READY__; } catch {} } const merged = applyAllExpansionPacks(applyAntonymsToData(await prevJson())); window.__KF_BASE_MERGE_DONE__ = true; try { if (merged && Array.isArray(merged.cards) && merged.cards.length >= 60005) Promise.resolve(writeMergedCache(merged)).catch(() => {}); } catch {} const tid = getSingleTopicId(); if (tid) { const slice = buildTopicSlice(merged, tid); try { Promise.resolve(writeTopicCache(tid, slice)).catch(() => {}); } catch {} return slice; } return merged; }
          });
        }
      } catch {}
      return response;
    };
    wrapped.__kfFinalConsolidateV2 = true;
    window.fetch = wrapped;
  }

  function hookRelationsShow() {
    if (window.KRelations && typeof window.KRelations.show === 'function' && !window.KRelations.__kfAntonymHooked) {
      const origShow = window.KRelations.show.bind(window.KRelations);
      window.KRelations.show = function (card, type) {
        enrichCardAntonyms(card);
        return origShow(card, type);
      };
      window.KRelations.__kfAntonymHooked = true;
    }
  }


  /* KF_LOAD_TASK1_200 */
  async function loadTask1Expansion200() {
    if (window.KFTask1Expansion200) return;
    try {
      const r = await fetch('/task1-expansion-200.js', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=task1-expansion-200.js')();
    } catch (err) {
      console.warn('[KhangFlash] Không nạp được task1-expansion-200.js:', err);
    }
  }



  /* KF_LOAD_VNEXPRESS_300 */
  async function loadVnExpressPhrases300() {
    if (window.KFVnExpressPhrases300) return;
    if (window.__KF_VNEXPRESS_READY__) { await window.__KF_VNEXPRESS_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-300.js?v=20261120-v300-r3', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-300.js')();
    } catch (err) {
      console.warn('[KhangFlash] Không nạp được vnexpress-phrases-300.js:', err);
    }
  }


  /* KF_LOAD_GUARDIAN_400 */
  async function loadGuardianPhrases400() {
    if (window.KFGuardianPhrases400 && window.KFGuardianPhrases400.version === '2026.11.20-g400-band9-r2') return;
    if (window.__KF_GUARDIAN_READY__) { await window.__KF_GUARDIAN_READY__; return; }
    try {
      const r = await fetch('/guardian-phrases-400.js?v=20261120-g2', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=guardian-phrases-400.js')();
    } catch (err) {
      console.warn('[KhangFlash] Không nạp được guardian-phrases-400.js:', err);
    }
  }


  /* KF_LOAD_VNEXPRESS_400 */
  async function loadVnExpressPhrases400() {
    if (window.KFVnExpressPhrases400 && window.KFVnExpressPhrases400.version === '2026.11.20-v400-band9-r2') return;
    if (window.__KF_VNEXPRESS400_READY__) { await window.__KF_VNEXPRESS400_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-400.js?v=20261120-v400-r2', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-400.js')();
    } catch (err) {
      console.warn('[KhangFlash] Không nạp được vnexpress-phrases-400.js:', err);
    }
  }


  /* KF_LOAD_VNEXPRESS_500 */
  async function loadVnExpressPhrases500() {
    if (window.KFVnExpressPhrases500 && window.KFVnExpressPhrases500.version === '2026.11.20-v500-band9-r2') return;
    if (window.__KF_VNEXPRESS500_READY__) { await window.__KF_VNEXPRESS500_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-500.js?v=20261120-v500-r2', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-500.js')();
    } catch (err) {
      console.warn('[KhangFlash] Không nạp được vnexpress-phrases-500.js:', err);
    }
  }


  /* KF_LOAD_VNEXPRESS_700 */
  async function loadVnExpressPhrases700() {
    if (window.KFVnExpressPhrases700 && window.KFVnExpressPhrases700.version === '2026.11.20-v700-band9-r3') return;
    if (window.__KF_VNEXPRESS700_READY__) { await window.__KF_VNEXPRESS700_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-700.js?v=20261120-v700-r3', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-700.js')();
    } catch (err) {
      console.warn('[KhangFlash] Không nạp được vnexpress-phrases-700.js:', err);
    }
  }


  /* KF_LOAD_VNEXPRESS_1000 */
  async function loadVnExpressPhrases1000() {
    if (window.KFVnExpressPhrases1000 && window.KFVnExpressPhrases1000.version === '2026.11.20-v1000-band9-r2') return;
    if (window.__KF_VNEXPRESS1000_READY__) { await window.__KF_VNEXPRESS1000_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-1000.js?v=20261120-v1000-r2', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-1000.js')();
    } catch (err) {
      console.warn('[KhangFlash] Không nạp được vnexpress-phrases-1000.js:', err);
    }
  }

  /* Preserve saved day assignments. Rebalancing is an explicit user action.
   * Deleting a plan without interleavedV2 here rebuilt it from only unseen cards
   * on each navigation, removing completed cards from the day's denominator.
   * Keep both localStorage and IndexedDB plans intact, including legacy plans.
   */

  let loaded = false;

  /* KF_LOAD_VNEXPRESS_W6_W9 */
  async function loadVnExpressPhrasesW6() {
    if (window.KFVnExpressPhrasesW6 && window.KFVnExpressPhrasesW6.version === '2026.11.20-w6-band9-r1') return;
    if (window.__KF_VNEXPRESSW6_READY__) { await window.__KF_VNEXPRESSW6_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w6.js?v=20261120-w6-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w6.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w6.js:', err); }
  }
  async function loadVnExpressPhrasesW7() {
    if (window.KFVnExpressPhrasesW7 && window.KFVnExpressPhrasesW7.version === '2026.11.20-w7-band9-r1') return;
    if (window.__KF_VNEXPRESSW7_READY__) { await window.__KF_VNEXPRESSW7_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w7.js?v=20261120-w7-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w7.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w7.js:', err); }
  }
  async function loadVnExpressPhrasesW8() {
    if (window.KFVnExpressPhrasesW8 && window.KFVnExpressPhrasesW8.version === '2026.11.20-w8-band9-r1') return;
    if (window.__KF_VNEXPRESSW8_READY__) { await window.__KF_VNEXPRESSW8_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w8.js?v=20261120-w8-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w8.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w8.js:', err); }
  }
  async function loadVnExpressPhrasesW9() {
    if (window.KFVnExpressPhrasesW9 && window.KFVnExpressPhrasesW9.version === '2026.11.21-w9-band9-r1') return;
    if (window.__KF_VNEXPRESSW9_READY__) { await window.__KF_VNEXPRESSW9_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w9.js?v=20261121-w9-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w9.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w9.js:', err); }
  }

  async function loadVnExpressPhrasesW10() {
    if (window.KFVnExpressPhrasesW10 && window.KFVnExpressPhrasesW10.version === '2026.11.21-w10-band9-r1') return;
    if (window.__KF_VNEXPRESSW10_READY__) { await window.__KF_VNEXPRESSW10_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w10.js?v=20261121-w10-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w10.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w10.js:', err); }
  }

  async function loadVnExpressPhrasesW11() {
    if (window.KFVnExpressPhrasesW11 && window.KFVnExpressPhrasesW11.version === '2026.11.21-w11-band9-r1') return;
    if (window.__KF_VNEXPRESSW11_READY__) { await window.__KF_VNEXPRESSW11_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w11.js?v=20261121-w11-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w11.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w11.js:', err); }
  }

  async function loadVnExpressPhrasesW12() {
    if (window.KFVnExpressPhrasesW12 && window.KFVnExpressPhrasesW12.version === '2026.11.21-w12-band9-r1') return;
    if (window.__KF_VNEXPRESSW12_READY__) { await window.__KF_VNEXPRESSW12_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w12.js?v=20261121-w12-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w12.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w12.js:', err); }
  }

  async function loadVnExpressPhrasesW13() {
    if (window.KFVnExpressPhrasesW13 && window.KFVnExpressPhrasesW13.version === '2026.11.21-w13-band9-r1') return;
    if (window.__KF_VNEXPRESSW13_READY__) { await window.__KF_VNEXPRESSW13_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w13.js?v=20261121-w13-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w13.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w13.js:', err); }
  }

  async function loadVnExpressPhrasesW14() {
    if (window.KFVnExpressPhrasesW14 && window.KFVnExpressPhrasesW14.version === '2026.11.21-w14-band9-r1') return;
    if (window.__KF_VNEXPRESSW14_READY__) { await window.__KF_VNEXPRESSW14_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w14.js?v=20261121-w14-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w14.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w14.js:', err); }
  }

  async function loadVnExpressPhrasesW15() {
    if (window.KFVnExpressPhrasesW15 && window.KFVnExpressPhrasesW15.version === '2026.11.21-w15-band9-r1') return;
    if (window.__KF_VNEXPRESSW15_READY__) { await window.__KF_VNEXPRESSW15_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w15.js?v=20261121-w15-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w15.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w15.js:', err); }
  }

  async function loadVnExpressPhrasesW16() {
    if (window.KFVnExpressPhrasesW16 && window.KFVnExpressPhrasesW16.version === '2026.11.21-w16-band9-r1') return;
    if (window.__KF_VNEXPRESSW16_READY__) { await window.__KF_VNEXPRESSW16_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w16.js?v=20261121-w16-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w16.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w16.js:', err); }
  }

  async function loadVnExpressPhrasesW17() {
    if (window.KFVnExpressPhrasesW17 && window.KFVnExpressPhrasesW17.version === '2026.11.21-w17-band9-r1') return;
    if (window.__KF_VNEXPRESSW17_READY__) { await window.__KF_VNEXPRESSW17_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w17.js?v=20261121-w17-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w17.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w17.js:', err); }
  }

  async function loadVnExpressPhrasesW18() {
    if (window.KFVnExpressPhrasesW18 && window.KFVnExpressPhrasesW18.version === '2026.11.21-w18-band9-r1') return;
    if (window.__KF_VNEXPRESSW18_READY__) { await window.__KF_VNEXPRESSW18_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w18.js?v=20261121-w18-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w18.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w18.js:', err); }
  }

  async function loadVnExpressPhrasesW19() {
    if (window.KFVnExpressPhrasesW19 && window.KFVnExpressPhrasesW19.version === '2026.11.21-w19-band9-r1') return;
    if (window.__KF_VNEXPRESSW19_READY__) { await window.__KF_VNEXPRESSW19_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w19.js?v=20261121-w19-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w19.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w19.js:', err); }
  }

  async function loadVnExpressPhrasesW20() {
    if (window.KFVnExpressPhrasesW20 && window.KFVnExpressPhrasesW20.version === '2026.11.21-w20-band9-r1') return;
    if (window.__KF_VNEXPRESSW20_READY__) { await window.__KF_VNEXPRESSW20_READY__; return; }
    try {
      const r = await fetch('/vnexpress-phrases-w20.js?v=20261121-w20-r1', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=vnexpress-phrases-w20.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được vnexpress-phrases-w20.js:', err); }
  }

  async function loadShortenedCuratedPack() {
    if (window.KFShortenedCuratedPack && window.KFShortenedCuratedPack.version === '2026.12.06-fast-v10') return;
    try {
      const r = await fetch('/shortened-curated-pack.js?v=20261210-reviewed-hidden', { cache: 'force-cache', credentials: 'same-origin' });
      if (!r.ok) return;
      const code = await r.text();
      if (code.trim()) new Function('"use strict";\n' + code + '\n//# sourceURL=shortened-curated-pack.js')();
    } catch (err) { console.warn('[KhangFlash] Không nạp được shortened-curated-pack.js:', err); }
  }

  async function loadAll() {
   if (window.__KF_STATIC_TOPIC_ID__) { loaded = true; if (typeof window.__KF_RESOLVE_BASE_MERGE__ === 'function') window.__KF_RESOLVE_BASE_MERGE__(); return; }
    if (loaded) return;
    loaded = true; if (isVocabPage && !loadsDailyPlan) { try { const topicId = getSingleTopicId(); if (topicId) { const tc = await readTopicCache(topicId); if (tc && Array.isArray(tc.cards)) { window.__KF_BASE_MERGE_DONE__ = true; if (typeof window.__KF_RESOLVE_BASE_MERGE__ === 'function') window.__KF_RESOLVE_BASE_MERGE__(); return; } } const cached = await readMergedCache(); if (cached && Array.isArray(cached.cards) && cached.cards.length >= 60005) { if (topicId) Promise.resolve(writeTopicCache(topicId, buildTopicSlice(cached, topicId))).catch(() => {}); window.__KF_BASE_MERGE_DONE__ = true; if (typeof window.__KF_RESOLVE_BASE_MERGE__ === 'function') window.__KF_RESOLVE_BASE_MERGE__(); return; } } catch {} }
    hookRelationsShow(); 
    loadTask1Expansion200();
    try {
      let code = '';
      if (window.__KF_LIVE_PREFETCH__) {
        code = await window.__KF_LIVE_PREFETCH__;
      }
      if (!code) {
        const r = await fetch('/live-override-custom.js?v=20261201-ielts-29k5', { cache: 'force-cache', credentials: 'same-origin' });
        if (!r.ok) {
          console.warn('[KhangFlash] Không tải được /live-override-custom.js (HTTP ' + r.status + ')');
          return;
        }
        code = await r.text();
      }
      if (!code.trim()) return; code = code.replace(/count>50000/g, 'count>500000').replace(/\|\|count!==p\.curriculum\.initialCards/g, '');
          const prevKVoice = window.KVoice, prevKVoiceUI = window.KVoiceUI;
      new Function('"use strict";\n' + code + '\n//# sourceURL=live-override-custom.js')(); if (prevKVoice) window.KVoice = prevKVoice; if (prevKVoiceUI) window.KVoiceUI = prevKVoiceUI; { const d = document.getElementById('voice-dialog'); if (d && /Piper/i.test(d.textContent || '')) d.remove(); }
      if (window.KFExpandedBaseReady && typeof window.KFExpandedBaseReady.then === 'function') {
        await window.KFExpandedBaseReady;
      }
      if (prevKVoice) window.KVoice = prevKVoice; if (prevKVoiceUI) window.KVoiceUI = prevKVoiceUI; { const d = document.getElementById('voice-dialog'); if (d && /Piper/i.test(d.textContent || '')) d.remove(); }
      if (prevKVoice && typeof prevKVoice.settings === 'function' && !window.__KF_VOICE_CAPTURE__) { window.__KF_VOICE_CAPTURE__ = true; document.addEventListener('click', ev => { const b = ev.target && ev.target.closest && ev.target.closest('button,a,[role="button"]'); const btn = (ev.target && ev.target.closest && ev.target.closest('#voice-settings-button,[data-td-action="voice"],[data-td-action="voice-settings"],[data-action="voice-settings"],[data-bb="voices"]')) || (b && !b.closest('#voice-dialog') && ((b.textContent||'').includes('Chọn giọng') || b.matches('#voice-settings-button,[data-td-action="voice"],[data-td-action="voice-settings"],[data-action="voice-settings"],[data-bb="voices"]')) ? b : null); if (!btn) return; ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); window.KVoice = prevKVoice; if (prevKVoiceUI) window.KVoiceUI = prevKVoiceUI; const d = document.getElementById('voice-dialog'); if (d) d.remove(); prevKVoice.settings(); }, true); } hookFetchForAntonyms();
      await Promise.all([loadVnExpressPhrases300(), loadGuardianPhrases400(), loadVnExpressPhrases400(), loadVnExpressPhrases500(), loadVnExpressPhrases700(), loadVnExpressPhrases1000(), loadVnExpressPhrasesW6(), loadVnExpressPhrasesW7(), loadVnExpressPhrasesW8(), loadVnExpressPhrasesW9(), loadVnExpressPhrasesW10(), loadVnExpressPhrasesW11(), loadVnExpressPhrasesW12(), loadVnExpressPhrasesW13(), loadVnExpressPhrasesW14(), loadVnExpressPhrasesW15(), loadVnExpressPhrasesW16(), loadVnExpressPhrasesW17(), loadVnExpressPhrasesW18(), loadVnExpressPhrasesW19(), loadVnExpressPhrasesW20(), loadShortenedCuratedPack()]);
      hookFetchForAntonyms();
      setTimeout(hookFetchForAntonyms, 0);
      setTimeout(hookFetchForAntonyms, 200);
      hookRelationsShow();
      window.KFIdiomAntonyms = { pairs: IDIOM_ANTONYM_PAIRS, enrichCard: enrichCardAntonyms, apply: applyAntonymsToData };
    } catch (err) {
      console.warn('[KhangFlash] Lỗi khi chạy /live-override-custom.js:', err);
    } finally {
      if (typeof window.__KF_RESOLVE_BASE_MERGE__ === 'function') window.__KF_RESOLVE_BASE_MERGE__();
    }
  }

  if (/^\/writing\/?$/.test(location.pathname)) loadTask1Expansion200();
  window.TidianLiveOverrides = { refresh: loadAll };
//   const isVocabPage = /^\/(flashcard|flashcards|library|games|due|dashboard)(?:\.html)?\/?$/.test(location.pathname);
  if (loadsDailyPlan) {
    window.__KF_DAILY_PLAN_READY__ = loadAll().then(() => {
      if (!window.KFLocalPlan) throw Error('Chưa tải được lịch học trên thiết bị.');
    });
    window.__KF_DAILY_PLAN_READY__.catch(() => {});
  } else if (isVocabPage) {
    window.__KF_VOCAB_READY__ = loadAll();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => loadAll(), { timeout: 1500 }) : setTimeout(loadAll, 500)), { once: true });
  } else {
    (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => loadAll(), { timeout: 1500 }) : setTimeout(loadAll, 500));
  }
})();

/* KF_SENTENCE_RESCUE_PRO_UI_V1_START */
(() => {
  'use strict';
  if (typeof document === 'undefined' || /^\/admin-live(?:\.html)?\/?$/.test(location.pathname)) return;
  const PRO_STYLE_ID = 'kf-sr-pro-theme-v1';

  const cssText = `
/* 1. Mode Picker Card ("Cứu từ · Nhớ câu") */
#kf-sr-mode-card {
  position: relative;
  overflow: hidden;
  border: 1.5px solid rgba(167, 139, 250, 0.42) !important;
  background: linear-gradient(155deg, #2d1b69 0%, #3b1d7a 48%, #251357 100%) !important;
  box-shadow: 0 14px 32px -12px rgba(15, 10, 42, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease !important;
}
#kf-sr-mode-card:hover {
  transform: translateY(-4px);
  border-color: rgba(110, 231, 183, 0.72) !important;
  box-shadow: 0 20px 38px -12px rgba(16, 185, 129, 0.32), 0 0 0 1px rgba(110, 231, 183, 0.3) !important;
}
#kf-sr-mode-card .sr-mode-visual {
  position: relative !important;
  overflow: hidden !important;
  border-radius: 16px !important;
  background:
    radial-gradient(circle at 18% 20%, rgba(52, 211, 153, 0.48) 0%, transparent 52%),
    radial-gradient(circle at 86% 82%, rgba(96, 165, 250, 0.5) 0%, transparent 55%),
    radial-gradient(rgba(255, 255, 255, 0.16) 1px, transparent 1px),
    linear-gradient(135deg, #0f172a 0%, #132a46 52%, #0f3a3e 100%) !important;
  background-size: 100% 100%, 100% 100%, 14px 14px, 100% 100% !important;
  border: 1px solid rgba(255, 255, 255, 0.18) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 10px 24px -10px rgba(0, 0, 0, 0.55) !important;
}
#kf-sr-mode-card .sr-mode-visual::before {
  content: '';
  position: absolute;
  inset: -40% auto auto -25%;
  width: 140px;
  height: 140px;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(110, 231, 183, 0.35), transparent 70%);
  pointer-events: none;
}
#kf-sr-mode-card .sr-mini-sentence {
  position: relative;
  z-index: 2;
  background: rgba(255, 255, 255, 0.95) !important;
  color: #0f172a !important;
  border: 1px solid rgba(255, 255, 255, 0.9) !important;
  border-radius: 14px !important;
  box-shadow: 0 14px 28px -10px rgba(2, 6, 23, 0.55), 0 0 0 1px rgba(16, 185, 129, 0.22) !important;
  transform: rotate(-2.5deg) !important;
  transition: transform 0.22s ease !important;
}
#kf-sr-mode-card:hover .sr-mini-sentence {
  transform: rotate(-0.8deg) scale(1.02) !important;
}
#kf-sr-mode-card .sr-mini-sentence em {
  font-style: normal !important;
  background: linear-gradient(90deg, #d1fae5 0%, #bae6fd 100%) !important;
  color: #065f46 !important;
  border-bottom: 2px solid #10b981 !important;
  border-radius: 6px !important;
  padding: 1px 6px !important;
  font-weight: 700 !important;
}
#kf-sr-mode-card .sr-mode-visual > i {
  position: relative;
  z-index: 2;
  font-style: normal !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 3px 9px !important;
  border-radius: 999px !important;
  background: rgba(15, 23, 42, 0.62) !important;
  color: #a7f3d0 !important;
  border: 1px solid rgba(110, 231, 183, 0.45) !important;
  backdrop-filter: blur(6px);
}
#kf-sr-mode-card .cb-mode-enter {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.35);
}

/* 2. Gameplay Shell & Layered Atmospheric Themes (#kf-sr-root) */
#kf-sr-root[data-sr-theme="mint"] {
  --sr-ring: rgba(16, 185, 129, 0.24);
  --sr-stage-bg:
    radial-gradient(circle at 14% 18%, rgba(52, 211, 153, 0.26) 0%, transparent 46%),
    radial-gradient(circle at 88% 22%, rgba(56, 189, 248, 0.22) 0%, transparent 48%),
    radial-gradient(circle at 50% 100%, rgba(16, 185, 129, 0.16) 0%, transparent 55%),
    radial-gradient(rgba(15, 118, 110, 0.13) 1px, transparent 1px),
    linear-gradient(180deg, #ecfdf5 0%, #dff6ee 52%, #d4efe7 100%);
  --sr-btn-grad: linear-gradient(135deg, #10b981 0%, #0d9488 100%);
  --sr-card-top: linear-gradient(90deg, #10b981 0%, #38bdf8 100%);
}
#kf-sr-root[data-sr-theme="sky"] {
  --sr-ring: rgba(37, 99, 235, 0.22);
  --sr-stage-bg:
    radial-gradient(circle at 15% 18%, rgba(56, 189, 248, 0.28) 0%, transparent 46%),
    radial-gradient(circle at 85% 25%, rgba(129, 140, 248, 0.24) 0%, transparent 48%),
    radial-gradient(circle at 50% 100%, rgba(59, 130, 246, 0.16) 0%, transparent 55%),
    radial-gradient(rgba(30, 64, 175, 0.12) 1px, transparent 1px),
    linear-gradient(180deg, #eff6ff 0%, #e0efff 52%, #d6e7fc 100%);
  --sr-btn-grad: linear-gradient(135deg, #2563eb 0%, #0284c7 100%);
  --sr-card-top: linear-gradient(90deg, #3b82f6 0%, #818cf8 100%);
}
#kf-sr-root[data-sr-theme="lavender"] {
  --sr-ring: rgba(124, 58, 237, 0.22);
  --sr-stage-bg:
    radial-gradient(circle at 16% 18%, rgba(167, 139, 250, 0.28) 0%, transparent 46%),
    radial-gradient(circle at 86% 24%, rgba(244, 114, 182, 0.2) 0%, transparent 48%),
    radial-gradient(circle at 50% 100%, rgba(139, 92, 246, 0.16) 0%, transparent 55%),
    radial-gradient(rgba(91, 33, 182, 0.12) 1px, transparent 1px),
    linear-gradient(180deg, #f5f3ff 0%, #ebe5ff 52%, #e2dafc 100%);
  --sr-btn-grad: linear-gradient(135deg, #7c3aed 0%, #6366f1 100%);
  --sr-card-top: linear-gradient(90deg, #8b5cf6 0%, #ec4899 100%);
}
#kf-sr-root[data-sr-theme="peach"] {
  --sr-ring: rgba(234, 88, 12, 0.22);
  --sr-stage-bg:
    radial-gradient(circle at 16% 18%, rgba(251, 146, 60, 0.26) 0%, transparent 46%),
    radial-gradient(circle at 86% 24%, rgba(244, 63, 94, 0.18) 0%, transparent 48%),
    radial-gradient(circle at 50% 100%, rgba(249, 115, 22, 0.14) 0%, transparent 55%),
    radial-gradient(rgba(154, 52, 18, 0.11) 1px, transparent 1px),
    linear-gradient(180deg, #fff7ed 0%, #ffedd5 52%, #fde4d2 100%);
  --sr-btn-grad: linear-gradient(135deg, #ea580c 0%, #e11d48 100%);
  --sr-card-top: linear-gradient(90deg, #f97316 0%, #f43f5e 100%);
}

#kf-sr-root .kf-sr-shell {
  border-radius: 22px !important;
  border: 1.5px solid var(--sr-border-soft) !important;
  box-shadow: 0 22px 48px -18px rgba(15, 23, 42, 0.32), 0 0 0 1px rgba(255, 255, 255, 0.5) inset !important;
}
#kf-sr-root .kf-sr-header {
  padding: 11px 16px !important;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, var(--sr-bg-frame) 100%) !important;
  border-bottom: 1px solid var(--sr-border-soft) !important;
}
#kf-sr-root .kf-sr-stage {
  background: var(--sr-stage-bg) !important;
  background-size: 100% 100%, 100% 100%, 100% 100%, 20px 20px, 100% 100% !important;
  min-height: 270px;
}
#kf-sr-root .kf-sr-subbar {
  padding: 6px 16px !important;
  background: rgba(255, 255, 255, 0.62) !important;
  backdrop-filter: blur(8px);
  border-bottom: 1px solid rgba(15, 23, 42, 0.06) !important;
}
#kf-sr-root .kf-sr-card {
  border-radius: 18px !important;
  border: 1.5px solid rgba(255, 255, 255, 0.9) !important;
  background: rgba(255, 255, 255, 0.94) !important;
  backdrop-filter: blur(10px);
  box-shadow: 0 18px 36px -14px rgba(15, 23, 42, 0.22), 0 0 0 1.5px var(--sr-border-soft) !important;
  padding: 14px 18px 16px !important;
  overflow: hidden;
}
#kf-sr-root .kf-sr-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3.5px;
  background: var(--sr-card-top);
}
#kf-sr-root .kf-sr-card.is-rescued {
  background: linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%) !important;
  box-shadow: 0 18px 36px -12px rgba(22, 163, 74, 0.3), 0 0 0 2px #22c55e !important;
}
#kf-sr-root .kf-sr-card.is-missed {
  background: linear-gradient(180deg, #fef2f2 0%, #fee2e2 100%) !important;
  box-shadow: 0 18px 36px -12px rgba(220, 38, 38, 0.28), 0 0 0 2px #ef4444 !important;
}
#kf-sr-root .kf-sr-sentence {
  font-size: clamp(1rem, 1.45vw, 1.15rem) !important;
  line-height: 1.6 !important;
  color: #0f172a !important;
  font-weight: 500 !important;
  padding-top: 4px;
}
#kf-sr-root .kf-sr-blank {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.9) 0%, var(--sr-accent-soft) 100%) !important;
  border: 1px solid var(--sr-border-soft) !important;
  border-bottom: 2.5px solid var(--sr-accent) !important;
  border-radius: 8px !important;
  padding: 1px 8px !important;
  box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.06);
}
#kf-sr-root .kf-sr-floor {
  height: 5px !important;
  background: repeating-linear-gradient(90deg, #ef4444 0px, #ef4444 14px, transparent 14px, transparent 24px) !important;
  box-shadow: 0 -4px 14px rgba(239, 68, 68, 0.35);
  opacity: 0.78 !important;
}
#kf-sr-root .kf-sr-dock {
  padding: 13px 16px !important;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.85) 0%, var(--sr-bg-dock) 100%) !important;
  border-top: 1px solid var(--sr-border-soft);
}
#kf-sr-root .kf-sr-input {
  padding: 10px 14px !important;
  border-radius: 13px !important;
  border: 1.5px solid var(--sr-border-strong) !important;
  font-size: 14.5px !important;
  box-shadow: inset 0 1px 3px rgba(15, 23, 42, 0.05);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
#kf-sr-root .kf-sr-input:focus {
  border-color: var(--sr-accent) !important;
  box-shadow: 0 0 0 4px var(--sr-ring) !important;
}
#kf-sr-root .kf-sr-btn-primary {
  background: var(--sr-btn-grad) !important;
  border-radius: 12px !important;
  padding: 8px 15px !important;
  box-shadow: 0 6px 14px -6px rgba(15, 23, 42, 0.45);
  transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
}
#kf-sr-root .kf-sr-btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.06);
  box-shadow: 0 10px 18px -8px rgba(15, 23, 42, 0.5);
}
#kf-sr-root .kf-sr-btn-soft {
  background: rgba(255, 255, 255, 0.88) !important;
  border: 1px solid var(--sr-border-soft) !important;
  border-radius: 12px !important;
  padding: 8px 12px !important;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
  transition: transform 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}
#kf-sr-root .kf-sr-btn-soft:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #ffffff !important;
  border-color: var(--sr-border-strong) !important;
}
#kf-sr-root #kf-sr-btn-speak {
  background: var(--sr-accent-soft) !important;
  color: var(--sr-accent) !important;
  border: 1px solid var(--sr-border-soft) !important;
  border-radius: 8px !important;
  padding: 3px 10px !important;
  transition: filter 0.15s ease;
}
#kf-sr-root #kf-sr-btn-speak:hover {
  filter: brightness(0.95);
}
#kf-sr-root .kf-sr-overlay {
  background: rgba(15, 23, 42, 0.42) !important;
  backdrop-filter: blur(6px) !important;
}
`;

  function applyProTheme() {
    let st = document.getElementById(PRO_STYLE_ID);
    if (!st) {
      st = document.createElement('style');
      st.id = PRO_STYLE_ID;
      st.textContent = cssText;
    }
    (document.head || document.documentElement).appendChild(st);
  }

  applyProTheme();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyProTheme, { once: true });
  }
  window.addEventListener('load', applyProTheme, { once: true });
})();
/* KF_SENTENCE_RESCUE_PRO_UI_V1_END */
