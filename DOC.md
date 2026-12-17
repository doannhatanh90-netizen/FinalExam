# DOC — Thiết kế Site Progress
Chủ dự án: Đoàn Mai Nhật Anh
## Phân tích
Quản trị viên tạo công trình và giao tổ trưởng, quản lý hạng mục/vật tư/nhân công; tổ trưởng xem công trình được giao, gửi báo cáo, ảnh, yêu cầu vật tư và nghiệm thu. Quản trị viên xem tiến độ tính từ tổng khối lượng báo cáo và duyệt yêu cầu.
## Cơ sở dữ liệu
User: name, email duy nhất, password băm bcrypt, role. Project: name, address, leader (User), status. Các collection còn lại liên kết Project bằng ObjectId. Report liên kết Task và User; Request, Inspection liên kết User. Tất cả có timestamps.
| Tài nguyên | Trường nghiệp vụ mẫu |
|---|---|
| projects | name, address, leader |
| tasks | project, name, target, unit |
| materials | project, name, quantity, unit |
| workers | project, name, quantity |
| reports | project, task, name, quantity |
| requests | project, name, quantity, unit |
| inspections | project, name, note |
## API Contract
Base URL /api. JSON, Authorization: Bearer JWT (trừ login). Admin quản lý tất cả; leader chỉ xem công trình được giao và CRUD báo cáo/yêu cầu/nghiệm thu của mình khi chưa duyệt.
| Method | URL | Request | Response |
|---|---|---|---|
| POST | /auth/login | email, password | 200 token, user |
| GET | /profile | — | 200 user |
| GET | /users | — (admin) | 200 danh sách tổ trưởng |
| GET | /dashboard | — | 200 số lượng và progress |
| GET | /projects | q, project, status (nếu có) | 200 mảng |
| POST | /projects | name, address, leader | 201 đối tượng |
| GET | /projects/:id | ObjectId | 200 đối tượng |
| PUT | /projects/:id | các trường cần sửa | 200 đối tượng |
| DELETE | /projects/:id | ObjectId | 200 message |
| GET | /tasks | q, project, status (nếu có) | 200 mảng |
| POST | /tasks | project, name, target, unit | 201 đối tượng |
| GET | /tasks/:id | ObjectId | 200 đối tượng |
| PUT | /tasks/:id | các trường cần sửa | 200 đối tượng |
| DELETE | /tasks/:id | ObjectId | 200 message |
| GET | /materials | q, project, status (nếu có) | 200 mảng |
| POST | /materials | project, name, quantity, unit | 201 đối tượng |
| GET | /materials/:id | ObjectId | 200 đối tượng |
| PUT | /materials/:id | các trường cần sửa | 200 đối tượng |
| DELETE | /materials/:id | ObjectId | 200 message |
| GET | /workers | q, project, status (nếu có) | 200 mảng |
| POST | /workers | project, name, quantity | 201 đối tượng |
| GET | /workers/:id | ObjectId | 200 đối tượng |
| PUT | /workers/:id | các trường cần sửa | 200 đối tượng |
| DELETE | /workers/:id | ObjectId | 200 message |
| GET | /reports | q, project, status (nếu có) | 200 mảng |
| POST | /reports | project, task, name, quantity | 201 đối tượng |
| GET | /reports/:id | ObjectId | 200 đối tượng |
| PUT | /reports/:id | các trường cần sửa | 200 đối tượng |
| DELETE | /reports/:id | ObjectId | 200 message |
| GET | /requests | q, project, status (nếu có) | 200 mảng |
| POST | /requests | project, name, quantity, unit | 201 đối tượng |
| GET | /requests/:id | ObjectId | 200 đối tượng |
| PUT | /requests/:id | các trường cần sửa | 200 đối tượng |
| DELETE | /requests/:id | ObjectId | 200 message |
| GET | /inspections | q, project, status (nếu có) | 200 mảng |
| POST | /inspections | project, name, note | 201 đối tượng |
| GET | /inspections/:id | ObjectId | 200 đối tượng |
| PUT | /inspections/:id | các trường cần sửa | 200 đối tượng |
| DELETE | /inspections/:id | ObjectId | 200 message |
Mã lỗi: 400 dữ liệu/ID sai; 401 chưa xác thực; 403 không có quyền; 404 không tìm thấy hoặc ngoài phạm vi; 409 xung đột; 429 quá nhiều lần đăng nhập; 500 lỗi máy chủ.
Ví dụ POST /reports: {"project": "{{projectsId}}", "task": "{{tasksId}}", "name": "Báo cáo thử", "quantity": 20}
Ảnh tùy chọn là data URI JPEG base64 tối đa 1.8 triệu ký tự; lưu MongoDB cho demo nhỏ.
## Kiểm thử nghiệm thu (chưa chạy thực tế)
1. Đăng nhập cùng tài khoản leader trên web và Android.
2. Admin tạo hạng mục trên web, leader tải lại Android.
3. Leader tạo/sửa/xóa báo cáo trên Android, tải lại web.
4. Postman gửi POST thiếu name hoặc ID sai, kiểm tra 400.
5. Tạo tổ trưởng thứ hai trong DB với mật khẩu băm và công trình riêng; dùng token tổ trưởng đầu truy cập ID báo cáo của người thứ hai, mong đợi 404/403.
6. Tắt mạng Android, thao tác tải lại, kiểm tra thông báo lỗi.
Import postman/SiteProgress.postman_collection.json, điền password và baseUrl, chạy theo thứ tự trên dữ liệu thử.
## Bảo vệ
Express route gọi middleware xác thực JWT, controller kiểm tra phạm vi và dữ liệu, model truy xuất MongoDB, trả JSON. Mobile dùng Fetch, useState, useEffect và SecureStore.
## Giới hạn
Chưa kiểm thử tích hợp MongoDB, Render, Expo hoặc thiết bị. Điều hướng mobile dùng state thay vì thư viện navigation. Ảnh lưu trực tiếp cho quy mô nhỏ.
