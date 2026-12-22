# CHEMORA — DESIGN SYSTEM (QUIET LAB EDITORIAL)

> **Tài liệu quy chuẩn giao diện chính thức cho CHEMORA.**  
> Định hướng: **Phương án A — Quiet Lab Editorial** (lấy cảm hứng từ sổ tay phòng thí nghiệm hiện đại, màu chỉ thị phenolphthalein hồng phớt và sắc tím nhạt lavender).  
> Mọi component trong `frontend/` phải tuân thủ nghiêm ngặt các token và quy tắc dưới đây để giữ tính nhất quán và loại bỏ hoàn toàn phong cách AI-slop đại trà.

---

## 1. Triết lý & Nguyên tắc cốt lõi

1. **Quy tắc phân bổ 85 – 10 – 5:**
   * **85%** nền sáng (`--bg`, `--surface`) để học sinh đọc lý thuyết và làm đề 50 phút không mỏi mắt.
   * **10%** mảng pastel phẳng (`--surface-lavender`, `--surface-pink`) dùng cho khối định nghĩa, ghi nhớ, mẹo giải nhanh và badge phân loại.
   * **5%** màu nhấn `--primary` (`#5B4B92`) chỉ dành cho hành động chính (CTA), trạng thái active và thanh tiến độ.
2. **Phẳng có cấu trúc (Flat Structured Depth):**
   * Tối đa 2 lớp độ sâu: nền trang → thẻ trắng viền mảnh `1px solid var(--border)`.
   * Hạn chế đổ bóng dày và không lồng thẻ trong thẻ kèm hiệu ứng kính mờ (`backdrop-blur`) nhiều tầng.
3. **Bản sắc Hóa học tiết chế:**
   * Dùng lưới chấm mảnh (`dot-grid` độ mờ 3–4%) phía sau khung sơ đồ tư duy hoặc hero.
   * Icon chương học lấy cảm hứng từ **ô nguyên tố bảng tuần hoàn** (số thứ tự góc trên trái, ký hiệu 2 chữ cái ở giữa, ví dụ `01 / Ng`, `02 / Lk`).
   * Thanh tiến độ bài học tối giản dạng vạch chia ống đong.
4. **Quy tắc chống AI-slop:**
   * **Cấm** dùng nền gradient tím–hồng loang lớn và các đốm sáng mờ (*glowing blobs*).
   * **Cấm** dùng emoji làm icon tiêu đề; sử dụng đồng nhất `lucide-react` (`strokeWidth={1.6}`).

---

## 2. Hệ thống màu sắc & CSS Tokens (`frontend/src/styles/tokens.css`)

```css
:root {
  /* Bề mặt & Viền */
  --bg: #fcfbfd;
  --surface: #ffffff;
  --surface-lavender: #f2eefa;
  --surface-pink: #fdf0f4;
  --border: #e7e1ef;
  --border-strong: #d3c9e3;

  /* Chữ */
  --ink: #1f1b2e;
  --ink-muted: #5c566e;

  /* Màu thương hiệu */
  --primary: #5b4b92;
  --primary-hover: #493b78;
  --primary-foreground: #ffffff;
  --accent-pink: #c95f88;

  /* Nhận diện khối lớp */
  --grade-10-bg: #eef5f8;
  --grade-10-fg: #2c596e;
  --grade-11-bg: #f2eefa;
  --grade-11-fg: #4d3c7a;
  --grade-12-bg: #fdf0f4;
  --grade-12-fg: #8a3559;

  /* Ngữ nghĩa bài thi & chấm điểm */
  --success: #1f7a5a;
  --success-bg: #ecf7f2;
  --danger: #b83b4a;
  --danger-bg: #fdf0f2;
  --warning: #9a6316;
  --warning-bg: #fef7eb;

  /* Hình khối & Đổ bóng */
  --radius-card: 16px;
  --radius-control: 10px;
  --radius-badge: 999px;
  --shadow-soft: 0 2px 10px rgba(31, 27, 46, 0.04);

  /* Typography */
  --font-sans: "Be Vietnam Pro", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
}
```

### Quy ước tương phản (Accessibility)
* Chữ chính `--ink` trên `--bg`, `--surface`, `--surface-lavender`, `--surface-pink` phải đạt độ tương phản tối thiểu **7:1**.
* Chữ phụ `--ink-muted` chỉ dùng cho metadata, chú thích, breadcrumb; đảm bảo tối thiểu **4.5:1**.
* Màu Đúng (`--success`) / Sai (`--danger`) chỉ lộ ra ở màn hình kết quả sau khi học sinh đã nộp bài.

---

## 3. Hệ chữ (Typography) & Công thức Hóa học

| Vai trò | Font | Trọng lượng | Cỡ chữ | Ghi chú |
|---|---|---|---|---|
| **H1 (Tiêu đề trang)** | Be Vietnam Pro | `700` | `2rem – 2.5rem` (mobile: `1.65rem`) | `letter-spacing: -0.02em`, `line-height: 1.2` |
| **H2 (Mục lớn / Tên chương)** | Be Vietnam Pro | `600` | `1.5rem` | `letter-spacing: -0.015em` |
| **H3 (Tiêu đề thẻ / Bài học)** | Be Vietnam Pro | `600` | `1.125rem` | `line-height: 1.35` |
| **Body (Lý thuyết / Đề bài)** | Be Vietnam Pro | `400` | `1rem` (`16px`) | `line-height: 1.7` (dễ đọc bài dài) |
| **Số liệu / Đồng hồ / Mã đề** | JetBrains Mono | `500` | `0.875rem – 1rem` | Bật `font-variant-numeric: tabular-nums` |
| **Công thức Hóa học** | KaTeX + `mhchem` | Mặc định | `1.06em` | Khoảng thở dọc tối thiểu `12px` với phương trình đứng riêng |

---

## 4. Quy chuẩn tùy biến `shadcn/ui`

* **Button:**
  * `default` (Primary): nền `--primary`, chữ trắng, hover `--primary-hover`, bo góc `--radius-control` (`10px`).
  * `secondary`: nền `--surface-lavender`, chữ `--ink`, viền `1px solid var(--border)`.
  * `outline`: nền `--surface`, viền `1px solid var(--border-strong)`, chữ `--ink`.
* **Card:**
  * Nền `--surface`, viền `1px solid var(--border)`, bo góc `--radius-card` (`16px`), đổ bóng rất nhẹ `--shadow-soft` (hoặc không bóng ở bảng CMS).
* **Input / Select / Textarea:**
  * Bo góc `10px`, viền `--border-strong`, khi focus dùng viền `--primary` + `ring-2 ring-[#5b4b92]/15` (không dùng ring đen mặc định).
* **Badge khối lớp:**
  * `Hóa 10`: nền `--grade-10-bg`, chữ `--grade-10-fg`.
  * `Hóa 11`: nền `--grade-11-bg`, chữ `--grade-11-fg`.
  * `Hóa 12`: nền `--grade-12-bg`, chữ `--grade-12-fg`.

---

## 5. Nhịp điệu bố cục theo 4 khu vực chính

| Khu vực | Bố cục & Chiều rộng tối đa | Mức dùng Pastel | Đặc điểm nổi bật |
|---|---|---|---|
| **1. Trang chủ & Học liệu (10–11–12)** | Editorial thoáng + lưới Bento truy cập nhanh (`max-w-7xl`) | Vừa phải | Thanh tìm kiếm nổi bật, 3 thẻ khối lớp dùng mã màu riêng, thẻ bài học có ô nguyên tố đánh số chương |
| **2. Phòng thi & Luyện tập** | *Focus Mode* (`max-w-[760px]`), ẩn sidebar khi đang làm bài | Tối thiểu | Phiếu trả lời gọn bên cạnh (desktop) hoặc drawer (mobile), đồng hồ `tabular-nums`, công thức Hóa rộng rãi |
| **3. 5 Game Hóa học** | Không gian chơi tập trung (`max-w-5xl`) | Cao hơn | Giữ cùng hệ màu nhưng tăng tương phản nút chọn và phản hồi vi chuyển động ngắn (`150ms – 220ms`) |
| **4. Quản trị giáo viên (CMS)** | *Workbench* phẳng, mật độ thông tin cao (`w-full`, sidebar `240px`) | Rất thấp | Bảng dữ liệu viền mảnh, thanh lọc nhanh theo lớp/chương/độ khó, khung soạn thảo KaTeX chia đôi (nhập liệu / xem trước) |

---

## 6. Responsive & Breakpoints

* **Mobile (`< 640px`):** 1 cột, padding ngang `16px`, thanh chuyển câu hỏi trong phòng thi dạng bottom-sheet, nút bấm tối thiểu cao `44px` (chuẩn chạm tay).
* **Tablet (`640px – 1024px`):** 2 cột cho thẻ bài học/video, thu gọn sidebar thành drawer.
* **Desktop (`> 1024px`):** 3–4 cột cho lưới học liệu, hiển thị đầy đủ sidebar điều hướng chương ở trang học bài và CMS giáo viên.

---

## 7. Cấu trúc áp dụng nhanh trong `frontend/src/components/chemistry/`

* `ChemFormula.tsx`: Render công thức KaTeX + `mhchem` (hỗ trợ cả inline `\ce{H2SO4}` và block phương trình có nút sao chép/cân bằng).
* `ElementIndexIcon.tsx`: Ô vuông nhỏ bo góc `10px` mô phỏng ô nguyên tố cho từng chương học (số chương + ký hiệu 2 chữ cái).
* `LabCallout.tsx`: Khối ghi chú 3 biến thể (`lavender` cho Định nghĩa/Ghi nhớ, `pink` cho Mẹo giải nhanh/Lưu ý dễ sai, `warning` cho Cảnh báo điều kiện phản ứng).