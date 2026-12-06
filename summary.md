# KhangFlash — Lọc trùng lặp gần giống (Daily Task & Games, giữ nguyên Từ điển)

## 1. Kết quả đối soát trực tiếp trên bản live (`52310a5`)
- **Tổng từ vựng trong Từ điển (`/tu-dien`):** **60.586 thẻ** *(giữ nguyên 100%, không xóa thẻ nào)*
- **Từ vựng Daily Task trước khi lọc trùng:** **29.991 thẻ** *(~29.829 thẻ chưa học trên tài khoản của bạn)*
- **Số thẻ gần trùng đã ẩn khỏi Daily Task, Ôn đến hạn & Games:** **1.414 thẻ**
- **Từ vựng Daily Task & Games sau khi lọc:** **28.577 thẻ** *(giảm ~1.414 thẻ trùng lặp kéo dài bài học)*

| Nhóm luật lọc trùng | Số thẻ ẩn | Ví dụ giữ lại → ẩn |
| :--- | ---: | :--- |
| 1. Trùng chuẩn hóa / số ít–nhiều / mạo từ / sở hữu (`A_B`) | **87** | `learning outcome` → ẩn `learning outcomes`; `tip of the iceberg` → ẩn `the tip of the iceberg` |
| 2. Cụm gốc ≥ 3 từ + đuôi hẹp dư thừa (`C1`) | **796** | `walk away from` → ẩn `walk away from unsustainable overtime demands`; `impose stringent penalties` → ẩn `impose stringent penalties on polluters` |
| 3. Cụm gốc ≥ 3 từ bọc thêm từ bổ nghĩa dư (`C2`) | **248** | `access to education` → ẩn `equal access to education`; `cost of living` → ẩn `soaring cost of living` |
| 4. Trùng ≥ 75% từ nội dung cốt lõi, đã chặn trái nghĩa (`D`) | **283** | `global supply chain` → ẩn `disrupt global electronics supply chains`, `global semiconductor supply chain` |

## 2. Cách áp dụng lên GitHub / Vercel trong 1 lệnh (GitHub Codespaces)
1. Kéo thả file `khangflash-dedup-daily-task-1414.zip` vào thư mục gốc `/workspaces/khangflash` trên Codespaces.
2. Chạy lệnh sau trong Terminal Codespaces:
```bash
unzip -o khangflash-dedup-daily-task-1414.zip 'patch/*' && cp -r patch/* . && rm -rf patch khangflash-dedup-daily-task-1414.zip && git add full-plan.js app.js dashboard.html flashcard.html games.html grammar.html schedule.html && git commit -m "Filter 1,414 near-duplicate cards out of Daily Task, Due Review, and Games" && git push origin main
```
