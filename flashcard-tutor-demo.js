(() => {
  const cardId = 'ff261111_ebf13c2c8cf6abad';
  const term = 'in the pipeline';
  const params = new URLSearchParams(location.search);
  if (params.get('tutor') !== 'demo' || params.get('card') !== cardId || params.get('ids') !== cardId) return;

  const stage = document.getElementById('stage');
  if (!stage) return;

  const replies = {
    usage: 'Dùng “be in the pipeline” khi một dự án, kế hoạch hoặc sản phẩm đang được chuẩn bị hay phát triển. Cụm này không cho biết chính xác khi nào việc đó sẽ hoàn thành.',
    source: 'Các dự án nâng cấp lưới điện đang được chuẩn bị. “Although” mở đầu mệnh đề nhượng bộ, cho biết việc xin phép quy hoạch có thể làm chậm tiến độ.',
    compare: '“In the pipeline” nhấn mạnh việc đang được chuẩn bị hoặc phát triển. “About to launch” nói rằng việc ra mắt sắp diễn ra. Một dự án có thể “in the pipeline” nhiều tháng.'
  };
  const exercises = [
    {
      prompt: 'A new bus route is being planned, but the opening date is unknown. Chọn câu đúng.',
      options: ['A new bus route is in the pipeline.', 'A new bus route is already in service.'],
      answer: 0,
      feedback: 'Tuyến xe đang được lên kế hoạch. “Already in service” nghĩa là tuyến đã hoạt động.'
    },
    {
      prompt: 'Complete the sentence. Three updates ___ in the pipeline.',
      options: ['is', 'are'],
      answer: 1,
      feedback: '“Three updates” là chủ ngữ số nhiều, nên dùng “are”.'
    },
    {
      prompt: '“There’s a new feature in the pipeline.” Câu này cho biết điều gì?',
      options: ['Tính năng đang được phát triển.', 'Tính năng sẽ ra mắt ngày mai.'],
      answer: 0,
      feedback: 'Cụm từ cho biết tính năng đang được phát triển. Câu không nêu ngày ra mắt.'
    }
  ];

  const wrapper = document.createElement('div');
  wrapper.id = 'kf-tutor-demo';
  wrapper.hidden = true;
  wrapper.innerHTML = `
    <button class="kf-tutor-launch" type="button" aria-controls="kf-tutor-panel" aria-expanded="false" hidden>Trợ giảng · Mẫu thử</button>
    <aside class="kf-tutor-panel" id="kf-tutor-panel" aria-labelledby="kf-tutor-title" hidden>
      <header class="kf-tutor-heading">
        <div><span>Mẫu tương tác</span><h2 id="kf-tutor-title">Trợ giảng</h2></div>
        <button type="button" class="kf-tutor-close" aria-label="Đóng trợ giảng">×</button>
      </header>
      <div class="kf-tutor-content">
        <p class="kf-tutor-term" lang="en">in the pipeline</p>
        <p class="kf-tutor-muted">Câu trả lời soạn sẵn cho thẻ này.</p>
        <div class="kf-tutor-questions" role="group" aria-label="Câu hỏi mẫu">
          <button type="button" data-reply="usage">Dùng khi nào?</button>
          <button type="button" data-reply="source">Giải thích câu gốc</button>
          <button type="button" data-reply="compare">Khác “about to launch” thế nào?</button>
        </div>
        <p class="kf-tutor-reply" role="status" hidden></p>
        <details class="kf-tutor-source">
          <summary>Câu ví dụ trên thẻ</summary>
          <p lang="en">Several grid upgrades are in the pipeline, although obtaining planning consent may delay their eventual completion.</p>
        </details>
        <section class="kf-tutor-practice" aria-label="Bài luyện">
          <button class="kf-tutor-primary" type="button" data-practice>Luyện 3 câu</button>
          <div class="kf-tutor-exercise" hidden>
            <fieldset><legend></legend><div class="kf-tutor-options"></div></fieldset>
            <p class="kf-tutor-feedback" role="status"></p>
            <button class="kf-tutor-primary" type="button" data-next hidden></button>
          </div>
          <p class="kf-tutor-result" role="status" hidden></p>
        </section>
      </div>
    </aside>`;
  document.body.append(wrapper);
  const panel = wrapper.querySelector('aside');
  const launcher = wrapper.querySelector('.kf-tutor-launch');
  const close = wrapper.querySelector('.kf-tutor-close');
  const reply = wrapper.querySelector('.kf-tutor-reply');
  const start = wrapper.querySelector('[data-practice]');
  const exercise = wrapper.querySelector('.kf-tutor-exercise');
  const legend = exercise.querySelector('legend');
  const options = exercise.querySelector('.kf-tutor-options');
  const feedback = exercise.querySelector('.kf-tutor-feedback');
  const next = wrapper.querySelector('[data-next]');
  const result = wrapper.querySelector('.kf-tutor-result');
  let index = 0;
  let score = 0;

  function toggle(open) {
    panel.hidden = !open;
    launcher.hidden = open;
    launcher.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('kf-tutor-demo-open', open);
  }

  function showExercise() {
    const item = exercises[index];
    legend.textContent = `Câu ${index + 1}/${exercises.length} · ${item.prompt}`;
    options.replaceChildren();
    feedback.textContent = '';
    next.hidden = true;
    item.options.forEach((label, choice) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        const correct = choice === item.answer;
        if (correct) score++;
        for (const option of options.children) option.disabled = true;
        feedback.textContent = (correct ? 'Đúng. ' : 'Chưa đúng. ') + item.feedback;
        next.textContent = index + 1 === exercises.length ? 'Xem kết quả' : 'Câu tiếp theo';
        next.hidden = false;
        next.focus();
      });
      options.append(button);
    });
    options.firstElementChild.focus();
  }

  launcher.addEventListener('click', () => { toggle(true); close.focus(); });
  close.addEventListener('click', () => { toggle(false); launcher.focus(); });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.stopPropagation();
      close.click();
    }
  });
  for (const button of wrapper.querySelectorAll('[data-reply]')) {
    button.addEventListener('click', () => {
      reply.hidden = false;
      reply.textContent = replies[button.dataset.reply];
    });
  }
  start.addEventListener('click', () => {
    index = 0;
    score = 0;
    result.hidden = true;
    start.hidden = true;
    exercise.hidden = false;
    showExercise();
  });
  next.addEventListener('click', () => {
    index++;
    if (index < exercises.length) {
      showExercise();
      return;
    }
    exercise.hidden = true;
    result.hidden = false;
    result.textContent = `Bạn trả lời đúng ${score}/${exercises.length} câu.`;
    start.hidden = false;
    start.textContent = 'Luyện lại';
    start.focus();
  });

  let firstAppearance = true;
  function syncCard() {
    const front = stage.querySelector('[data-td="front"] [data-td="term"]');
    const back = stage.querySelector('[data-td="back"] [data-td="meaning"]');
    const matches = [front, back].some(element => element?.textContent.trim().toLowerCase() === term);
    if (matches && wrapper.hidden) {
      wrapper.hidden = false;
      toggle(firstAppearance && matchMedia('(min-width: 1100px)').matches);
      firstAppearance = false;
    } else if (!matches && !wrapper.hidden) {
      toggle(false);
      wrapper.hidden = true;
    }
  }
  new MutationObserver(syncCard).observe(stage, { childList: true, characterData: true, subtree: true });
  syncCard();
})();
