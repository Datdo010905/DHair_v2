# DHair Backend

## Trợ lý kiểu tóc trên web (Gemini)

- Cần Node.js 18+ (fetch và AbortSignal.timeout).
- Thêm các biến trong `.env.ai.example` vào `.env` hiện có; điền `GEMINI_API_KEY` lấy từ Google AI Studio. Không đặt khóa trong frontend hoặc commit khóa.
- `GEMINI_MODEL` mặc định là `gemini-3.8-flash`; có thể đổi theo model tài khoản được truy cập.
- Khởi động lại backend bằng `npm run dev`, chạy web trong `DHair_Admin` bằng `npm start`, mở `/home` và gửi câu hỏi trong DHair AI.
- `POST /api/hair-advisor/chat` nhận `{ "messages": [{ "role": "user", "text": "Tóc mỏng nên cắt kiểu nào?" }] }` và trả `{ "success": true, "data": { "reply": "...", "services": [] } }`.
- Mỗi lượt, backend gửi danh mục dịch vụ đang cung cấp, tối đa 9 cặp hỏi đáp gần nhất và câu hỏi mới tới Gemini. Backend đối chiếu các mã được đề xuất với danh mục rồi trả tối đa 3 thẻ có tên, giá, thời lượng và ảnh từ DB. Bấm thẻ trên web để xem chi tiết và tiếp tục đặt lịch.
- Mỗi lần gọi Gemini tối đa 15 giây. Nếu lỗi mạng, timeout hoặc HTTP 500/502/503/504, chuyển một lần sang `GEMINI_FALLBACK_MODEL` (mặc định `gemini-flash-lite-latest`). Không tự gọi lại khi key sai hoặc hết quota. Giới hạn 10 yêu cầu/phút/IP trong một tiến trình. Nếu triển khai nhiều instance, cần giới hạn dùng chung ở gateway/Redis; chỉ cấu hình `trust proxy` theo proxy thực tế.
- Thiếu key trả 503; lỗi nhà cung cấp trả 502; quá hạn 504; hết hạn mức 429. Lỗi không làm mất nội dung đang soạn.
- Kiểm thử không gọi dịch vụ trả phí: `node --test test/hairAdvisor.test.js`.
- Tài liệu API: https://ai.google.dev/api/generate-content

Xem [README gốc](../README.md), [luồng nghiệp vụ](../docs/LUONG_CHUC_NANG.md), [API](../docs/API_ROUTES.md).

- `src/server.js`: mở cổng, job tự hủy.
- `src/app.js`: middleware, ảnh tĩnh, mount API.
- `src/routes`: URL, middleware; `controllers`: HTTP; `services`: Prisma/nghiệp vụ.
- Service mới nhận `db` để test bằng mock hoặc transaction.
- `prisma/schema.prisma`: bảng/quan hệ; trigger cài bằng SQL riêng.
- `test`: khả dụng/hủy/no-show/hồ sơ/điều phối/hóa đơn.
- `scripts/update-invoice-trigger.js`: cài trigger có backup/khôi phục khi lỗi; không chạy mỗi lần khởi động.
- `uploads`: ảnh đường dẫn lưu trong DB, không xóa theo thống kê import.

```powershell
npm ci
npx prisma generate
npm run dev
npm test
```

`npm start` chạy không nodemon. Test MySQL bật RUN_SALON_DB_TESTS=1 theo README gốc; không reset DB để test. Cấu hình env và thứ tự seed/trigger phải đọc README trước khi chạy trên DB mới.

Giờ nghiệp vụ Việt Nam; DATE/TIME khác các mốc thực tế UTC. Giá/thời lượng chốt trong chi tiết. Khóa chi nhánh/lịch/thợ bảo vệ kiểm tra xung đột. Trigger tạo hóa đơn, invoiceWorkflow kiểm tra thu tiền. Job chạy trong tiến trình Node. Nhiều CRUD legacy chưa phân quyền thống nhất; đọc [báo cáo rà soát](../docs/BAO_CAO_RA_SOAT.md).
