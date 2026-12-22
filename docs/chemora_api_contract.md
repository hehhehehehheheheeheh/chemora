# CHEMORA — API CONTRACT (`/api/v1`)

> **Kiến trúc:** Modular Monolith trên Node.js + Fastify + SQLite (`better-sqlite3` + Drizzle ORM).
>
> **Mô hình 3 vai trò (tinh gọn):**
> * `owner` (**Owner — Chủ hệ thống**): Chỉ quản lý hệ thống (`/api/v1/owner/*`, cấp/khóa Admin, quản lý trạng thái học sinh, phân công nội dung cũ chưa có chủ, cấu hình hệ thống và nhật ký). **Không** có quyền soạn bài, ra đề, xem điểm chi tiết học sinh hay điều khiển phòng trò chơi.
> * `admin` (**Admin — Giáo viên**): Quản lý học liệu của riêng mình (`/api/v1/admin/*` — chương, bài học, lộ trình/giáo trình/đề cương, đề thi, kết quả bài làm trên đề của mình và phòng trò chơi của mình). **Không** được tạo/khóa tài khoản nhân sự hoặc xem/sửa nội dung của Admin khác.
> * `student` (**Học sinh**): Tự đăng ký (khi hệ thống mở đăng ký), học trên kho học liệu đã xuất bản của mọi Admin, làm bài luyện tập/thi tính giờ, xem lời giải sau khi nộp và tham gia phòng trò chơi bằng mã (`/api/v1/student/*`).
>
> **Phân tách bảo mật:**
> * `/api/v1/public/*` — Thông tin công khai tối thiểu (`health`, trạng thái mở đăng ký học sinh). Không phô bày học liệu, câu hỏi, đề thi hay đáp án.
> * `/api/v1/auth/*` — Đăng nhập dùng chung duy nhất (`POST /api/v1/auth/login`) cho cả `owner`, `admin` và `student`, cùng đăng ký/đăng xuất/hồ sơ học sinh. Phiên nhân sự (`owner`/`admin`) dùng cookie `chemora_admin_session`, phiên học sinh dùng cookie `chemora_student_session` (`HttpOnly; SameSite=Lax`, `Secure` ở production).
> * `/api/v1/student/*` — Bắt buộc phiên học sinh hợp lệ; **không bao giờ trả `answer_key_json` hoặc `explanation_md` trước khi nộp bài**.
> * `/api/v1/owner/*` — Bắt buộc phiên `owner` hợp lệ (từ chối `admin`, `student` và phiên tạm bắt đổi mật khẩu).
> * `/api/v1/admin/*` — Trừ `/admin/auth/*` (cho `owner` và `admin`) và alias `/admin/users*` (chỉ `owner`), mọi endpoint dạy học chỉ cho phép `admin` đã đổi mật khẩu tạm và kiểm tra quyền sở hữu `instructor_id` / `host_id` ở tầng truy vấn SQL.

> **Bổ sung hợp đồng cho các giai đoạn nâng cấp (Ngân hàng câu hỏi, Sổ câu sai, Dấu trang, Phân tích năng lực, Kiểm tra cuối bài, Phòng thí nghiệm, Lớp học...):** xem [API_CONTRACT.md](./API_CONTRACT.md).

---

## 1. Quy ước phản hồi & Mã lỗi chuẩn

**Thành công:** `{ "data": ... }`
**Lỗi:** `{ "error": { "code": "ERROR_CODE", "message": "Mô tả lỗi rõ ràng", "details": [] } }`

| HTTP Status | Mã lỗi | Ý nghĩa |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Sai định dạng payload hoặc vi phạm quy tắc nghiệp vụ |
| `401` | `UNAUTHORIZED` | Chưa đăng nhập hoặc phiên hết hạn |
| `403` | `FORBIDDEN` | Không đủ vai trò, phiên đang bắt đổi mật khẩu, hoặc đăng ký học sinh đang tắt |
| `404` | `NOT_FOUND` | Không tìm thấy tài nguyên hoặc tài nguyên không thuộc quyền sở hữu |
| `409` | `CONFLICT` / `ATTEMPT_ALREADY_SUBMITTED` | Trùng định danh/slug, nội dung cũ đã được phân công, hoặc phiên thi đã nộp |
| `429` | `RATE_LIMITED` | Quá giới hạn request |
| `503` | `R2_NOT_CONFIGURED` / `DATABASE_UNAVAILABLE` | Dịch vụ lưu trữ hoặc DB chưa sẵn sàng |

---

## 2. Public Endpoints (`/api/v1/public`)

* `GET /api/v1/public/health` — Kiểm tra API, SQLite (`SELECT 1`), chế độ WAL và `schema_ready` (bao gồm các bảng/cột của các migration từ `0004` đến `0009`). Trả `200` khi sẵn sàng và `503` khi DB lỗi hoặc chưa chạy migration.
* `GET /api/v1/public/registration-status` — Trả `{ "data": { "allow_student_registration": true | false } }` để trang `/register` hiển thị trạng thái mở/đóng đăng ký học sinh mà không lộ cấu hình nội bộ khác.

---

## 3. Unified Login & Student Auth (`/api/v1/auth`)

* `POST /api/v1/auth/register` — Rate-limit theo IP. Chỉ tạo tài khoản học sinh. Nếu Owner tắt `allow_student_registration` trong cấu hình, trả `403 FORBIDDEN`. Chuẩn hóa `username` (3–30 ký tự, không trùng `admin`) và `email` về chữ thường, dùng giao dịch SQLite `IMMEDIATE` từ chối `409 CONFLICT` nếu trùng trên bảng `students` hoặc `teachers`.
* `POST /api/v1/auth/login` — Điểm đăng nhập dùng chung duy nhất (dùng chung rate-limit IP 5 lần / phút với `POST /api/v1/admin/auth/login`). Nhận `{ "identifier", "password" }` (hỗ trợ `username` hoặc `email`).
  * Nếu là `owner` hoặc `admin`: đặt `chemora_admin_session` (xóa cookie học sinh nếu có), trả `{ "data": { "account_type": "admin", "teacher": { "id", "username", "email", "full_name", "role", "must_change_password" }, "expires_at": "..." } }`. (`account_type: "admin"` là nhóm phiên nhân sự; quyền thực sự nằm ở `teacher.role`: `"owner"` hoặc `"admin"`.)
  * Nếu là `student`: đặt `chemora_student_session` (xóa cookie nhân sự nếu có), trả `{ "data": { "account_type": "student", "student": { "id", "username", "email", "full_name", "grade_id", "learning_goal" }, "expires_at": "..." } }`.
* `POST /api/v1/auth/logout` — Đăng xuất học sinh.
* `GET /api/v1/auth/me` — Thông tin học sinh hiện tại.
* `PATCH /api/v1/auth/profile` — Cập nhật `full_name`, `grade_id`, `learning_goal` của học sinh.

---

## 4. Staff Auth (`/api/v1/admin/auth`)

* `POST /api/v1/admin/auth/login` — Tương thích ngược API cho `owner` và `admin`, dùng chung ngân sách rate-limit với `/api/v1/auth/login`.
* `GET /api/v1/admin/auth/me` — Cho phép `owner` và `admin` (kể cả phiên tạm `must_change_password = true`).
* `POST /api/v1/admin/auth/logout` — Đăng xuất phiên nhân sự hiện tại.
* `POST /api/v1/admin/auth/change-password` — Đổi mật khẩu (`current_password`, `new_password` 12–200 ký tự khác mật khẩu cũ), tắt cờ `must_change_password`, thu hồi toàn bộ phiên của tài khoản để đăng nhập lại.

---

## 5. Owner System Endpoints (`/api/v1/owner`, chỉ `role === 'owner'`)

* `GET /api/v1/owner/overview` — Thống kê hệ thống: số Admin hoạt động / bị khóa / chờ duyệt (cựu editor), số học sinh hoạt động / bị khóa, số chương cũ chưa phân công, số đề thi cũ chưa phân công, trạng thái `allow_student_registration` và trạng thái sức khỏe DB.
* `GET /api/v1/owner/users?page=1` — Danh sách phân trang (20/trang) các tài khoản `admin` (kèm `pending_review`). Không trả mật khẩu hoặc hash. (Alias tương thích ngược: `GET /api/v1/admin/users`, chỉ `owner`.)
* `POST /api/v1/owner/users` — Tạo tài khoản `admin` (giáo viên). Không cho chọn `owner` hay vai trò cũ. Bắt buộc `must_change_password = true`. (Alias tương thích ngược: `POST /api/v1/admin/users`, chỉ `owner`.)
* `PATCH /api/v1/owner/users/:id/status` — Kích hoạt hoặc khóa tài khoản `admin` (`{ "is_active": boolean }`). Khi kích hoạt, tự động xóa cờ `pending_review = false`; khi khóa, thu hồi toàn bộ `teacher_sessions`. Không thể tác động lên `owner`. (Alias: `PATCH /api/v1/admin/users/:id/status`, chỉ `owner`.)
* `GET /api/v1/owner/students?page=1` — Danh sách phân trang tài khoản học sinh (`id, username, email, full_name, grade_id, is_active, created_at`). Không trả kết quả thi hay dữ liệu nhạy cảm.
* `PATCH /api/v1/owner/students/:id/status` — Khóa/mở khóa học sinh (`{ "is_active": boolean }`); khi khóa thu hồi toàn bộ `student_sessions`.
* `GET /api/v1/owner/assignments` — Danh sách nội dung cũ chưa có chủ (`chapters` có `instructor_id IS NULL` kèm số bài học chưa có chủ, `exams` có `instructor_id IS NULL`) và danh sách `admin` đang hoạt động để phân công.
* `POST /api/v1/owner/assignments` — Phân công một đơn vị nội dung cũ cho một `admin` đang hoạt động (đã duyệt, `pending_review = false`): `{ "kind": "chapter" | "exam", "id": "...", "instructor_id": "..." }`. Chạy trong giao dịch SQLite `IMMEDIATE`, kiểm tra `instructor_id IS NULL` (trả `409 CONFLICT` nếu đã phân công). Chỉ phân công rõ ràng chương/bài học và đề thi cũ (không bao giờ tự suy đoán chủ sở hữu từ `updated_by`). Khi `kind === "chapter"`, gán luôn toàn bộ bài học con có `instructor_id IS NULL`; khi `kind === "exam"`, gán luôn các câu hỏi liên kết thuộc đề đó có `instructor_id IS NULL`.
* `GET /api/v1/owner/settings` & `PATCH /api/v1/owner/settings` — Đọc/cập nhật `{ "allow_student_registration": boolean }` trong `site_settings`.
* `GET /api/v1/owner/audit-logs?page=1` — Nhật ký thao tác hệ thống mới nhất (tạo Admin, khóa/mở Admin hoặc học sinh, phân công nội dung cũ, đổi cấu hình).

---

## 6. Admin (Giáo viên) Teaching Endpoints (`/api/v1/admin`, chỉ `role === 'admin'`)

Mọi thao tác đều giới hạn theo `instructor_id = request.adminUser.id` (hoặc `host_id = request.adminUser.id`). Truy cập ID của giáo viên khác trả `404 NOT_FOUND`.

### 6.1. Tổng quan & Chương / Bài học
* `GET /api/v1/admin/overview` — Thống kê riêng của giáo viên: số chương, bài học xuất bản/nháp, tài liệu lộ trình/giáo trình/đề cương, đề thi xuất bản/nháp, phòng chơi đang mở và danh sách bài học/đề thi cập nhật gần đây của chính giáo viên.
* `GET / POST / PUT / DELETE /api/v1/admin/chapters` (và `/:id`) — Quản lý chương của riêng mình. Chỉ cho xóa chương rỗng (không có bài học) để tránh mất tiến độ học sinh.
* `GET / POST / PUT / DELETE /api/v1/admin/lessons` (và `/:id`) — Quản lý bài học của riêng mình. Chỉ cho xóa bài nháp chưa có tiến độ học sinh; bài đã xuất bản dùng thao tác gỡ xuất bản.

### 6.2. Lộ trình, Giáo trình & Đề cương (`/api/v1/admin/materials`)
* `GET /api/v1/admin/materials?grade=&kind=` — Danh sách học liệu của riêng giáo viên (không tải byte PDF trong danh sách).
* `GET /api/v1/admin/materials/:id` — Chi tiết học liệu của riêng giáo viên (kèm `roadmap_steps` và metadata PDF).
* `POST /api/v1/admin/materials` — Tạo học liệu (`kind: 'roadmap' | 'curriculum' | 'outline'`, `grade_id`, `title`, `summary`, `body_md`, `roadmap_steps`, `pdf_upload?: { filename, content_type: 'application/pdf', base64 }`, `is_published`). Route giới hạn `bodyLimit` ~15 MiB (tệp PDF giải mã tối đa 10 MiB), xác thực + kiểm tra vai trò ở `onRequest` trước khi parse body, kiểm tra chữ ký `%PDF-`.
* `PUT /api/v1/admin/materials/:id` — Cập nhật học liệu (giữ nguyên PDF hiện có trừ khi gửi `pdf_upload` mới hoặc `remove_pdf: true`), `bodyLimit` ~15 MiB + `onRequest` auth.
* `PATCH /api/v1/admin/materials/:id/publish` — Đổi trạng thái xuất bản (`{ "is_published": boolean }`).
* `DELETE /api/v1/admin/materials/:id` — Xóa học liệu của riêng giáo viên.
* `GET /api/v1/admin/materials/:id/file` — Tải tệp PDF dưới dạng JSON base64 cho chính tác giả.

### 6.3. Đề thi & Kết quả (`/api/v1/admin/exams`)
* `GET /api/v1/admin/exams?grade=&category=&status=` — Danh sách đề của riêng giáo viên kèm số câu hỏi và số lượt nộp.
* `GET /api/v1/admin/exams/:id` — Chi tiết đề của riêng giáo viên (kèm toàn bộ câu hỏi, đáp án chuẩn, lời giải và cờ `is_locked` nếu đã xuất bản hoặc đã có lượt làm).
* `POST /api/v1/admin/exams` — Tạo đề mới (thủ công hoặc nhập từ tệp JSON chuẩn) kèm danh sách câu hỏi (`mcq`, `true_false_4`, `short_calc`) trong một giao dịch SQLite. Tự tính `total_points` từ tổng điểm câu hỏi, mặc định `shuffle_questions = false`.
* `PUT /api/v1/admin/exams/:id` — Chỉnh sửa đề nháp chưa có lượt làm. Nếu đề đã xuất bản hoặc đã có học sinh làm bài, trả `409 CONFLICT` và hướng dẫn nhân bản thành bản nháp mới.
* `POST /api/v1/admin/exams/:id/duplicate` — Nhân bản đề của mình thành một bản nháp mới để chỉnh sửa an toàn mà không làm lệch lịch sử bài làm cũ.
* `PATCH /api/v1/admin/exams/:id/publish` — Xuất bản hoặc gỡ xuất bản đề (`{ "is_published": boolean }`). Không cho xuất bản đề rỗng.
* `GET /api/v1/admin/exams/:id/results` — Danh sách lượt làm bài của học sinh trên chính đề này (`attempt_id, student_name, status, score, max_score, correct_count, is_overtime, started_at, submitted_at`) kèm thống kê tổng hợp.

### 6.4. Phòng trò chơi (`/api/v1/admin/rooms`)
* `GET /api/v1/admin/rooms/sources` — Danh sách các đề luyện tập (`practice`) đã xuất bản thuộc sở hữu của chính giáo viên có ít nhất 1 câu `mcq` để làm nguồn mở phòng.
* `GET /api/v1/admin/rooms` — Danh sách phòng trò chơi do giáo viên này tạo.
* `POST /api/v1/admin/rooms` — Tạo phòng mới từ một đề luyện tập (`category = 'practice'`, `is_published = true`) thuộc sở hữu của chính giáo viên có ít nhất 1 câu `mcq`. Nhận `{ "title", "source_exam_id", "mode": "speed_race" | "knowledge_duel", "question_time_seconds" }`. Sinh `join_code` 6 ký tự in hoa ngẫu nhiên an toàn.
* `GET /api/v1/admin/rooms/:id` — Trạng thái phòng trực tiếp cho chủ phòng: danh sách người chơi, câu hỏi hiện tại (không lộ đáp án khi đang mở câu hoặc chỉ hiện thống kê trả lời), đồng hồ server, bảng xếp hạng.
* `POST /api/v1/admin/rooms/:id/start` — Chuyển phòng từ `waiting` sang `playing` và mở câu đầu tiên.
* `POST /api/v1/admin/rooms/:id/next` — Chuyển sang câu kế tiếp hoặc kết thúc nếu đã hết câu.
* `POST /api/v1/admin/rooms/:id/finish` — Kết thúc phòng sớm và chốt bảng xếp hạng.

### 6.5. Media Presign (`/api/v1/admin/media/presign`)
* `POST /api/v1/admin/media/presign` — Chỉ `admin`. Xin Presigned URL upload lên Cloudflare R2 (trả `503 R2_NOT_CONFIGURED` nếu chưa cấu hình R2).

---

## 7. Student LMS, Materials, Exams & Game Rooms (`/api/v1/student`, chỉ `student`)

### 7.1. Học tập & Tiến độ
* `GET /api/v1/student/dashboard` — Tổng quan khối lớp, bài học tiếp theo và các lượt thi gần đây.
* `GET /api/v1/student/grades/:gradeId/chapters` — Danh sách chương và bài học đã xuất bản trên toàn kho chung kèm tiến độ của học sinh.
* `GET /api/v1/student/lessons/:slug` — Chi tiết bài học đã xuất bản.
* `POST /api/v1/student/lessons/:lessonId/progress` — Cập nhật `in_progress` | `completed`.

### 7.2. Lộ trình, Giáo trình & Đề cương
* `GET /api/v1/student/materials?grade=&kind=` — Danh sách học liệu đã xuất bản trên toàn kho chung (kèm tên hiển thị giáo viên, không lộ email).
* `GET /api/v1/student/materials/:id` — Chi tiết học liệu đã xuất bản; các bước lộ trình chỉ đính kèm liên kết bài học nếu bài và chương đều đang xuất bản.
* `GET /api/v1/student/materials/:id/file` — Tải tệp PDF đã xuất bản (JSON base64) cho học sinh đã đăng nhập.

### 7.3. Phòng thi & Chấm điểm máy chủ
* `GET /api/v1/student/exams?grade=&category=` — Danh sách đề thi đã xuất bản kèm phiên đang làm (nếu còn hạn) và kết quả gần nhất.
* `GET /api/v1/student/attempts` — Lịch sử tối đa 50 lượt thi gần nhất của chính học sinh (tự chốt phiên tính giờ đã hết hạn trước khi trả về).
* `POST /api/v1/student/exams/:examId/attempts` — Khởi tạo phiên mới (hoặc trả lại phiên `in_progress` còn hạn nếu học sinh đã mở sẵn đề đó; tự chốt phiên quá hạn nếu đã hết giờ).
* `GET /api/v1/student/attempts/:attemptId` — Tải lại phiên thi `in_progress` kèm `draft_answers` đã lưu trên máy chủ (tự chốt phiên và trả `409 ATTEMPT_ALREADY_SUBMITTED` nếu đề tính giờ đã hết hạn).
* `PATCH /api/v1/student/attempts/:attemptId/draft` — Lưu nháp câu trả lời hiện tại lên máy chủ trong lúc còn hạn (`{ "answers": { [questionId]: value } }`).
* `POST /api/v1/student/attempts/:attemptId/submit` — Chấm điểm phía máy chủ (`mcq`, `true_false_4`, `short_calc`), lưu `attempt_answers`, khóa lượt thi, trả điểm, đáp án chuẩn và lời giải chi tiết. Với đề tính giờ đã quá `expires_at`, máy chủ không chấp nhận đáp án mới từ client mà chấm chặt theo `draft_answers_json` đã lưu trước hạn, gán `submitted_at = expires_at` và đánh dấu `is_overtime = true`.
* `GET /api/v1/student/attempts/:attemptId/result` — Xem lại kết quả phiên đã nộp kèm `is_overtime`.

### 7.4. Phòng trò chơi theo mã
* `GET /api/v1/student/rooms` — Danh sách các phòng trò chơi mà học sinh hiện tại đã tham gia.
* `POST /api/v1/student/rooms/join` — Nhận `{ "join_code": "ABC123" }`, tham gia phòng `waiting` hoặc `playing` (tự nhận diện nếu đã tham gia trước đó), từ chối phòng `finished`.
* `GET /api/v1/student/rooms/:id` — Trạng thái phòng dành cho thành viên đã tham gia (câu hỏi hiện tại không chứa đáp án khi đang trả lời, đồng hồ server, trạng thái đã trả lời của bản thân, bảng xếp hạng).
* `POST /api/v1/student/rooms/:id/answers` — Gửi đáp án cho câu hiện tại `{ "question_index": 0, "option_id": "A" }`. Máy chủ kiểm tra hạn thời gian, chống nộp trùng bằng khóa chính tổng hợp, tự tính điểm (`speed_race`: điểm cơ bản + thưởng tốc độ; `knowledge_duel`: điểm cố định) và cập nhật bảng xếp hạng.
