# CHEMORA — API CONTRACT ADDENDUM (`/api/v1`)

> Tài liệu bổ sung các endpoint mới được thêm trong các đợt nâng cấp tính năng CHEMORA, liên kết trực tiếp với hợp đồng gốc [chemora_api_contract.md](./chemora_api_contract.md). Mọi quy ước phản hồi (`{ "data": ... }` / `{ "error": { "code", "message", "details" } }`), phân quyền 3 vai trò (`owner`, `admin`, `student`), cô lập quyền sở hữu `instructor_id`, và cấm lộ `answer_key_json` / `explanation_md` trước khi nộp bài giữ nguyên như tài liệu gốc.

---

## A. Giai đoạn 1 — Nền tảng học tập (Migration `0005_learning_foundation`)

### A.1. Ngân hàng câu hỏi giáo viên (`/api/v1/admin/question-bank`, chỉ `admin`)

Mọi thao tác chỉ tác động lên bản ghi thuộc `instructor_id = request.adminUser.id`. Bản ghi trong `question_bank_items` độc lập với bản sao `questions` đã đóng băng trong đề thi.

* `GET /api/v1/admin/question-bank?grade=&chapter_id=&topic=&type=&difficulty=&search=` — Danh sách câu hỏi trong ngân hàng của giáo viên kèm `topics` duy nhất và thống kê `stats: { exam_usage_count, submitted_answer_count, correct_count, accuracy_rate }` tính **chỉ** từ các lượt đã nộp (`exam_attempts.status = 'submitted'`).
* `POST /api/v1/admin/question-bank` — Tạo 1 câu hỏi (`grade_id`, `chapter_id?`, `topic`, `type`: `mcq | true_false_4 | short_calc`, `difficulty`: `easy | medium | hard | expert`, `default_points`, `content_json`, `answer_key_json`, `explanation_md?`).
* `PUT /api/v1/admin/question-bank/:id` — Cập nhật câu hỏi trong ngân hàng (không bao giờ sửa ngược bản sao đã lưu trong đề thi).
* `DELETE /api/v1/admin/question-bank/:id` — Xóa câu hỏi trong ngân hàng (`questions.bank_item_id` tự chuyển về `NULL` nhờ `ON DELETE SET NULL`).
* `POST /api/v1/admin/question-bank/import` — Nhập hàng loạt `1..100` câu hỏi JSON trong một giao dịch SQLite `IMMEDIATE` nguyên tử.
* `POST /api/v1/admin/question-bank/sample` — Lấy mẫu ngẫu nhiên **không hoàn lại** theo `{ grade_id, chapter_id?, topic?, know_count, understand_count, apply_count, exclude_ids? }` (`know = easy`, `understand = medium`, `apply = hard | expert`). Trả `400 INSUFFICIENT_QUESTIONS` kèm `details` nếu thiếu câu.
* Mở rộng `POST / PUT / GET /api/v1/admin/exams`: mỗi câu hỏi hỗ trợ thêm `topic?: string | null` (lưu vào `questions.tags[0]`) và `bank_item_id?: string | null` (chỉ liên kết khi xác minh đúng chủ sở hữu, đúng khối và nội dung/đáp án khớp ngân hàng; tự động tách `null` nếu đã chỉnh sửa).

### A.2. Sổ tay câu hỏi sai (`/api/v1/student/mistakes`, chỉ `student`)

* `GET /api/v1/student/mistakes?grade=&chapter_id=&topic=&difficulty=&status=&search=` — Gom theo `question_id` các câu trả lời sai (`is_correct = false`, gồm cả bỏ trống và đúng một phần) từ các lượt thi đã nộp (`status = 'submitted'`) của chính học sinh. **Không** trả `answer_key_json` hay `explanation_md`. Tự động mở lại trạng thái `is_resolved = false` nếu có lỗi sai mới hơn `resolved_at`. Kèm `summary` tổng hợp và cờ `in_active_attempt`.
* `GET /api/v1/student/mistakes/:questionId/solution` — Xem đáp án & lời giải chi tiết theo yêu cầu sau khi xác minh học sinh đã có lỗi sai đã nộp ở câu đó và **không** có phiên thi `in_progress` chứa câu này (`409 ACTIVE_ATTEMPT_IN_PROGRESS` nếu đang thi).
* `PATCH /api/v1/student/mistakes/:questionId` — Cập nhật `{ "is_resolved": boolean }` trong `mistake_reviews`.
* `POST /api/v1/student/mistakes/:questionId/retry` — Nhận `{ "value" }`, chấm lại phía máy chủ bằng `gradeQuestion` (cấm khi `in_active_attempt` -> `409`), chỉ lưu tiến độ tự luyện trong `mistake_reviews` mà **không** sửa điểm hay lịch sử bài thi gốc.

### A.3. Dấu trang cá nhân (`/api/v1/student/bookmarks`, chỉ `student`)

* `GET /api/v1/student/bookmarks?kind=formula|lesson|material` — Danh sách mục đã lưu theo thời gian giảm dần; tự động lọc bỏ bài học/tài liệu đã gỡ xuất bản hoặc bị xóa và gắn metadata hiện hành.
* `PUT /api/v1/student/bookmarks/:kind/:resourceId` — Lưu idempotent (xác thực slug với `formula`, xác thực đang xuất bản với `lesson` & `material`).
* `DELETE /api/v1/student/bookmarks/:kind/:resourceId` — Bỏ lưu idempotent.

---

## B. Giai đoạn 2 — Cá nhân hóa ôn tập (Migration `0006_personalization_quizzes`)

### B.1. Phân tích năng lực & Gợi ý ôn tập (`/api/v1/student/insights`, chỉ `student`)

* `GET /api/v1/student/insights?grade=10|11|12` — Tổng hợp chỉ từ lượt thi đã nộp (`status = 'submitted'`) của chính học sinh (tuyệt đối không truy vấn/trả đáp án hay lời giải):
  * `summary`: tổng lượt nộp, tổng câu đã chấm, tỉ lệ đúng chung, điểm phần trăm trung bình/gần nhất/chênh lệch, `min_answers_for_diagnosis: 5`, `has_enough_data_for_weakness`.
  * `topics`: tỉ lệ đúng theo `(grade_id, topic)` với cờ `is_sufficient` (`total_answered >= 5`).
  * `difficulties`: tỉ lệ đúng theo 4 mức `easy | medium | hard | expert`.
  * `score_trend`: tối đa 20 lượt nộp gần nhất theo thứ tự thời gian.
  * `strengths` (`>= 5` câu và `>= 75%`) & `weak_topics` (`>= 5` câu và `< 65%`).
  * `weekly_suggestions`: tối đa 3 gợi ý ôn tập kèm liên kết thực (`mistakes_link`, `related_lesson` đã xuất bản hoặc `null`, `related_exam` đã xuất bản hoặc `null`).

### B.2. Kiểm tra cuối bài học (`lesson_quizzes`)

* `GET /api/v1/admin/lessons/quiz-candidates?grade=10|11|12` (chỉ `admin`) — Danh sách đề `practice` đã xuất bản của chính giáo viên cùng khối có từ `3` đến `5` câu hỏi.
* Mở rộng `POST /api/v1/admin/lessons` & `PUT /api/v1/admin/lessons/:id`: chấp nhận `end_quiz_exam_id?: string | null` và xác thực toàn bộ điều kiện sở hữu, khối lớp, trạng thái xuất bản, loại `practice` và `3..5` câu.
* Mở rộng `GET /api/v1/student/lessons/:slug`: trả `end_quiz` an toàn (`exam_id, title, duration_minutes, question_count, latest_attempt`) sau khi kiểm tra lại toàn bộ điều kiện hợp lệ ở thời điểm đọc; ẩn tự động nếu đề bị gỡ xuất bản hoặc chỉnh sửa ra ngoài phạm vi `3..5` câu luyện tập.

---

## C. Giai đoạn 3 — CHEMORA LAB (Migration `0007_chemora_lab_results`)

### C.1. Nhật ký kết quả thí nghiệm ảo (`/api/v1/student/lab-results`, chỉ `student`)

* `GET /api/v1/student/lab-results?simulation_id=` — Danh sách tối đa 50 kết quả thí nghiệm gần nhất của chính học sinh (lọc tùy chọn theo `simulation_id` thuộc danh sách 6 mô phỏng được phép: `ph_scale`, `indicator_colors`, `neutralization`, `atomic_structure`, `chemical_bonding`, `reaction_rate`) kèm `completed_simulation_ids` tổng hợp trên toàn bộ 6 mô phỏng.
* `POST /api/v1/student/lab-results` — Lưu kết quả thí nghiệm (`simulation_id`, `prediction_text?` <= 500 ký tự, `parameters_json` tối đa 15 khóa với số hữu hạn trong `[-1e6, 1e6]` / chuỗi <= 120 / boolean, `observation_note?` <= 1000 ký tự, `check_passed`). Trả `201`.
* `DELETE /api/v1/student/lab-results/:id` — Xóa nhật ký thuộc sở hữu chính học sinh (`404` nếu không thuộc quyền sở hữu).

---

## D. Giai đoạn 4 — Kết nối lớp học (Migration `0008_classes_and_assignments`)

### D.1. Quản lý lớp học & Báo cáo giáo viên (`/api/v1/admin/classes`, chỉ `admin`)

* `GET /api/v1/admin/classes?archived=active|archived|all` — Danh sách lớp thuộc giáo viên kèm `join_code`, số thành viên và số bài tập đã giao.
* `POST /api/v1/admin/classes` — Tạo lớp mới (`name`, `grade_id`, `description?`), tự sinh `join_code` 6 ký tự in hoa ngẫu nhiên an toàn.
* `GET /api/v1/admin/classes/:id` — Chi tiết lớp, danh sách thành viên và danh sách bài tập kèm thống kê tổng hợp.
* `PATCH /api/v1/admin/classes/:id` — Cập nhật thông tin hoặc lưu trữ/khôi phục lớp (`is_archived`).
* `DELETE /api/v1/admin/classes/:id/members/:studentId` — Gỡ học sinh khỏi lớp (không xóa lịch sử học/thi chung của học sinh).
* `POST /api/v1/admin/classes/:id/assignments` — Giao 1 đề đã xuất bản thuộc chính giáo viên cho lớp đang hoạt động (`exam_id`, `title?`, `instructions?`, `due_at?`).
* `DELETE /api/v1/admin/classes/:id/assignments/:assignmentId` — Xóa bài tập đã giao của chính giáo viên.
* `GET /api/v1/admin/classes/:id/assignments/:assignmentId/report` — Báo cáo từng thành viên hiện tại (`on_time | late | in_progress | pending`, điểm, nhận xét riêng). Chỉ quy kết lượt làm thực sự bắt đầu sau thời điểm giao bài thông qua bài tập đó (`started_at >= assignment.created_at`); không bao giờ lộ lịch sử làm đề trước đó hoặc ngoài lớp.
* `PATCH /api/v1/admin/classes/:id/assignments/:assignmentId/feedback/:studentId` — Ghi nhận xét riêng cho 1 thành viên trong lớp.

### D.2. Lớp học của học sinh (`/api/v1/student/classes`, chỉ `student`)

* `GET /api/v1/student/classes` — Danh sách lớp đã tham gia kèm số bài tập chưa hoàn thành.
* `POST /api/v1/student/classes/join` — Tham gia lớp bằng `{ "join_code" }` (`201` lần đầu, `200 already_joined: true` nếu đã tham gia, `409` nếu lớp đã lưu trữ). Không giới hạn kho học liệu chung.
* `GET /api/v1/student/classes/:id` — Chi tiết bài tập trong lớp đã tham gia, hạn nộp, trạng thái, điểm và nhận xét riêng của chính học sinh (không lộ bài hay nhận xét của học sinh khác).
* `POST /api/v1/student/classes/:id/assignments/:assignmentId/start` — Bắt đầu hoặc tiếp tục phiên làm bài gắn với bài tập (`exam_attempts` sau thời điểm giao bài), hoặc trả `already_submitted: true` nếu đã nộp.

---

## E. Giai đoạn 5 — Mở rộng trải nghiệm học (Migration `0009_everyday_chemistry`)

### E.1. Phân loại bài học Hóa học đời sống (`lessons.lesson_kind`)

* Mở rộng `POST /api/v1/admin/lessons`, `PUT /api/v1/admin/lessons/:id`, `GET /api/v1/admin/lessons?kind=curriculum|everyday`, `GET /api/v1/admin/lessons/:id` (chỉ `admin`):
  * Chấp nhận `lesson_kind?: "curriculum" | "everyday"` (mặc định `"curriculum"` khi tạo mới; giữ nguyên giá trị cũ nếu bỏ qua khi cập nhật; trả `400 VALIDATION_ERROR` nếu ngoài danh sách).
* Mở rộng `GET /api/v1/student/grades/:gradeId/chapters?kind=all|curriculum|everyday`, `GET /api/v1/student/lessons/:slug` và `GET /api/v1/student/dashboard` (chỉ `student`):
  * Trả thêm `lesson_kind` cho từng bài học đã xuất bản và cho phép học sinh lọc riêng chuyên mục **Hóa học đời sống** (`kind=everyday`).

### E.2. Thành tích & XP cá nhân (`/api/v1/student/achievements`, chỉ `student`)

* `GET /api/v1/student/achievements` — Chỉ đọc (không có endpoint ghi XP). Tính tất định hoàn toàn từ hoạt động thật của chính học sinh:
  * Bài học đã hoàn thành duy nhất (`lesson_progress.status = 'completed'`): **10 XP / bài**.
  * Đề thi duy nhất đã nộp ít nhất 1 lần (`exam_attempts.status = 'submitted'`, làm lại cùng đề không cộng trùng): **20 XP / đề**.
  * Câu sai đang ở trạng thái đã khắc phục (`mistake_reviews.is_resolved = true` và không bị mở lại bởi lần sai mới hơn): **5 XP / câu**.
  * Mô phỏng phòng thí nghiệm duy nhất đã lưu nhật ký (`COUNT(DISTINCT simulation_id)` trong `student_lab_results`, không phụ thuộc `check_passed` phía client): **10 XP / mô phỏng**.
  * Quy đổi cấp độ: `100 XP / cấp` (`level = floor(total_xp / 100) + 1`), trả `total_xp`, `level`, `level_title`, `xp_per_level`, `xp_in_level`, `xp_to_next_level`, `progress_percent`, `privacy_note`, `stats`, `xp_breakdown`, và 8 huy hiệu (`badges`). Không có bảng xếp hạng công khai.

### E.3. Trợ lý tra cứu học tập nội bộ (`/api/v1/student/tutor`, chỉ `student`)

* `POST /api/v1/student/tutor` — Nhận `{ "query": string (2..300 ký tự), "grade"?: 10 | 11 | 12 }`.
  * **Chặn trong lúc đang thi**: kiểm tra toàn bộ lượt `in_progress` của học sinh (kể cả `practice` và bài có giờ). Với bài có giờ quá hạn, tự động chốt điểm bằng `finalizeExpiredTimedAttemptIfNeeded`. Nếu còn bất kỳ lượt `in_progress` hợp lệ nào, trả ngay `409 ACTIVE_ATTEMPT_IN_PROGRESS` trước khi truy vấn học liệu.
  * **Xử lý cục bộ, không phải AI tạo sinh** (`mode: "local_grounded_lookup"`, `is_generative_ai: false`, không gửi dữ liệu ra dịch vụ bên ngoài):
    * Chỉ tìm kiếm tiếng Việt không dấu trên bài học đã xuất bản thuộc chương đã xuất bản (`lesson_matches`, tối đa 6 mục, trích đoạn văn bản thuần không chứa HTML) và tên chuyên đề câu sai đã nộp của chính học sinh (`mistake_topics`, tối đa 5 mục).
    * **Tuyệt đối không** truy vấn hoặc trả `answer_key_json`, `explanation_md`, nội dung câu hỏi đề thi gốc hay dữ liệu của học sinh khác.
    * Kèm `study_steps` hướng dẫn cách ôn tập theo các nguồn tìm được.



