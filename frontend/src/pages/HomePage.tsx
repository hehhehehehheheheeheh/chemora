import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  FlaskConical,
  Gamepad2,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ChemFormula } from '@/components/chemistry/ChemFormula';
import { ElementIndexIcon } from '@/components/chemistry/ElementIndexIcon';
import { MoleculeViewer } from '@/components/chemistry/MoleculeViewer';
import { PeriodicTable } from '@/components/chemistry/PeriodicTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { cn } from '@/lib/utils';
import { roleHomePath, useActiveSessionRole } from '@/pages/auth/authSession';

const CURRICULUM_BARS = [
  {
    grade: 'Hóa 10',
    topic: 'Nguyên tử · Liên kết · Oxi hóa – khử',
    formula: '\\ce{H2SO4}',
    heightClass: 'h-24',
    barClass: 'from-powder-pink to-primary/80',
  },
  {
    grade: 'Hóa 11',
    topic: 'Cân bằng · Nitơ – Lưu huỳnh · Hữu cơ',
    formula: '\\ce{HNO3}',
    heightClass: 'h-32',
    barClass: 'from-primary/80 to-primary',
  },
  {
    grade: 'Hóa 12',
    topic: 'Este – Lipit · Polime · Đại cương kim loại',
    formula: '\\ce{Fe^3+}',
    heightClass: 'h-40',
    barClass: 'from-primary to-plum-ink',
  },
] as const;

const ELEMENT_TOKENS = [
  { number: '06', symbol: 'C', name: 'Carbon', mass: '12.011', tone: 'lavender' as const },
  { number: '08', symbol: 'O', name: 'Oxygen', mass: '15.999', tone: 'pink' as const },
  { number: '01', symbol: 'H', name: 'Hydrogen', mass: '1.008', tone: 'surface' as const },
  { number: '17', symbol: 'Cl', name: 'Chlorine', mass: '35.45', tone: 'grade10' as const },
] as const;

const STEPS = [
  {
    num: '01',
    title: 'Tạo tài khoản học sinh',
    description:
      'Đăng ký nhanh để mở không gian tự học riêng, lưu bài đang đọc dở và ghi nhận tiến độ từng chương.',
  },
  {
    num: '02',
    title: 'Chọn khối lớp & lộ trình',
    description:
      'Xác định chương trình Hóa học 10, 11 hoặc 12 để tiếp cận đúng bài giảng, giáo trình Markdown và đề cương PDF.',
  },
  {
    num: '03',
    title: 'Luyện đề & đấu kiến thức',
    description:
      'Làm bài kiểm tra tính giờ có chấm điểm trên máy chủ, mở lời giải sau khi nộp và tham gia phòng trò chơi bằng mã 6 ký tự.',
  },
] as const;

const FAQ_ITEMS = [
  {
    question: 'CHEMORA dành cho học sinh nào?',
    answer:
      'CHEMORA được xây dựng dành riêng cho học sinh THPT lớp 10, 11 và 12 muốn tự học Hóa học có hệ thống, củng cố nền tảng và ôn tập cho các bài kiểm tra.',
  },
  {
    question: 'Vì sao tôi cần đăng ký tài khoản trước khi học?',
    answer:
      'Tài khoản riêng giúp CHEMORA lưu lại bài học bạn đang đọc dở, đánh dấu bài đã hoàn thành, ghi nhận lịch sử làm bài thi và giữ không gian học liệu nội bộ gọn gàng theo khối lớp.',
  },
  {
    question: 'Tôi có thể học trên điện thoại không?',
    answer:
      'Có. Mô hình phân tử 3D, bảng tuần hoàn 118 nguyên tố, bài giảng công thức và phòng thi đều tương thích cho cả máy tính lẫn điện thoại mà không bị tràn màn hình.',
  },
  {
    question: 'Đáp án và lời giải bài thi hoạt động như thế nào?',
    answer:
      'Trong lúc làm bài, hệ thống giữ không gian tập trung hoàn toàn và chỉ chấm điểm trên máy chủ sau khi bạn bấm nộp bài, sau đó mới mở đáp án và lời giải chi tiết để bạn ôn lại.',
  },
  {
    question: 'Giáo viên đăng nhập ở đâu?',
    answer:
      'Giáo viên, Chủ hệ thống và học sinh sử dụng chung trang Đăng nhập. Sau khi xác thực, hệ thống tự động đưa bạn vào đúng không gian làm việc theo tài khoản.',
  },
] as const;

export function HomePage() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const activeRole = useActiveSessionRole();
  const primaryHref = activeRole ? roleHomePath(activeRole) : '/register';
  const primaryLabel =
    activeRole === 'owner'
      ? 'Vào quản trị hệ thống'
      : activeRole === 'admin'
        ? 'Vào không gian giáo viên'
        : activeRole === 'student'
          ? 'Vào không gian học tập'
          : 'Bắt đầu học ngay';

  return (
    <div className="relative">
      {/* SECTION 1: HERO (Split 12-col Asymmetric + Floating Glass 3D Lab Stage) */}
      <section className="relative overflow-x-clip border-b border-border/80 bg-rose-grid-60 pb-14 pt-8 sm:pb-20 sm:pt-12 lg:pb-24 lg:pt-14">
        {/* Soft Rose Ambient Glow Spheres (strictly brand palette) */}
        <div
          aria-hidden="true"
          className="chemora-glow-rose absolute -left-24 top-10 h-80 w-80 sm:h-96 sm:w-96"
        />
        <div
          aria-hidden="true"
          className="chemora-glow-deep absolute -right-24 bottom-4 h-72 w-72 sm:h-96 sm:w-96"
        />

        <div className="relative mx-auto grid max-w-[1440px] gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-12">
          {/* Left Hero Typography & Actions (6 cols on lg, 6/7 balanced) */}
          <div className="chemora-enter space-y-6 lg:col-span-6">
            <SystemStatusTag label="PHÒNG THÍ NGHIỆM SỐ · HÓA THPT 10–12" />

            <h1 className="font-display text-[clamp(2.4rem,1.65rem+3.1vw,4.35rem)] font-bold leading-[1.02] tracking-[-0.04em] text-ink">
              Hiểu bản chất Hóa học từ{' '}
              <span className="chemora-gradient-text pr-2 italic font-semibold">
                cấu trúc phân tử 3D
              </span>
            </h1>

            <p className="max-w-xl text-base leading-[1.72] text-ink-muted sm:text-[1.05rem]">
              Quan sát trực tiếp liên kết không gian, tra cứu bảng tuần hoàn 118 nguyên tố và ôn
              luyện chuyên đề chuẩn chương trình THPT trong không gian kính hồng dịu mắt.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild variant="pulse" size="lg">
                <Link to={primaryHref}>
                  <span>{primaryLabel}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#bang-tuan-hoan">Mở bảng tuần hoàn 118</a>
              </Button>
            </div>

            {/* Monospaced Telemetry Strip */}
            <dl className="grid grid-cols-3 gap-2 pt-2 sm:gap-3.5">
              <div className="chemora-glass min-w-0 rounded-[1.25rem] px-2.5 py-2.5 sm:px-4 sm:py-3">
                <dt className="font-mono text-base font-bold tracking-tight text-ink tabular-nums sm:text-xl">
                  118
                </dt>
                <dd className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted sm:text-[10px] sm:tracking-[0.12em]">
                  Nguyên tố IUPAC
                </dd>
              </div>
              <div className="chemora-glass min-w-0 rounded-[1.25rem] px-2.5 py-2.5 sm:px-4 sm:py-3">
                <dt className="whitespace-nowrap font-mono text-[15px] font-bold tracking-tighter text-ink tabular-nums sm:text-xl sm:tracking-tight">
                  10–12
                </dt>
                <dd className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted sm:text-[10px] sm:tracking-[0.12em]">
                  Khối lớp THPT
                </dd>
              </div>
              <div className="chemora-glass min-w-0 rounded-[1.25rem] px-2.5 py-2.5 sm:px-4 sm:py-3">
                <dt className="font-mono text-base font-bold tracking-tight text-primary sm:text-xl">
                  3D
                </dt>
                <dd className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted sm:text-[10px] sm:tracking-[0.12em]">
                  Cầu–que 360°
                </dd>
              </div>
            </dl>
          </div>

          {/* Right Interactive 3D Molecular Glass Stage (6 cols on lg) */}
          <div className="chemora-enter relative lg:col-span-6">
            {/* Floating Chemistry Telemetry Badges (placed cleanly outside drag target) */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="chemora-glass chemora-float inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-ink">
                <FlaskConical className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
                <span className="font-mono text-[11px] font-semibold tracking-wide">
                  VSEPR · 109.5° / 104.5°
                </span>
              </div>

              <div className="chemora-float-delayed inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white-rose shadow-[0_8px_20px_-4px_rgba(185,54,112,0.5)]">
                <Sparkles className="h-3 w-3" strokeWidth={2} />
                <span>Tương tác 360°</span>
              </div>
            </div>

            <MoleculeViewer initialMolecule="ethanol" />
          </div>
        </div>
      </section>

      {/* SECTION 2: BENTO GRID FEATURES (4-Column Desktop Architecture) */}
      <section
        id="gioi-thieu"
        className="scroll-mt-24 border-b border-border/80 bg-bg py-16 lg:py-24"
      >
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-3">
              <SystemStatusTag label="KIẾN TRÚC HỌC LIỆU · BENTO LAB" />
              <h2 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink sm:text-[2.6rem] sm:leading-[1.05]">
                Không gian học Hóa học được thiết kế như phòng thí nghiệm hiện đại
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-ink-muted sm:text-base">
              Kết hợp trực quan phân tử, lý thuyết chuẩn công thức KaTeX và hệ thống đề thi chấm
              điểm trên máy chủ theo mô hình 3 vai trò rõ ràng.
            </p>
          </div>

          {/* 4-Column Desktop Bento Grid */}
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[minmax(196px,auto)]">
            {/* Large 2x2 Bento Card: Curriculum Visualization */}
            <article className="chemora-glass chemora-card-lift chemora-noise flex flex-col justify-between rounded-[2rem] p-6 sm:p-8 md:col-span-2 lg:row-span-2">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/70 bg-surface-pastel text-primary">
                    <BookOpen className="h-5 w-5" strokeWidth={1.7} />
                  </span>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                    CHƯƠNG TRÌNH THPT · 03 KHỐI
                  </span>
                </div>

                <h3 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-[1.75rem]">
                  Học có hệ thống theo từng chương &amp; lộ trình PDF
                </h3>
                <p className="max-w-lg text-sm leading-relaxed text-ink-muted">
                  Lý thuyết lớp 10, 11, 12 phân tách mạch lạc theo chuyên đề, đi kèm giáo trình, đề
                  cương tải PDF và thanh đo tiến độ dạng ống đong phòng thí nghiệm.
                </p>
              </div>

              {/* Internal Graduated Curriculum Bars Visualization */}
              <div className="mt-7 rounded-[1.5rem] border border-powder-pink/55 bg-white/80 p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-ink-muted">
                  <span>Phân tầng chuyên đề</span>
                  <span>Lớp 10 → 12</span>
                </div>
                <div className="grid grid-cols-3 items-end gap-3 sm:gap-4">
                  {CURRICULUM_BARS.map((bar) => (
                    <div key={bar.grade} className="flex flex-col gap-2">
                      <div className="flex h-44 items-end rounded-2xl border border-border bg-bg p-2">
                        <div
                          className={cn(
                            'relative flex w-full flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-t p-2.5 text-white-rose transition-transform duration-300',
                            bar.heightClass,
                            bar.barClass,
                          )}
                        >
                          <span className="font-mono text-[10px] font-semibold opacity-90">
                            <ChemFormula formula={bar.formula} />
                          </span>
                          <span className="font-display text-xs font-bold sm:text-sm">
                            {bar.grade}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] leading-snug text-ink-muted">{bar.topic}</p>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            {/* Tall 1x2 Bento Card: Chemical Token Swatches & Formula Precision */}
            <article className="chemora-glass chemora-card-lift flex flex-col justify-between rounded-[2rem] p-6 lg:col-span-1 lg:row-span-2">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/70 bg-surface-pink text-primary">
                    <Layers className="h-5 w-5" strokeWidth={1.7} />
                  </span>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                    MHCHEM · TOKENS
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold tracking-[-0.03em] text-ink">
                  Công thức &amp; ký hiệu nguyên tố sắc nét
                </h3>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Mọi phương trình hóa học được hiển thị chuẩn mực với KaTeX + mhchem, giúp học
                  sinh đọc nhanh mà không sai chỉ số.
                </p>
              </div>

              {/* Element Swatches Stack */}
              <div className="mt-5 space-y-2.5">
                {ELEMENT_TOKENS.map((el) => (
                  <div
                    key={el.symbol}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-white/85 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <ElementIndexIcon
                        index={el.number}
                        symbol={el.symbol}
                        tone={el.tone}
                        className="h-10 w-10 rounded-[11px]"
                      />
                      <div>
                        <p className="font-display text-sm font-bold text-ink">{el.name}</p>
                        <p className="font-mono text-[10px] text-ink-muted">Z = {el.number}</p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-ink-muted tabular-nums">
                      {el.mass} u
                    </span>
                  </div>
                ))}

                <div className="rounded-2xl border border-powder-pink/65 bg-surface-pastel/60 px-3.5 py-2.5 text-center text-xs text-ink">
                  <ChemFormula formula="\ce{C2H5OH + 3O2 -> 2CO2 + 3H2O}" />
                </div>
              </div>
            </article>

            {/* Accent Solid Deep Rose Bento Card (Noise Texture + High Contrast) */}
            <article className="chemora-noise chemora-noise-strong chemora-card-lift flex flex-col justify-between rounded-[2rem] border border-primary bg-primary p-6 text-white-rose shadow-[0_18px_40px_-14px_rgba(185,54,112,0.5)] lg:col-span-1">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white-rose/25 bg-white-rose/15 text-white-rose">
                    <ClipboardCheck className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-pastel-pink">
                    SERVER-SIDE
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold tracking-[-0.03em] text-white-rose">
                  Phòng thi tập trung &amp; chấm điểm máy chủ
                </h3>
                <p className="text-sm leading-relaxed text-white-rose/85">
                  Hỗ trợ trắc nghiệm, Đúng/Sai 4 ý và trả lời ngắn. Đáp án cùng lời giải chi tiết
                  chỉ mở sau khi bạn nộp bài.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-1.5 pt-2">
                <span className="rounded-full border border-white-rose/25 bg-white-rose/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider">
                  MCQ
                </span>
                <span className="rounded-full border border-white-rose/25 bg-white-rose/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider">
                  ĐÚNG / SAI 4 Ý
                </span>
                <span className="rounded-full border border-white-rose/25 bg-white-rose/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider">
                  TÍNH TOÁN
                </span>
              </div>
            </article>

            {/* Glass Bento Card: Live Game Rooms */}
            <article className="chemora-glass chemora-card-lift flex flex-col justify-between rounded-[2rem] p-6 lg:col-span-1">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-powder-pink/70 bg-surface-pastel text-primary">
                    <Gamepad2 className="h-5 w-5" strokeWidth={1.7} />
                  </span>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                    MÃ PHÒNG 6 KÝ TỰ
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold tracking-[-0.03em] text-ink">
                  Phòng trò chơi trực tiếp cùng lớp
                </h3>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Tham gia nhanh bằng mã 6 ký tự do giáo viên tạo, thi đấu theo hai chế độ Nhanh tay
                  hoặc Đấu kiến thức.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-border bg-white/80 px-3.5 py-2.5 font-mono text-xs text-ink">
                <span className="text-ink-muted">CHẾ ĐỘ</span>
                <span className="font-semibold text-primary">10s – 90s / câu</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE 118-ELEMENT PERIODIC TABLE CONSOLE */}
      <section
        id="bang-tuan-hoan"
        className="scroll-mt-24 border-b border-border/80 bg-white/55 py-16 lg:py-24"
      >
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-2.5">
              <SystemStatusTag label="BẢNG TRA CỨU TƯƠNG TÁC · 18 NHÓM · F-BLOCK" />
              <h2 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink sm:text-[2.45rem]">
                Bảng tuần hoàn 118 nguyên tố
              </h2>
              <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
                Đủ 18 nhóm chính – phụ và 2 hàng họ Lantan, Actini. Tìm theo tên tiếng Việt, ký hiệu
                hoặc số hiệu nguyên tử và nhấp vào từng ô để khám phá cấu hình electron.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="lavender" className="font-mono text-[11px]">
                10 họ nguyên tố
              </Badge>
              <Badge variant="outline" className="font-mono text-[11px]">
                Điều hướng phím mũi tên
              </Badge>
            </div>
          </div>

          <PeriodicTable />
        </div>
      </section>

      {/* SECTION 4: CONTRAST METHODOLOGY SECTION (Rounded High-Radius Pastel Pink Lab) */}
      <section
        id="cach-hoc"
        className="scroll-mt-24 px-3 py-10 sm:px-6 lg:px-10 lg:py-16"
      >
        <div className="chemora-noise mx-auto max-w-[1440px] rounded-[2.25rem] border border-powder-pink/75 bg-pastel-pink/80 p-6 sm:rounded-[3.25rem] sm:p-10 lg:p-14">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            {/* Left: Numbered Methodology List (7 cols) */}
            <div className="space-y-8 lg:col-span-7">
              <div className="space-y-3">
                <SystemStatusTag label="PHƯƠNG PHÁP · 03 BƯỚC KHỞI ĐỘNG" />
                <h2 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink sm:text-[2.5rem] sm:leading-[1.06]">
                  Cách học trực quan trên CHEMORA
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-ink-body sm:text-base">
                  Ba bước gọn gàng để kết nối trực quan mô hình không gian với lộ trình bài giảng và
                  đề luyện tập chuẩn Hóa học THPT.
                </p>
              </div>

              <ol className="space-y-4">
                {STEPS.map((step) => (
                  <li
                    key={step.num}
                    className="chemora-glass-strong chemora-card-lift flex items-start gap-4 rounded-[1.75rem] p-5 sm:gap-5 sm:p-6"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-plum-ink/20 bg-white-rose font-mono text-sm font-bold text-primary tabular-nums">
                      {step.num}
                    </span>
                    <div className="space-y-1">
                      <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                        {step.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-ink-muted">{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Right: Circular Molecular Orbital Showcase + Glass Overlay Card (5 cols) */}
            <div className="relative flex flex-col items-center lg:col-span-5">
              <div className="relative flex aspect-square w-full max-w-[360px] items-center justify-center rounded-full border border-powder-pink/80 bg-white-rose/75 p-6 shadow-[var(--shadow-card)]">
                {/* Geometric Benzene & Electron Orbital SVG Emblem */}
                <svg
                  viewBox="0 0 320 320"
                  className="h-full w-full text-plum-ink"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="chemoraOrbitalGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#B93670" stopOpacity="0.18" />
                      <stop offset="65%" stopColor="#E8A6C6" stopOpacity="0.1" />
                      <stop offset="100%" stopColor="#FFF9FB" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="160" cy="160" r="144" fill="url(#chemoraOrbitalGlow)" />
                  <circle
                    cx="160"
                    cy="160"
                    r="128"
                    fill="none"
                    stroke="#70234A"
                    strokeOpacity="0.16"
                    strokeDasharray="4 6"
                    strokeWidth="1.5"
                  />
                  <ellipse
                    cx="160"
                    cy="160"
                    rx="116"
                    ry="46"
                    transform="rotate(-30 160 160)"
                    fill="none"
                    stroke="#B93670"
                    strokeOpacity="0.35"
                    strokeWidth="1.5"
                  />
                  <ellipse
                    cx="160"
                    cy="160"
                    rx="116"
                    ry="46"
                    transform="rotate(30 160 160)"
                    fill="none"
                    stroke="#70234A"
                    strokeOpacity="0.28"
                    strokeWidth="1.5"
                  />
                  <ellipse
                    cx="160"
                    cy="160"
                    rx="116"
                    ry="46"
                    transform="rotate(90 160 160)"
                    fill="none"
                    stroke="#B93670"
                    strokeOpacity="0.25"
                    strokeWidth="1.5"
                  />
                  {/* Central Benzene Ring */}
                  <polygon
                    points="160,104 208.5,132 208.5,188 160,216 111.5,188 111.5,132"
                    fill="#FCE4EF"
                    fillOpacity="0.85"
                    stroke="#70234A"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx="160"
                    cy="160"
                    r="30"
                    fill="none"
                    stroke="#B93670"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                  {/* Orbiting electrons */}
                  <circle cx="160" cy="104" r="6" fill="#B93670" />
                  <circle cx="208.5" cy="188" r="6" fill="#70234A" />
                  <circle cx="111.5" cy="188" r="6" fill="#B93670" />
                  <circle cx="260" cy="102" r="5" fill="#B93670" />
                  <circle cx="62" cy="218" r="5" fill="#70234A" />
                </svg>
              </div>

              {/* Glass Overlay Summary Card (real architecture note, no fake testimonial) */}
              <div className="chemora-glass-strong -mt-12 w-full max-w-[380px] rounded-[1.75rem] p-5">
                <div className="flex items-center gap-2 text-primary">
                  <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                    KHO HỌC CHUNG · QUYỀN SỬA RIÊNG
                  </span>
                </div>
                <p className="mt-2 font-display text-sm font-semibold leading-snug text-ink">
                  Một tài khoản duy nhất dẫn thẳng đến đúng không gian Học sinh, Giáo viên hoặc Chủ
                  hệ thống.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="grade10">Học sinh · /app</Badge>
                  <Badge variant="lavender">Giáo viên · /admin</Badge>
                  <Badge variant="pink">Chủ hệ thống · /owner</Badge>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: FAQ */}
      <section id="faq" className="scroll-mt-24 bg-bg pb-18 pt-10 lg:pb-24 lg:pt-14">
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          <div className="flex flex-col items-center text-center">
            <SystemStatusTag label="GIẢI ĐÁP NHANH · FAQ" />
            <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.04em] text-ink sm:text-[2.35rem]">
              Câu hỏi thường gặp
            </h2>
            <p className="mt-2 max-w-xl text-sm text-ink-muted sm:text-base">
              Những thông tin cơ bản trước khi bạn mở tài khoản học tập hoặc giảng dạy trên CHEMORA.
            </p>
          </div>

          <div className="chemora-glass-strong mt-9 divide-y divide-border overflow-hidden rounded-[2rem]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `faq-panel-${idx}`;
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="flex min-h-[62px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-surface-pastel/45 sm:px-7 sm:py-5"
                  >
                    <span className="flex items-center gap-3.5">
                      <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-display text-sm font-semibold text-ink sm:text-base">
                        {item.question}
                      </span>
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200',
                        isOpen && 'rotate-180 text-primary',
                      )}
                      strokeWidth={1.8}
                    />
                  </button>
                  {isOpen ? (
                    <div
                      id={panelId}
                      className="px-5 pb-5 pl-12 text-sm leading-[1.72] text-ink-body sm:px-7 sm:pb-6 sm:pl-14"
                    >
                      {item.answer}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
