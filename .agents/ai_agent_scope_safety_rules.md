# CHEMORA — QUY TẮC LÀM VIỆC & CÁCH LY PHẠM VI CHO AI AGENT

Tài liệu này bắt buộc mọi AI Coding Agent (Antigravity, Codex, Cursor, Claude Code...) tuân thủ khi chỉnh sửa dự án **CHEMORA**.

## 1. Cách ly thư mục & dữ liệu
* **CẤM** đọc, sửa, xóa hoặc ghi đè bất kỳ file thực tế nào trong thư mục `data/` (`data/chemora.db`, `data/chemora.db-wal`, `data/chemora.db-shm`, `data/backups/`, `data/tmp-uploads/`).
* Không tự ý tạo file `.db` hoặc lưu file upload vào trong `backend/` hay `frontend/public/`. Cơ sở dữ liệu SQLite (`better-sqlite3`) bắt buộc đặt ở `<project-root>/data/chemora.db`.
* Không commit `.env`, secret key Cloudflare R2, hay mật khẩu/session vào Git.

## 2. Tuân thủ kiến trúc tách biệt
* `backend/` (Node.js + Fastify + TypeScript + Drizzle ORM) và `frontend/` (React + TypeScript + Vite + Tailwind + shadcn/ui) là **hai ứng dụng độc lập**, mỗi bên giữ `package.json` riêng.
* Giao tiếp duy nhất qua REST API `/api/v1/...` đúng theo `docs/API_CONTRACT.md`.
* Mọi thay đổi ở Backend ảnh hưởng đến request/response **bắt buộc** cập nhật `docs/API_CONTRACT.md` trước hoặc trong cùng lần chỉnh sửa.

## 3. An toàn bảo mật & Đáp án
* **Tuyệt đối không** trả `answer_key_json` hoặc `explanation_md` trong bất kỳ endpoint `/api/v1/public/*` nào trước khi học sinh đã nộp bài (`status === 'submitted'`).
* **Không** thực hiện chấm điểm đề thi ở phía Frontend.
* Mọi endpoint dưới `/api/v1/admin/*` (trừ `auth/login`) phải đi qua middleware xác thực Session + kiểm tra RBAC.

## 4. Quy chuẩn giao diện (Frontend)
* Tuân thủ nghiêm ngặt **Phương án A — Quiet Lab Editorial** trong `docs/DESIGN_SYSTEM.md`.
* Không dùng gradient tím–hồng loang lớn, không dùng glowing blobs, không dùng emoji làm icon tiêu đề.
* Dùng `ChemFormula` (KaTeX + `mhchem`) cho mọi công thức và phương trình Hóa học.