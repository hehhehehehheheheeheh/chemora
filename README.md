# CHEMORA

Nền tảng tự học và giảng dạy Hóa học trực tuyến (lớp 10, 11, 12) theo kiến trúc **Modular Monolith**, tách biệt hoàn toàn `backend/`, `frontend/` và thư mục dữ liệu runtime `data/` ở gốc dự án.

## Mô hình 3 vai trò & không gian làm việc

Tất cả tài khoản đều đăng nhập tại một trang dùng chung (`/login`). Chỉ học sinh có thể tự đăng ký tại `/register` (khi Chủ hệ thống bật cho phép đăng ký).

| Khu vực | Đường dẫn | Vai trò | Phạm vi chức năng |
|---|---|---|---|
| Công khai | `/` | Khách chưa đăng nhập | Trang giới thiệu tối giản, đăng nhập dùng chung (`/login`), đăng ký học sinh (`/register`). Không hiển thị bài học, đề thi hay trò chơi công khai. |
| Chủ hệ thống | `/owner` | `owner` | Tổng quan hệ thống, cấp/duyệt/khóa tài khoản Admin (giáo viên), khóa/mở tài khoản học sinh, phân công chương và đề thi cũ chưa có chủ, bật/tắt tự đăng ký học sinh và xem nhật ký hệ thống. Không trực tiếp soạn bài, chấm đề hay điều khiển phòng chơi. |
| Giáo viên | `/admin` | `admin` | Bảng giảng dạy riêng: quản lý chương & bài học (gồm phân loại **Hóa học đời sống** và gắn **Kiểm tra cuối bài**), đăng lộ trình / giáo trình / đề cương (Markdown + PDF tối đa 10 MB), **Ngân hàng câu hỏi** (nhập JSON, sinh đề theo ma trận), tạo/nhập đề thi, **Quản lý lớp học & giao bài tập** (mã lớp, báo cáo, nhận xét riêng, xuất CSV tương thích Excel) và phòng trò chơi theo mã. Không có quyền quản trị tài khoản nhân sự. |
| Học sinh | `/app` | `student` | Kho học liệu chung đã xuất bản (bài học chương trình, **Hóa học đời sống**, kiểm tra cuối bài, tài liệu PDF), **Phân tích năng lực & gợi ý ôn tập**, **Phòng thí nghiệm ảo CHEMORA LAB** (6 mô phỏng tương tác, mô hình 3D 6 phân tử, Bảng tuần hoàn), **Thư viện cá nhân** (Sổ tay câu sai, Sổ tay công thức, bài học/tài liệu đã lưu), **Lớp học của tôi**, **Phòng trò chơi & Tự luyện 5 chế độ**, **Thành tích & XP riêng tư**, và **Trợ lý tra cứu nội bộ**. |

Quy tắc sở hữu dữ liệu: **Kho học chung, quyền sửa riêng** — học sinh xem mọi nội dung đã xuất bản; mỗi Admin (giáo viên) chỉ được xem bản nháp, chỉnh sửa nội dung, xem kết quả đề thi và điều khiển phòng trò chơi của chính mình.

## Học liệu, Đề thi & Phòng trò chơi

- **Lộ trình & tài liệu (`/admin/materials`, `/app/materials`)**: hỗ trợ 3 loại `roadmap` (Lộ trình học có các bước liên kết bài học), `curriculum` (Giáo trình) và `outline` (Đề cương). Hỗ trợ soạn Markdown kèm công thức Hóa học, nhập tệp `.md`/`.txt`, hoặc đính kèm tệp PDF thật (tối đa **10 MB**, kiểm tra header `%PDF-`, lưu riêng trong bảng `material_files`).
- **Đề thi (`/admin/exams`, `/app/exams`)**: hỗ trợ biên soạn trực tiếp hoặc nhập từ tệp JSON (có nút tải mẫu JSON dùng được ngay trong trình tạo đề) với 3 dạng câu hỏi `mcq`, `true_false_4` (chấm điểm theo thang 10%/25%/50%/100%), và `short_calc` (so sánh số thực có sai số). Đề đã xuất bản hoặc đã có lượt làm bài được khóa sửa để bảo toàn lịch sử; giáo viên dùng **Nhân bản thành bản nháp** để tạo phiên bản mới.
- **Phòng trò chơi theo mã & Tự luyện (`/admin/rooms`, `/app/rooms`, `/app/rooms/solo`)**: giáo viên mở phòng từ **đề luyện tập (`practice`) đã xuất bản của chính mình** có ít nhất 1 câu trắc nghiệm (`mcq`), chọn 1 trong 2 chế độ **Nhanh tay** (`speed_race`, 100–200 điểm theo tốc độ) hoặc **Đấu kiến thức** (`knowledge_duel`, 100 điểm mỗi câu đúng), cài thời gian 10–90 giây/câu. Ngoài ra học sinh có 5 chế độ tự luyện cá nhân tại `/app/rooms/solo` (cân bằng phương trình, ghép tên–công thức, đoán nguyên tố bí ẩn, tăng tốc 60 giây, ô chữ hóa học).
- **Ngân hàng câu hỏi, Sổ câu sai & Cá nhân hóa (`/admin/questions`, `/app/library`, `/app/library/mistakes`, `/app/library/formulas`, `/app/insights`)**: giáo viên quản lý kho câu hỏi riêng, nhập JSON hàng loạt và sinh đề theo ma trận 3 mức độ (Biết / Hiểu / Vận dụng); học sinh ôn lại câu sai có chấm lại độc lập (chặn xem đáp án khi câu đang nằm trong bài thi `in_progress`), lưu công thức/bài học/tài liệu và xem phân tích chuyên đề (ngưỡng chẩn đoán tối thiểu 5 câu đã chấm).
- **CHEMORA LAB (`/app/lab`)**: 6 thí nghiệm tương tác (thang pH, chất chỉ thị màu, chuẩn độ trung hòa kèm đồ thị, cấu tạo nguyên tử, liên kết hóa học, tốc độ phản ứng minh họa), mô hình phân tử 3D (6 phân tử chuẩn hình học) và Bảng tuần hoàn 118 nguyên tố.
- **Lớp học & Giao bài tập (`/admin/classes`, `/app/classes`)**: tạo lớp có mã tham gia 6 ký tự, giao đề đã xuất bản kèm hạn nộp, chỉ ghi nhận lượt làm sau thời điểm giao bài, viết nhận xét riêng cho từng học sinh và xuất báo cáo định dạng **CSV UTF-8 BOM** (`.csv`, mở trực tiếp trên Excel, có lớp bảo vệ công thức bảng tính).
- **Hóa học đời sống, Thành tích cá nhân & Trợ lý tra cứu (`/app/learn?kind=everyday`, `/app/achievements`, `/app/tutor`)**:
  - Bài học hỗ trợ phân loại **Hóa học đời sống** kèm bộ tình huống minh họa an toàn ngay trong ứng dụng.
  - **Thành tích & XP cá nhân** tính tất định chỉ từ hoạt động thật của chính học sinh, hiển thị riêng tư và không có bảng xếp hạng công khai.
  - **Trợ lý tra cứu học tập (`/app/tutor`)** là công cụ **tra cứu nội bộ, không phải AI tạo sinh**: chỉ đối chiếu bài học đã xuất bản, công thức GDPT 2018 và tên chuyên đề câu sai của chính học sinh; tự động khóa (`409`) khi học sinh đang có bài thi chưa nộp; không gửi dữ liệu người dùng ra dịch vụ bên ngoài và không phát sinh chi phí API bên thứ ba.

## Cấu trúc thư mục

- `backend/` — API Server độc lập (Node.js, Fastify, TypeScript, **SQLite `better-sqlite3`**, Drizzle ORM, Zod, Argon2id, Cloudflare R2 Presigned URL tùy chọn).
- `frontend/` — Web App độc lập (React, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, KaTeX + `mhchem`, TanStack Query).
- `data/` — Dữ liệu runtime (`chemora.db`, `chemora.db-wal`, `chemora.db-shm`, `backups/`, `tmp-uploads/`), bị chặn trong `.gitignore` (chỉ giữ `data/.gitkeep`).
- `docs/` — Tài liệu đặc tả (`chemora_api_contract.md`, `chemora_database_schema_postgresql_drizzle_orm.md`, `design_system/`).
- `.agents/` — Quy tắc cách ly phạm vi & bảo mật cho AI Agent.

## Yêu cầu môi trường

- Node.js 20+ (khuyến nghị Node 22/24 LTS).
- **Không cần PostgreSQL hay Docker** — SQLite (`better-sqlite3` chế độ WAL + FTS5) tự tạo file tại `<project-root>/data/chemora.db`.

## Nâng cấp cơ sở dữ liệu hiện có (Migration `0004` → `0009`)

Khi nâng cấp một cơ sở dữ liệu CHEMORA đang chạy (bao gồm các migration bổ sung mới `0005_learning_foundation`, `0006_personalization_quizzes`, `0007_chemora_lab_results`, `0008_classes_and_assignments`, `0009_everyday_chemistry`), **không xóa DB và không chạy lại `db:seed`**:

1. **Dừng hoàn toàn** cả backend và frontend để tránh ghi đè file SQLite đang mở.
2. **Sao lưu an toàn** thư mục `data/` (gồm `chemora.db`, `chemora.db-wal`, `chemora.db-shm` nếu có) sang vị trí dự phòng riêng.
3. Chạy lệnh áp dụng migration (Windows PowerShell):

```powershell
cd backend
npm.cmd run db:migrate
```

Tất cả các migration `0005`–`0009` đều là dạng bổ sung (additive): tạo bảng mới và thêm cột mặc định an toàn (`lessons.lesson_kind = 'curriculum'`, `questions.bank_item_id = NULL`), bảo toàn nguyên vẹn tài khoản, học liệu, tiến độ học và lịch sử điểm thi hiện có.

4. Khởi động lại backend và frontend, sau đó đăng nhập lại tại `/login`:
   - Tài khoản `super_admin` cũ tự động chuyển thành `owner` (giữ nguyên tên đăng nhập và mật khẩu).
   - Tài khoản `admin` và `teacher` cũ chuyển thành `admin` (giữ nguyên trạng thái hoạt động/khóa).
   - Tài khoản `editor` cũ chuyển thành `admin` **tạm khóa** (`pending_review = true`) và chỉ hoạt động sau khi Owner duyệt tại `/owner/users`.
   - Mọi phiên đăng nhập nhân sự cũ được thu hồi để áp dụng quyền mới; phiên học sinh, tiến độ học và lịch sử điểm thi được giữ nguyên.
   - Các chương và đề thi cũ đã xuất bản vẫn hiển thị bình thường cho học sinh nhưng để trống người phụ trách cho đến khi Owner phân công tại `/owner/assignments`.

**Hoàn tác (Rollback):** không hạ cấp trực tiếp tại chỗ trên cùng file DB đã nâng cấp. Nếu cần quay lại phiên bản cũ, hãy dừng backend/frontend, khôi phục bản sao lưu SQLite trước nâng cấp và chạy lại mã nguồn/bản build tương ứng với bản sao lưu đó.

## Khởi tạo mới hoàn toàn (Fresh DB)

Chỉ dùng bước `db:seed` khi khởi tạo mới hoàn toàn và chưa có tài khoản Chủ hệ thống (`owner`):

### 1. Backend (`backend/`)

```powershell
cd backend
Copy-Item .env.example .env
# Điền riêng trong backend/.env:
#   SEED_ADMIN_EMAIL, SEED_ADMIN_USERNAME (tùy chọn, mặc định 'admin'),
#   SEED_ADMIN_PASSWORD (12-200 ký tự), SEED_ADMIN_NAME
npm.cmd install
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

API mặc định chạy tại `http://localhost:4000`. Kiểm tra sức khỏe tại:

```text
GET http://localhost:4000/api/v1/public/health
```

Lệnh kiểm tra code backend:

```powershell
npm.cmd run typecheck
npm.cmd run build
```

### 2. Frontend (`frontend/`)

Mở cửa sổ terminal mới:

```powershell
cd frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

Giao diện mặc định chạy tại `http://localhost:5173`:
- Trang giới thiệu: `http://localhost:5173/`
- Đăng nhập dùng chung: `http://localhost:5173/login`
- Đăng ký học sinh: `http://localhost:5173/register`
- Không gian Chủ hệ thống (Owner): `http://localhost:5173/owner`
- Không gian Giáo viên (Admin): `http://localhost:5173/admin`
- Không gian Học sinh: `http://localhost:5173/app`

Lệnh kiểm tra code frontend:

```powershell
npm.cmd run typecheck
npm.cmd run build
```

## Ghi chú bảo mật

- Không commit file `.env`, khóa bí mật Cloudflare R2 hay dữ liệu trong `data/` (`*.db`, `*.db-wal`, `*.db-shm`).
- `SEED_ADMIN_PASSWORD` chỉ dùng khi chạy `npm.cmd run db:seed` để khởi tạo tài khoản Owner đầu tiên, tuyệt đối không lưu cứng trong mã nguồn.
- Khi Owner cấp tài khoản Admin mới, hãy gửi mật khẩu tạm qua kênh riêng; giáo viên đăng nhập tại `/login`, đổi mật khẩu bắt buộc rồi đăng nhập lại. Khóa tài khoản hoặc đổi mật khẩu sẽ thu hồi toàn bộ phiên hiện hành.
- Các biến `R2_*` để trống vẫn dùng đầy đủ tính năng đăng PDF học liệu (lưu trong SQLite riêng tư); chỉ endpoint `POST /api/v1/admin/media/presign` trả `503 R2_NOT_CONFIGURED` nếu chưa cấu hình R2.
