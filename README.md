# DHair — Đặt lịch và quản lý salon

DHair gồm mobile cho khách hàng, website khách hàng/quản trị và REST API dùng chung MySQL. Hệ thống hỗ trợ đặt lịch theo giờ trống của stylist, điều phối tại salon, tự hủy khách không đến và lập hóa đơn khi hoàn thành.

## Sử dụng website online

Khi hệ thống đã triển khai, khách hàng và nhân viên chỉ cần mở địa chỉ website trong trình duyệt. Máy cá nhân có thể tắt. Website gọi API trên Render và API kết nối MySQL trên Railway.

| Người dùng | Đường dẫn trên website |
| --- | --- |
| Khách hàng | Trang chủ `/`, đặt lịch `/datlich`, lịch sử `/lichsu`, hồ sơ `/profile` |
| Nhân viên có quyền truy cập | Đăng nhập `/login`, quản trị `/admin/dashboard`, lịch hẹn `/admin/bookings` |

### Cấu hình triển khai qua giao diện quản lý

Phần này dành cho người triển khai lần đầu hoặc khi đổi dịch vụ. Các lệnh trong bảng được nhập vào cấu hình của nền tảng hosting và chạy trên máy chủ.

| Cấu hình | Backend trên Render | Website React |
| --- | --- | --- |
| Thư mục gốc | `DHair_BE` | `DHair_Admin` |
| Lệnh build | `npm ci && npx prisma generate` | `npm ci && npm run build` |
| Lệnh khởi động | `npm start` | Phục vụ thư mục tĩnh `build` |
| Biến kết nối | `DATABASE_URL` | `REACT_APP_API_URL` |

1. **Railway** — Mở dịch vụ MySQL, vào **Variables** và sao chép giá trị `MYSQL_PUBLIC_URL`. Kiểm tra database đã có bảng, dữ liệu dịch vụ và trigger hóa đơn. Bước build chỉ tạo Prisma Client.
2. **Render** — Trong **Environment** của backend, đặt `DATABASE_URL` bằng giá trị vừa sao chép. Cấu hình `JWT_SECRET`, `JWT_EXPIRES_IN` và các biến cho tính năng cần dùng theo bảng bên dưới. Lưu và triển khai backend.
3. **Kiểm tra API** — Mở đường dẫn `/api/dichvu/get-all-DichVuCungCap` trên tên miền backend. Kiểm tra phản hồi JSON và danh sách dịch vụ của đúng database.
4. **Hosting website** — Đặt `REACT_APP_API_URL` bằng địa chỉ HTTPS của backend, không thêm `/api` hay dấu `/` cuối. Cấu hình chuyển các đường dẫn phía React Router về `/index.html` để tải lại trang con như `/datlich` vẫn hoạt động. Build và triển khai website.

| Biến trên backend | Mục đích |
| --- | --- |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Khóa ngẫu nhiên dùng để ký token và thời hạn token, ví dụ `1d` |
| `MAIL_USER`, `MAIL_PASS` | Tài khoản gửi email và mật khẩu ứng dụng cho luồng quên mật khẩu |
| `GEMINI_API_KEY` | Bật trợ lý tư vấn tóc. Xem [cấu hình Gemini](DHair_BE/README.md) để chọn mô hình |

**Bản production** của web cần `REACT_APP_API_URL`. Nếu đóng gói ứng dụng Expo, đặt `EXPO_PUBLIC_API_URL` cùng giá trị trong môi trường build của Expo. Khi đổi URL, build và triển khai lại ứng dụng tương ứng. Các tệp `.env.production.local` được Git bỏ qua nên hosting cần được cấu hình riêng.

**Bảo mật** — Người dùng có thể xem URL API trong trình duyệt. Chỉ lưu chuỗi kết nối MySQL, khóa JWT, mật khẩu email và khóa Gemini ở backend. Một số API quản trị cũ chưa kiểm tra phân quyền đầy đủ. Cần rà soát quyền trước khi mở hệ thống cho người dùng thật.

## Tài liệu

- [Luồng chức năng và câu hỏi bảo vệ](docs/LUONG_CHUC_NANG.md): làm gì, ở đâu, chạy qua những lớp nào.
- [Báo cáo rà soát](docs/BAO_CAO_RA_SOAT.md): thay đổi, kiểm chứng và thiếu sót còn lại.
- [Danh mục API](docs/API_ROUTES.md): URL, phương thức và middleware/controller.
- [Vận hành salon và nâng cấp DB cũ](DHair_BE/SALON_OPERATIONS.md).
- README riêng: [Backend](DHair_BE/README.md), [Web/Admin](DHair_Admin/README.md), [Mobile](DHair_FE/README.md).

## Công nghệ và cấu trúc

| Thư mục | Công nghệ | Vai trò |
| --- | --- | --- |
| DHair_BE | Node.js, Express 5, Prisma 6, MySQL, JWT, bcrypt, Nodemailer | API/nghiệp vụ |
| DHair_Admin | React 19, TypeScript, React Router, Axios, CRA, Recharts | Web khách/quản trị |
| DHair_FE | Expo 58, React Native 0.88, Expo Router, NativeWind | Mobile khách hàng |
| docs | Markdown | Luồng, API và rà soát |
| dhair.sql | SQL mẫu | Dữ liệu ban đầu và trigger cũ. Cập nhật trigger sau khi nhập |

```text
DHair_BE/src/          routes → controllers → services → Prisma/MySQL
DHair_BE/test/         unit tests và tích hợp MySQL có rollback
DHair_BE/prisma/       schema, SQL nâng cấp, trigger hóa đơn
DHair_Admin/src/       pages, components, api, context, utils, assets/css
DHair_FE/src/app/      file-based routing của Expo
DHair_FE/src/features/ auth, services, booking, history, profile, home
```

Mỗi ứng dụng có `package.json` và `package-lock.json` riêng. Chạy `npm ci` trong thư mục của ứng dụng cần cài.

## Chức năng hiện có

- Đăng ký, đăng nhập, khôi phục mật khẩu, cập nhật hồ sơ và đổi mật khẩu.
- Tra cứu dịch vụ, xem chi tiết, đặt lịch và theo dõi lịch sử trên web và mobile.
- Đặt lịch trong 5 ngày, phục vụ 08:00–22:00 giờ Việt Nam. Backend kiểm tra trùng lịch.
- Khách hủy lịch Đã đặt với lý do chung; admin dùng luồng trạng thái riêng.
- Khách trực tiếp, hàng đợi, xác nhận đến, dịch vụ phát sinh, kéo dài, đổi giờ/thợ, nghỉ có 30 phút đệm.
- Job mỗi phút hủy lịch quá giờ hẹn 10 phút nếu chưa đến.
- Hệ thống tự tạo hóa đơn nháp khi hoàn thành dịch vụ, hỗ trợ thu tiền, áp dụng khuyến mãi và xuất báo cáo Excel.
- Khách đánh giá sau khi hoàn thành dịch vụ. Quản lý xem phản hồi tại `/admin/reviews`. Xem [hướng dẫn cập nhật bảng đánh giá](DHair_BE/prisma/booking-reviews.md).
- Trợ lý DHair AI trên web tư vấn kiểu tóc và gợi ý dịch vụ trong danh mục khi backend đã cấu hình Gemini.

Chưa hỗ trợ thanh toán online, đặt cọc, hoàn tiền, thông báo đẩy và quản lý ghế.

## Phát triển trên máy cá nhân

Khuyến nghị Node.js 24.13 và npm. Cài MySQL nếu dùng database local. Chạy từng ứng dụng trong cửa sổ terminal riêng từ thư mục gốc dự án. Bạn có thể chạy riêng giao diện và trỏ đến API đã triển khai.

### Backend và DB

```powershell
cd DHair_BE
npm ci
```

Tạo `.env` trong DHair_BE bằng cấu hình cá nhân:

```dotenv
PORT=5000
DATABASE_URL="mysql://DB_USER:DB_PASSWORD@localhost:3306/dhair"
DATABASE_URL_ONLINE=""
JWT_SECRET="replace-with-a-long-random-secret"
JWT_EXPIRES_IN="1d"
MAIL_USER="your-email@gmail.com"
MAIL_PASS="your-gmail-app-password"
```

Không commit `.env`. Khi tự ghép URL, mã hóa các ký tự đặc biệt trong tên đăng nhập và mật khẩu. Nếu dùng Railway, dán nguyên giá trị `MYSQL_PUBLIC_URL` vào `DATABASE_URL_ONLINE` để chạy chế độ online từ máy cá nhân.

| Lệnh trong `DHair_BE` | Biến chọn database | Khi sử dụng |
| --- | --- | --- |
| `npm run dev` | `DATABASE_URL` | Phát triển với MySQL local theo mẫu trên |
| `npm run dev:online` | `DATABASE_URL_ONLINE` | Chạy API trên máy và kết nối Railway. Thiếu biến này thì server dừng |
| `npm start` | `DATABASE_URL` | Khởi động trên Render hoặc chạy trực tiếp bằng Node.js |

**Lưu ý khi chọn database** — Hai database độc lập. Chế độ `dev:online` chỉ thay đổi kết nối của tiến trình server. Các lệnh Prisma và script SQL chạy riêng vẫn dùng `DATABASE_URL`. Kiểm tra đúng database trước khi chạy lệnh ghi dữ liệu. Job tự hủy lịch chạy ngay khi server khởi động rồi lặp mỗi phút, kể cả khi kết nối Railway từ máy cá nhân.

**DB mới:** tạo database `dhair`, rồi trong DHair_BE:

```powershell
npx prisma db push
npx prisma generate
```

Import `dhair.sql` bằng công cụ MySQL sau khi tạo bảng. Đây là seed chạy một lần, không phải migration chạy lặp. Kiểm tra dữ liệu nhạy cảm/tài khoản mẫu trước khi chia sẻ. Backend chỉ nhận bcrypt: không giả định mật khẩu seed đăng nhập được và không hạ kiểm tra để nhận plaintext. Tạo tài khoản hợp lệ qua luồng đăng ký/quản trị ở môi trường phát triển.

Sau import, cập nhật trigger và thời lượng:

```powershell
node scripts/update-invoice-trigger.js
npx prisma db execute --schema prisma/schema.prisma --file prisma/salon-duration-backfill.sql
npm run dev
```

**DB đang dùng:** sao lưu, đọc SALON_OPERATIONS.md; chỉ chạy SQL bổ sung nếu thiếu cột/bảng. Không reset DB hoặc import lại seed lên dữ liệu hiện tại. Prisma db push không cài trigger.

Kiểm tra [danh sách dịch vụ trên API local](http://localhost:5000/api/dichvu/get-all-DichVuCungCap). Khởi động server từ `DHair_BE` để đường dẫn ảnh trong `uploads` hoạt động đúng.

### Website

```powershell
cd DHair_Admin
npm ci
npm start
```

Mở `http://localhost:3000`. Khi phát triển, web mặc định gọi `http://localhost:5000`. Để gọi Render trực tiếp, đặt `REACT_APP_API_URL` trong `DHair_Admin/.env.local` rồi khởi động lại web. Khi đó bạn có thể bỏ qua bước chạy backend trên máy.

### Mobile

```powershell
cd DHair_FE
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm start
```

Đặt `EXPO_PUBLIC_API_URL` trong `DHair_FE/.env.local` theo nơi chạy ứng dụng. Dùng địa chỉ gốc của API, không thêm `/api`.

| Nơi chạy | URL ví dụ |
| --- | --- |
| Web cùng máy API | http://localhost:5000 |
| Android emulator chuẩn | http://10.0.2.2:5000 |
| Điện thoại thật | http://IP-LAN-MAY-API:5000 |
| API online | Địa chỉ HTTPS của backend trên Render |

Điện thoại/máy API cần thông mạng; restart Expo sau khi đổi env. apiClient còn fallback IP LAN của người phát triển, nên luôn đặt env khi chuyển máy. Phiên mobile ở bộ nhớ; AsyncStorage chỉ giữ lựa chọn dịch vụ.

## Kiểm tra và build

| Thư mục | Lệnh | Mục đích |
| --- | --- | --- |
| DHair_BE | npm test | Test mặc định, bỏ tích hợp MySQL |
| DHair_Admin | npm run lint | Toàn bộ TS/TSX |
| DHair_Admin | npm run build | CRA build, chạy được PowerShell |
| DHair_FE | npm run typecheck | Kiểm tra TypeScript |
| DHair_FE | npx expo export --platform web | Đóng gói và xuất routes web |

Tích hợp MySQL trên DB có schema/trigger, trong DHair_BE:

```powershell
$env:RUN_SALON_DB_TESTS='1'
npm test
Remove-Item Env:RUN_SALON_DB_TESTS
```

Fixture nghiệp vụ chạy trong transaction rồi rollback; nên dùng DB thử nghiệm. Chưa có E2E native hoặc kiểm chứng SMTP thật. Website có xung đột TypeScript 4.9/Zod 4 khi tsc độc lập; CRA build qua không thay thế kiểm tra kiểu toàn diện.

## Quy ước

`.editorconfig` và `.prettierrc.json` quy định UTF-8, thụt lề 2 khoảng trắng, dấu nháy đơn và độ dài dòng 100 ký tự. Giữ các tệp khóa phiên bản, SQL, kiểm thử và ảnh được database tham chiếu.

## Xử lý lỗi thường gặp

| Hiện tượng | Kiểm tra |
| --- | --- |
| Web báo `Missing REACT_APP_API_URL` | Đặt biến ở hosting của website rồi build và triển khai lại |
| Expo báo `Missing EXPO_PUBLIC_API_URL` | Đặt biến trong môi trường build của Expo rồi tạo lại bản phát hành |
| Render kết nối sai database | Đối chiếu `DATABASE_URL` trên Render với `MYSQL_PUBLIC_URL` của đúng dịch vụ Railway |
| Mobile không kết nối | URL, mạng, backend/cổng 5000 |
| Không có slot | 5 ngày hợp lệ, giờ hiện tại, hết trước 22h, lịch bận/nghỉ |
| Chưa tự hủy | Server/job, quá 10 phút, THOIGIANDEN còn NULL |
| Hoàn thành không sinh hóa đơn | Trigger trong DB, chi tiết lịch, hóa đơn hiệu lực đã tồn tại |
| Không tải lý do hủy admin | Backend đã restart với route mới, token hợp lệ |
| Đăng nhập seed thất bại | PASS bcrypt, trạng thái Hoạt động, JWT env |
| Không nhận email | SMTP/env/log; API quên mật khẩu chưa đảm bảo gửi thành công |
| Ảnh lỗi | HINH/ảnh uploads hoặc đường dẫn asset thật |
