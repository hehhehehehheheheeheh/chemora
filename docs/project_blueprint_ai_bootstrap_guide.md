# PROJECT BLUEPRINT & AI BOOTSTRAP GUIDE

> **Hướng dẫn sử dụng:** Điền thông tin vào mục **[1. Thông tin dự án]** bên dưới, sau đó đưa file này cho AI Coding Agent kèm lệnh: *"Hãy đọc kỹ file `PROJECT_BLUEPRINT.md` và thực hiện khởi tạo toàn bộ cấu trúc cũng như xây dựng hệ thống theo đúng các quy tắc trong tài liệu này."*

---

## 1. Thông tin dự án (Người dùng tự điền)

- **Tên dự án:** `[TÊN_DỰ_ÁN - ví dụ: survey-portal]`
- **Mô tả ngắn:** `[MÔ_TẢ_NGHIỆP_VỤ - ví dụ: Hệ thống quản lý khảo sát và báo cáo nội bộ]`
- **Các tính năng cốt lõi (MVP):**
  1. `[Tính năng 1 - ví dụ: Đăng nhập / phân quyền Admin & User]`
  2. `[Tính năng 2 - ví dụ: CRUD quản lý danh sách hạng mục]`
  3. `[Tính năng 3 - ví dụ: Thống kê và xuất dữ liệu]`
- **Yêu cầu bổ sung (nếu có):** `[Ví dụ: Hỗ trợ upload ảnh, giao diện tối giản, đa ngôn ngữ...]`

---

## 2. Nguyên tắc kiến trúc bắt buộc (CRITICAL RULES)

AI Agent **BẮT BUỘC** tuân thủ các nguyên tắc sau trong suốt quá trình khởi tạo và lập trình:

1. **Tách biệt hoàn toàn (Decoupled Monorepo):**
   - `backend/` và `frontend/` là hai ứng dụng độc lập, có `package.json`, `.env` và tiến trình chạy riêng.
   - **KHÔNG** dùng chung một `package.json` ở thư mục gốc cho dependencies của cả hai bên.
   - Giao tiếp duy nhất giữa Frontend và Backend là **REST API (JSON)** với tiền tố `/api/v1/...`.
2. **Dữ liệu tách khỏi mã nguồn:**
   - Thư mục `data/` nằm ở **thư mục gốc (root)** của dự án, chứa file SQLite (`app.db`), `uploads/` và `backups/`.
   - Tuyệt đối không đặt file `.db` bên trong `backend/` hoặc `frontend/public/`.
3. **Phân lớp Backend (4-Layer Module Architecture):**
   - Chia code theo từng tính năng trong `backend/src/modules/<feature>/`.
   - Luồng dữ liệu một chiều: `routes` → `controller` → `service` → `repository`.
   - **Cấm** viết câu lệnh SQL trong `routes`, `controller` hoặc `service`. Chỉ `repository` được phép tương tác với `better-sqlite3`.
4. **Chuẩn hóa phản hồi API:**
   - Thành công: `{ "data": ..., "meta": { ... } }`
   - Lỗi: `{ "error": { "code": "ERROR_CODE", "message": "Mô tả lỗi rõ ràng" } }`

---

## 3. Cây thư mục chuẩn cần khởi tạo

```text
<project-root>/
├── data/                         # Dữ liệu runtime (ngoài Git & web root)
│   ├── .gitkeep                  # Giữ thư mục rỗng trong Git
│   ├── uploads/                  # File tải lên (kèm .gitkeep)
│   └── backups/                  # Bản sao lưu DB (kèm .gitkeep)
│
├── backend/                      # API Server độc lập (Node.js + ESM + better-sqlite3)
│   ├── src/
│   │   ├── config/
│   │   │   └── env.js            # Đọc .env & neo đường dẫn DB_PATH theo ROOT_DIR
│   │   ├── db/
│   │   │   ├── index.js          # Khởi tạo kết nối better-sqlite3 (WAL + FK ON)
│   │   │   ├── schema.sql        # Định nghĩa bảng ban đầu
│   │   │   └── migrate.js        # Script chạy migration tự động khi khởi động
│   │   ├── middlewares/
│   │   │   ├── errorHandler.js   # Bắt lỗi tập trung, trả JSON chuẩn
│   │   │   └── validate.js       # Middleware validate request (dùng Zod)
│   │   ├── modules/
│   │   │   └── health/           # Module mẫu kiểm tra trạng thái hệ thống
│   │   │       ├── health.routes.js
│   │   │       └── health.controller.js
│   │   ├── app.js                # Cấu hình Express/Fastify, CORS, JSON parser, routes
│   │   └── server.js             # Khởi chạy HTTP server & graceful shutdown
│   ├── .env.example
│   └── package.json
│
├── frontend/                     # Giao diện Web độc lập (React + Vite)
│   ├── src/
│   │   ├── api/
│   │   │   └── httpClient.js     # Cấu hình fetch/axios tập trung, baseURL, bắt lỗi 401/500
│   │   ├── components/           # UI components dùng chung (Button, Modal, Input...)
│   │   ├── features/             # Chia theo từng tính năng tương ứng với API
│   │   ├── pages/                # Các trang chính
│   │   ├── styles/               # CSS/Tailwind & Design tokens
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
│
├── docs/
│   ├── API_CONTRACT.md           # Tài liệu đặc tả toàn bộ endpoint, payload, mã lỗi
│   ├── DESIGN.md                 # Luồng màn hình & kiến trúc UI
│   └── DESIGN_SYSTEM.md          # Màu sắc, typography, spacing
│
├── .agents/
│   └── rules.md                  # Quy tắc cách ly phạm vi cho AI Agent
├── .gitignore
└── README.md
```

---

## 4. Yêu cầu kỹ thuật chi tiết cho từng phần

### 4.1. Backend (`backend/`)
- **Stack:** Node.js (ES Modules `"type": "module"`), Express (hoặc Fastify), `better-sqlite3`, `zod`, `cors`, `dotenv`.
- **Cấu hình đường dẫn (`backend/src/config/env.js`):**
  - Tính `ROOT_DIR = path.resolve(__dirname, '../../..')`.
  - Quy đổi `DB_PATH` và `UPLOAD_DIR` bằng `path.resolve(ROOT_DIR, process.env.DB_PATH || 'data/app.db')` để đảm bảo chạy lệnh từ bất kỳ thư mục nào vẫn trỏ đúng về `<project-root>/data/`.
- **Cấu hình SQLite (`backend/src/db/index.js`):**
  - Tự động tạo thư mục cha nếu chưa tồn tại (`fs.mkdirSync(..., { recursive: true })`).
  - Bật bắt buộc: `db.pragma('journal_mode = WAL')` và `db.pragma('foreign_keys = ON')`.
- **Health Check:** Phải có sẵn endpoint `GET /api/v1/health` trả về `{ "data": { "status": "ok", "timestamp": "..." } }`.

### 4.2. Frontend (`frontend/`)
- **Stack:** React + Vite (khuyến nghị Tailwind CSS).
- **Biến môi trường (`frontend/.env.example`):**
  - `VITE_API_BASE_URL=http://localhost:4000/api/v1` (khi dev) và `/api/v1` (khi deploy cùng domain qua Nginx).
- **API Client (`frontend/src/api/httpClient.js`):**
  - Mọi lời gọi API từ `features/` đều phải đi qua `httpClient.js`.
  - Không hardcode URL `http://localhost:4000` rải rác trong các component.

### 4.3. Git & Bảo mật (`.gitignore` & `.agents/rules.md`)
- File `.gitignore` ở root **bắt buộc** chặn:
  ```gitignore
  node_modules/
  .env
  .env.local
  frontend/dist/
  data/*
  !data/.gitkeep
  data/uploads/*
  !data/uploads/.gitkeep
  data/backups/*
  !data/backups/.gitkeep
  *.db
  *.db-wal
  *.db-shm
  ```
- File `.agents/rules.md` phải ghi rõ:
  - Cấm AI đọc, sửa hoặc xóa trực tiếp các file dữ liệu thực trong `data/`.
  - Khi sửa Backend, không tự ý thay đổi cấu trúc UI Frontend trừ khi cập nhật theo `docs/API_CONTRACT.md`.
  - Mọi thay đổi về API phải được cập nhật vào `docs/API_CONTRACT.md` trước hoặc ngay khi code.

---

## 5. Quy trình thực thi cho AI Agent (Step-by-Step)

Hãy thực hiện lần lượt theo đúng 5 bước sau, báo cáo ngắn gọn sau khi hoàn thành mỗi bước:

1. **Bước 1 — Chốt tài liệu thiết kế:**
   - Dựa vào mục **[1. Thông tin dự án]**, viết đầy đủ `docs/API_CONTRACT.md` (liệt kê toàn bộ endpoint, request/response JSON, mã lỗi) và `docs/DESIGN.md`.
2. **Bước 2 — Khởi tạo khung thư mục & file cấu hình gốc:**
   - Tạo toàn bộ cây thư mục, `data/.gitkeep`, `.gitignore`, `.agents/rules.md` và `README.md` (gồm hướng dẫn chạy dev & cấu hình Nginx mẫu để deploy VPS).
3. **Bước 3 — Xây dựng Backend:**
   - Khởi tạo `backend/package.json`, cài đặt dependencies, viết `env.js`, `db/index.js`, `schema.sql`, middlewares và toàn bộ các modules nghiệp vụ theo mô hình 4 lớp.
   - Chạy thử server và xác nhận `GET /api/v1/health` hoạt động ổn định, file `data/app.db` được tạo đúng tại thư mục gốc.
4. **Bước 4 — Xây dựng Frontend:**
   - Khởi tạo `frontend/` với Vite + React, thiết lập `httpClient.js`, xây dựng các `features/` và `pages/` kết nối đầy đủ với API Backend.
5. **Bước 5 — Kiểm thử tích hợp:**
   - Chạy song song cả Backend và Frontend, kiểm tra luồng dữ liệu End-to-End (tạo, đọc, sửa, xóa) và xác nhận không có lỗi CORS hay lỗi console.