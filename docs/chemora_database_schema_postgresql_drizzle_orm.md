# CHEMORA — DATABASE SCHEMA (SQLite `better-sqlite3` + Drizzle ORM)

> **Hệ quản trị:** SQLite (`better-sqlite3` với `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON`, `PRAGMA busy_timeout = 5000`, và **FTS5** cho tìm kiếm toàn văn tiếng Việt).
>
> **Vị trí file DB:** `<project-root>/data/chemora.db` (neo theo `DB_PATH`, bị chặn trong `.gitignore`).
>
> **ORM:** Drizzle ORM (`drizzle-orm/sqlite-core`, code-first, quản lý migration bằng Git tại `backend/src/db/migrations/`).
>
> **Nguyên tắc bảo mật cốt lõi:** Mọi đáp án (`answer_key_json`, `explanation_md`) được tách biệt rõ khỏi payload công khai. Backend chỉ trả đáp án sau khi học sinh đã hoàn tất và nộp phiên làm bài (`exam_attempts`).

---

## 1. Sơ đồ quan hệ tổng thể

```text
teachers (RBAC: owner | admin) ──< teacher_sessions
    ├──< chapters / lessons / questions / exams (instructor_id nullable cho dữ liệu cũ)
    ├──< materials ──< material_files (PDF riêng tư <= 10 MiB)
    ├──< game_rooms ──< game_room_players / game_room_answers
    └──< system_audit_logs

students (Auth) ──< student_sessions
    ├──< lesson_progress >── lessons
    ├──< exam_attempts ──< attempt_answers
    ├──< game_room_players / game_room_answers
    └──< game_sessions (bảng cũ giữ tương thích)

grades (10/11/12) ──< chapters ──< lessons ──< videos (R2 / YouTube)
                                     │
                                     └──< questions (5 loại: mcq, true_false_4, short_calc, essay, matching)
                                              │
exams (luyện tập / kiểm tra / THPT) ──< exam_questions >──┘
  │
  └──< exam_attempts (gắn student_id, draft_answers_json, is_overtime) ──< attempt_answers

site_settings (ví dụ: allow_student_registration)
```

---

## 2. Chi tiết các bảng chính

### 2.1. Quản trị Giáo viên & Bảo mật (RBAC)

#### `teachers`
| Cột | Kiểu dữ liệu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | `uuid` | `PK, defaultRandom()` | |
| `email` | `varchar(255)` | `UNIQUE, NOT NULL` | |
| `username` | `text` | `UNIQUE, nullable` | Tên đăng nhập chữ thường (3–30 ký tự), tương thích ngược bản ghi cũ |
| `password_hash` | `text` | `NOT NULL` | Băm bằng **Argon2id** |
| `full_name` | `varchar(120)` | `NOT NULL` | |
| `role` | `text` | `NOT NULL, default 'admin', CHECK (role IN ('owner','admin'))` | `'owner' \| 'admin'` (migration 0004 chuyển `super_admin -> owner`, `admin/teacher -> admin`, `editor -> admin` khóa chờ duyệt) |
| `is_active` | `integer (boolean)` | `NOT NULL, default 1` | Khóa tài khoản khi cần |
| `must_change_password` | `integer (boolean)` | `NOT NULL, default 0` | Bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên cho tài khoản cấp mới |
| `pending_review` | `integer (boolean)` | `NOT NULL, default 0` | Đánh dấu cựu `editor` chờ Owner duyệt trước khi hoạt động |
| `created_at` | `integer (timestamp_ms)` | `NOT NULL` | |

#### `teacher_sessions`
| Cột | Kiểu dữ liệu (SQLite) | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | `text` | `PK` | SHA-256 hash của session token ngẫu nhiên |
| `teacher_id` | `text` | `FK -> teachers.id ON DELETE CASCADE` | |
| `ip_address` | `text` | `nullable` | Ghi nhận để rate-limit / audit |
| `user_agent` | `text` | `nullable` | |
| `expires_at` | `integer (timestamp_ms)` | `NOT NULL` | index để dọn phiên hết hạn |
| `created_at` | `integer (timestamp_ms)` | `NOT NULL` | |

#### `students` (Tài khoản học sinh bắt buộc đăng ký)
| Cột | Kiểu dữ liệu (SQLite) | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | `text` | `PK (UUID)` | |
| `email` | `text` | `UNIQUE, NOT NULL` | |
| `username` | `text` | `UNIQUE, nullable` | Tên đăng nhập chữ thường (3–30 ký tự), bắt buộc khi đăng ký mới |
| `password_hash` | `text` | `NOT NULL` | Băm bằng **Argon2id** |
| `full_name` | `text` | `NOT NULL` | |
| `grade_id` | `integer` | `FK -> grades.id, nullable` | Khối lớp `10 \| 11 \| 12` |
| `learning_goal` | `text` | `nullable` | Mục tiêu tự học |
| `is_active` | `integer (boolean)` | `NOT NULL, default 1` | |
| `created_at` | `integer (timestamp_ms)` | `NOT NULL` | |

#### `student_sessions`
| Cột | Kiểu dữ liệu (SQLite) | Ràng buộc | Ghi chú |
|---|---|---|---|
| `id` | `text` | `PK` | SHA-256 hash của session token học sinh |
| `student_id` | `text` | `FK -> students.id ON DELETE CASCADE` | |
| `ip_address` | `text` | `nullable` | |
| `user_agent` | `text` | `nullable` | |
| `expires_at` | `integer (timestamp_ms)` | `NOT NULL` | index `idx_student_sessions_expires_at` |
| `created_at` | `integer (timestamp_ms)` | `NOT NULL` | |

#### `lesson_progress`
| Cột | Kiểu dữ liệu (SQLite) | Ràng buộc | Ghi chú |
|---|---|---|---|
| `student_id` | `text` | `FK -> students.id ON DELETE CASCADE` | |
| `lesson_id` | `text` | `FK -> lessons.id ON DELETE CASCADE` | |
| `status` | `text` | `NOT NULL, default 'in_progress'` | `'in_progress' \| 'completed'` |
| `last_viewed_at` | `integer (timestamp_ms)` | `NOT NULL` | |
| `completed_at` | `integer (timestamp_ms)` | `nullable` | |
| `PK (student_id, lesson_id)` | | | |

---

### 2.2. Học liệu Hóa 10, 11, 12 & Thư viện Video

#### `grades`
* `id` (`smallint PK`: `10`, `11`, `12`)
* `name` (`varchar(50)`): `"Hóa học 10"`, `"Hóa học 11"`, `"Hóa học 12"`
* `slug` (`varchar(50) UNIQUE`): `"hoa-10"`, `"hoa-11"`, `"hoa-12"`
* `color_token` (`varchar(32)`): `"grade-10" | "grade-11" | "grade-12"`

#### `chapters`
* `id` (`text PK UUID`)
* `grade_id` (`integer FK -> grades.id`)
* `instructor_id` (`text FK -> teachers.id ON DELETE SET NULL, nullable`) — giáo viên phụ trách (`NULL` với dữ liệu cũ chờ Owner phân công)
* `order_index` (`integer NOT NULL`)
* `symbol` (`text`): ký hiệu kiểu ô nguyên tố (ví dụ `"Ng"`, `"Lk"`, `"Pu"`)
* `title` (`text NOT NULL`)
* `slug` (`text UNIQUE NOT NULL`)
* `description` (`text`)
* `is_published` (`integer boolean default 0`)

#### `lessons`
* `id` (`text PK UUID`)
* `chapter_id` (`text FK -> chapters.id ON DELETE CASCADE`)
* `instructor_id` (`text FK -> teachers.id ON DELETE SET NULL, nullable`) — giáo viên phụ trách (`NULL` với dữ liệu cũ chờ Owner phân công)
* `order_index` (`integer NOT NULL`)
* `title` (`text NOT NULL`)
* `slug` (`varchar(255) UNIQUE NOT NULL`)
* `summary` (`text`)
* `content_md` (`text NOT NULL`): Nội dung lý thuyết Markdown + cú pháp KaTeX/mhchem (`\ce{...}`)
* `mindmap_url` (`text nullable`): Đường dẫn ảnh/SVG sơ đồ tư duy trên **Cloudflare R2**
* `estimated_minutes` (`smallint default 15`)
* `is_published` (`boolean default false`)
* `updated_by` (`uuid FK -> teachers.id`)
* `updated_at` (`timestamptz defaultNow()`)

#### `videos`
* `id` (`uuid PK`)
* `grade_id` (`smallint FK -> grades.id`)
* `chapter_id` (`uuid FK -> chapters.id nullable`)
* `lesson_id` (`uuid FK -> lessons.id nullable`)
* `title` (`varchar(255) NOT NULL`)
* `source_type` (`varchar(24) NOT NULL`): `'youtube_unlisted' | 'r2_mp4' | 'hls_stream'`
* `source_url` (`text NOT NULL`)
* `thumbnail_url` (`text nullable`)
* `duration_seconds` (`integer default 0`)
* `is_published` (`boolean default false`)
* `created_at` (`timestamptz defaultNow()`)

---

### 2.3. Ngân hàng câu hỏi đa định dạng (Tách biệt đáp án)

#### `questions`
| Cột | Kiểu dữ liệu | Ghi chú |
|---|---|---|
| `id` | `uuid PK` | |
| `grade_id` | `smallint FK` | `10 \| 11 \| 12` |
| `chapter_id` | `text FK nullable` | Phục vụ lọc câu hỏi cho Game & Tạo đề |
| `lesson_id` | `text FK nullable` | |
| `instructor_id` | `text FK -> teachers.id ON DELETE SET NULL, nullable` | Giáo viên tạo câu hỏi (`NULL` với dữ liệu cũ chờ phân công) |
| `type` | `varchar(24) NOT NULL` | `'mcq' \| 'true_false_4' \| 'short_calc' \| 'essay' \| 'matching'` |
| `difficulty` | `varchar(16) NOT NULL` | `'easy' \| 'medium' \| 'hard' \| 'expert'` |
| `content_json` | `jsonb NOT NULL` | **Công khai:** Đề bài, hình ảnh, các lựa chọn A/B/C/D (không có đáp án) |
| `answer_key_json` | `jsonb NOT NULL` | **Bảo mật:** Chỉ Backend đọc khi chấm điểm |
| `explanation_md` | `text` | Lời giải chi tiết (chỉ trả sau khi nộp bài) |
| `tags` | `text[]` | Ví dụ: `['este', 'thuy-phan', 'tinh-toan']` |
| `is_published` | `boolean default true` | |
| `created_at` | `timestamptz defaultNow()` | |

#### Mẫu JSON cho `content_json` và `answer_key_json`

**1. Trắc nghiệm nhiều lựa chọn (`mcq`):**
```json
// content_json (trả về client)
{
  "prompt_md": "Cho phản ứng: $\\ce{Fe + H2SO4 (loãng) -> FeSO4 + H2}$. Sản phẩm khí thu được là gì?",
  "options": [
    { "id": "A", "text_md": "$\\ce{SO2}$" },
    { "id": "B", "text_md": "$\\ce{H2}$" },
    { "id": "C", "text_md": "$\\ce{H2S}$" },
    { "id": "D", "text_md": "$\\ce{O2}$" }
  ]
}

// answer_key_json (chỉ server đọc)
{ "correct_option": "B" }
```

**2. Đúng / Sai 4 ý (`true_false_4` — chuẩn GDPT mới):**
```json
// content_json
{
  "prompt_md": "Cho dung dịch $\\ce{CH3COOH}$ $0,1\\text{ M}$. Xét tính đúng/sai của các nhận định sau:",
  "statements": [
    { "id": "a", "text_md": "Là một acid yếu." },
    { "id": "b", "text_md": "Làm quỳ tím chuyển sang màu xanh." },
    { "id": "c", "text_md": "Tác dụng được với $\\ce{Na2CO3}$." },
    { "id": "d", "text_md": "Phân li hoàn toàn trong nước." }
  ]
}

// answer_key_json
{ "answers": { "a": true, "b": false, "c": true, "d": false } }
```

**3. Trả lời ngắn / Tính toán (`short_calc`):**
```json
// content_json
{
  "prompt_md": "Hòa tan hoàn toàn $5,6\\text{ g}$ $\\ce{Fe}$ bằng dung dịch $\\ce{HCl}$ dư. Thể tích khí $\\ce{H2}$ (đkc) thu được là bao nhiêu lít?",
  "unit": "lít"
}

// answer_key_json
{ "expected_value": 2.479, "tolerance": 0.05 }
```

---

### 2.4. Hệ thống Ôn thi & Chấm điểm ẩn danh

#### `exams`
* `id` (`text PK UUID`)
* `grade_id` (`integer FK`)
* `chapter_id` (`text FK nullable`)
* `instructor_id` (`text FK -> teachers.id ON DELETE SET NULL, nullable`) — giáo viên tạo đề (`NULL` với dữ liệu cũ chờ Owner phân công)
* `category` (`text`): `'practice' | 'chapter_test' | 'semester' | 'thpt_mock'`
* `title` (`text NOT NULL`)
* `duration_minutes` (`integer NOT NULL default 45`)
* `total_points` (`real default 10.0`)
* `shuffle_questions` (`integer boolean default 1` giữ nguyên ở mức cột SQLite để tránh rebuild bảng khi nâng cấp 0004; API tạo đề mới ghi tường minh mặc định `false`)
* `is_published` (`integer boolean default 0`)

#### `exam_questions`
* `exam_id` (`uuid FK -> exams.id ON DELETE CASCADE`)
* `question_id` (`uuid FK -> questions.id ON DELETE RESTRICT`)
* `order_index` (`smallint NOT NULL`)
* `points` (`numeric(5,2) NOT NULL default 0.25`)
* `PK (exam_id, question_id)`

#### `exam_attempts` (Phiên làm bài gắn tài khoản học sinh)
* `id` (`text PK UUID`)
* `exam_id` (`text FK -> exams.id`)
* `student_id` (`text FK -> students.id ON DELETE CASCADE, nullable` để tương thích migration bổ sung; bắt buộc trên mọi phiên tạo qua `/api/v1/student/*`)
* `student_name` (`text nullable`) — tên hiển thị tại thời điểm làm bài
* `status` (`text`): `'in_progress' | 'submitted'`
* `score` (`real nullable`)
* `max_score` (`real NOT NULL`)
* `correct_count` (`integer default 0`)
* `draft_answers_json` (`text JSON nullable`) — bản nháp bài làm lưu định kỳ trên máy chủ trước hạn
* `is_overtime` (`integer boolean NOT NULL default 0`) — đánh dấu bài tự chốt sau khi quá hạn
* `started_at` (`integer timestamp_ms NOT NULL`)
* `expires_at` (`integer timestamp_ms NOT NULL`)
* `submitted_at` (`integer timestamp_ms nullable`)

#### `attempt_answers`
* `attempt_id` (`uuid FK -> exam_attempts.id ON DELETE CASCADE`)
* `question_id` (`uuid FK -> questions.id`)
* `submitted_answer_json` (`jsonb`)
* `is_correct` (`boolean nullable`)
* `earned_points` (`numeric(5,2) default 0`)
* `PK (attempt_id, question_id)`

---

### 2.5. Lộ trình/Học liệu, Phòng trò chơi theo mã, Nhật ký & Cấu hình hệ thống

#### `materials` & `material_files`
* `materials`: `id`, `instructor_id` (`FK -> teachers.id ON DELETE CASCADE`), `kind` (`'roadmap' | 'curriculum' | 'outline'`), `grade_id` (`FK -> grades.id`), `title`, `summary`, `body_md`, `roadmap_steps_json`, `pdf_filename`, `pdf_size_bytes`, `is_published`, `created_at`, `updated_at`.
* `material_files`: `material_id` (`PK, FK -> materials.id ON DELETE CASCADE`), `mime_type` (`'application/pdf'`; API trả về dưới trường `content_type`), `content` (`blob`, tối đa 10 MiB, tách riêng khỏi danh sách để tránh đọc byte thừa), `updated_at`.

#### `game_rooms`, `game_room_players`, `game_room_answers`
* `game_rooms`: `id`, `join_code` (`UNIQUE`, 6 ký tự in hoa), `host_id` (`FK -> teachers.id ON DELETE CASCADE`), `source_exam_id` (`FK -> exams.id ON DELETE SET NULL`), `question_ids_json` (bộ ID câu hỏi `mcq` cố định từ lúc mở phòng), `title`, `mode` (`'speed_race' | 'knowledge_duel'`), `question_time_seconds` (`10–90`), `status` (`'waiting' | 'playing' | 'finished'`), `current_question_index`, `question_started_at`, `question_deadline_at`, `started_at`, `finished_at`, `created_at`.
* `game_room_players`: `PK (room_id, student_id)`, `display_name`, `score`, `correct_count`, `joined_at`.
* `game_room_answers`: `PK (room_id, student_id, question_index)`, `question_id` (`FK -> questions.id`), `selected_option`, `is_correct`, `points_earned`, `answered_at`.

#### `system_audit_logs`
* `id`, `actor_id` (`FK -> teachers.id ON DELETE SET NULL`), `actor_username`, `action`, `target_kind`, `target_id`, `summary`, `created_at`.

#### `games` & `game_sessions` (giữ tương thích dữ liệu cũ)
* Giữ nguyên cấu trúc lịch sử từ migration `0000`–`0003`, không xóa bảng khi nâng cấp.

#### `site_settings`
* `key` (`text PK`): ví dụ `'allow_student_registration'` (`{ "enabled": true | false }`)
* `value_json` (`text JSON NOT NULL`)
* `updated_by` (`text FK -> teachers.id nullable`)
* `updated_at` (`integer timestamp_ms NOT NULL`)

---

## 3. Chỉ mục (Indexes) & Tìm kiếm toàn văn (FTS5)

* `CREATE INDEX idx_teacher_sessions_expires_at ON teacher_sessions (expires_at);`
* `CREATE INDEX idx_lessons_chapter_pub ON lessons (chapter_id, is_published, order_index);`
* `CREATE INDEX idx_lessons_title ON lessons (title);`
* `CREATE INDEX idx_questions_filter ON questions (grade_id, chapter_id, type, difficulty) WHERE is_published = 1;`
* `CREATE INDEX idx_attempts_exam_status ON exam_attempts (exam_id, status, submitted_at);`
* Bảng ảo **`lessons_fts`** (`USING fts5(title, summary, content_md, content='lessons', content_rowid='rowid', tokenize='unicode61')`) kèm 3 trigger đồng bộ tự động (`lessons_fts_ai`, `lessons_fts_ad`, `lessons_fts_au`).