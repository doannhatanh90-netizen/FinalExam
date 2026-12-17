# SITE PROGRESS — Quản lý công trình nhỏ
**Sinh viên:** Đoàn Mai Nhật Anh  
**Lớp / MSSV:** cần điền thông tin thực tế.  
**Chủ đề:** 20 — NodeJS & React Native.

## Mục tiêu
Quản lý hạng mục, vật tư, nhân công, tiến độ và nghiệm thu. Quản trị viên giao công trình; tổ trưởng báo khối lượng, chụp ảnh, báo thiếu vật tư và gửi nghiệm thu.

## Kiến trúc
```mermaid
flowchart TD
 W[Website EJS] --> A[Express REST API]
 M[React Native Expo] --> A
 A --> C[Controllers và Middleware]
 C --> D[Mongoose Models]
 D --> B[(MongoDB)]
```
## Chạy backend
Cài Node.js 22+, MongoDB local hoặc Atlas. Mở terminal tại backend:
```bash
npm install
```
Sao chép `.env.example` thành `.env`, điền URI, JWT_SECRET ngẫu nhiên dài và DEMO_PASSWORD ít nhất 8 ký tự. Không commit .env.
```bash
npm run seed
npm start
```
Mở http://localhost:3000. Tài khoản admin@site.vn và leader@site.vn dùng mật khẩu DEMO_PASSWORD đã đặt khi seed lần đầu. Dữ liệu mẫu là giả lập. Không dùng tài khoản mẫu cho dữ liệu thật.
## Render
Tạo MongoDB Atlas database và user, cấu hình quyền mạng phù hợp. Push FinalExam lên GitHub, tạo Web Service Render, Root Directory `backend`, Build Command `npm install`, Start Command `npm start`. Thiết lập MONGODB_URI, JWT_SECRET. Chạy seed từ máy cá nhân với URI Atlas trước khi demo. URL HTTPS thực tế: cần bổ sung sau deploy.
## Android
Trong mobile/services/api.js thay BASE_URL bằng URL HTTPS Render + /api. Với Android emulator local dùng http://10.0.2.2:3000/api nếu môi trường cho phép HTTP.
```bash
cd mobile
npm install
npx expo install --fix
npx expo start
```
Dùng Expo Go tương thích SDK hoặc build APK:
```bash
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build -p android --profile preview
```
Cài APK lên Android và kiểm thử camera. Link APK: cần bổ sung sau build.
## Minh chứng cần chụp thật
Dashboard, CRUD website, đăng nhập Android, báo cáo có ảnh, thiếu vật tư, nghiệm thu, Postman, Render, APK và video demo. Chưa có ảnh/video chạy thật trong gói này.
## Nộp bài
GitHub FinalExam chứa backend, mobile, README.md, DOC.md và postman. Commit theo từng giai đoạn. Xem DOC.md để kiểm thử và bảo vệ.
