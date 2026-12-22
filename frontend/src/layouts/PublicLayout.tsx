import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Atom, BookOpen, LogIn, Menu, X } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { ChemoraMark } from '@/components/chemistry/ChemoraMark';
import { Button } from '@/components/ui/button';
import { SystemStatusTag } from '@/components/ui/system-status-tag';
import { roleHomePath, useActiveSessionRole } from '@/pages/auth/authSession';

const WORKSPACE_LABELS = {
  owner: 'Vào quản trị hệ thống',
  admin: 'Vào không gian giáo viên',
  student: 'Vào không gian học tập',
} as const;

const PUBLIC_NAV_LINKS = [
  { href: '#gioi-thieu', label: 'Giới thiệu' },
  { href: '#bang-tuan-hoan', label: 'Bảng tuần hoàn' },
  { href: '#cach-hoc', label: 'Cách học' },
  { href: '#faq', label: 'FAQ' },
] as const;

export function PublicLayout() {
  const activeRole = useActiveSessionRole();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const openBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        openBtnRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    openBtnRef.current?.focus();
  };

  const footerCtaHref = activeRole ? roleHomePath(activeRole) : '/register';
  const footerCtaLabel = activeRole ? WORKSPACE_LABELS[activeRole] : 'Tạo tài khoản học sinh';

  return (
    <div className="min-h-dvh bg-bg-viewport bg-rose-grid-60 p-2 text-ink sm:p-4 lg:p-5">
      <a href="#noi-dung-chinh" className="skip-link">
        Chuyển tới nội dung chính
      </a>

      {/* Floating Shell Container (max-width 1600px, high hardware radius) */}
      <div className="chemora-shell mx-auto flex min-h-[calc(100dvh-1rem)] w-full flex-col sm:min-h-[calc(100dvh-2rem)] lg:min-h-[calc(100dvh-2.5rem)]">
        {/* Sticky Floating Glass Navigation */}
        <header className="sticky top-0 z-30 px-4 pt-4 sm:px-7 sm:pt-5 lg:px-10">
          <div className="chemora-glass-strong mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 rounded-full px-3 sm:px-4">
            <Link
              to="/"
              className="group flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-opacity hover:opacity-90"
            >
              <ChemoraMark size="sm" variant="solid" className="group-hover:scale-105" />
              <div className="flex flex-col leading-none">
                <span className="font-display text-sm font-bold tracking-[-0.03em] text-ink sm:text-base">
                  CHEMORA
                </span>
                <span className="hidden whitespace-nowrap font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-ink-muted sm:block">
                  ROSE GLASS LAB
                </span>
              </div>
            </Link>

            {/* Center Pill Navigation */}
            <nav
              className="hidden items-center gap-1 rounded-full border border-powder-pink/55 bg-white-rose/70 p-1 text-xs font-semibold text-ink-muted backdrop-blur-md md:flex lg:text-sm"
              aria-label="Điều hướng chính"
            >
              {PUBLIC_NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-full px-3.5 py-1.5 transition-colors duration-150 hover:bg-surface-pastel/90 hover:text-primary"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            {/* Right Status + Actions */}
            <div className="flex items-center gap-2">
              <SystemStatusTag
                label="HÓA 10·11·12"
                className="hidden xl:inline-flex"
              />

              {activeRole ? (
                <Button asChild size="sm" variant="default">
                  <Link to={roleHomePath(activeRole)}>{WORKSPACE_LABELS[activeRole]}</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                    <Link to="/login">Đăng nhập</Link>
                  </Button>
                  <Button asChild size="sm" variant="default">
                    <Link to="/register">Bắt đầu học</Link>
                  </Button>
                </>
              )}

              <button
                ref={openBtnRef}
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Mở menu điều hướng"
                aria-expanded={mobileMenuOpen}
                aria-controls="public-mobile-nav"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-strong/80 bg-white/85 text-ink transition-colors hover:bg-surface-pastel md:hidden"
              >
                <Menu className="h-5 w-5" strokeWidth={1.7} />
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Glass Drawer */}
        {mobileMenuOpen ? (
          <div
            id="public-mobile-nav"
            className="fixed inset-0 z-50 md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng"
          >
            <div
              className="fixed inset-0 bg-plum-ink/30 backdrop-blur-xs"
              onClick={closeMobileMenu}
              aria-hidden="true"
            />
            <div className="chemora-glass-strong fixed inset-y-3 right-3 flex w-[300px] max-w-[86dvw] flex-col rounded-[2rem] p-5">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <ChemoraMark size="sm" variant="solid" />
                  <span className="font-display text-base font-bold tracking-tight text-ink">
                    CHEMORA
                  </span>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={closeMobileMenu}
                  aria-label="Đóng menu"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-strong/70 bg-white/80 text-ink hover:bg-surface-pastel"
                >
                  <X className="h-5 w-5" strokeWidth={1.7} />
                </button>
              </div>

              <div className="mt-4">
                <SystemStatusTag label="HÓA HỌC THPT · 10–12" />
              </div>

              <nav className="mt-4 flex flex-col gap-1.5" aria-label="Điều hướng di động">
                {PUBLIC_NAV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center rounded-full px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-pastel hover:text-primary"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <div className="mt-auto space-y-2.5 border-t border-border pt-4">
                {activeRole ? (
                  <Button asChild className="w-full">
                    <Link to={roleHomePath(activeRole)} onClick={() => setMobileMenuOpen(false)}>
                      {WORKSPACE_LABELS[activeRole]}
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="pulse" className="w-full">
                      <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                        Bắt đầu học
                      </Link>
                    </Button>
                    <Button asChild variant="outline" className="w-full">
                      <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                        Đăng nhập
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : null}

        <main id="noi-dung-chinh" tabIndex={-1} className="flex-1 focus:outline-none">
          <Outlet />
        </main>

        {/* Architectural Plum Ink Footer with Massive CHEMORA Watermark */}
        <footer className="chemora-noise chemora-noise-strong relative overflow-hidden rounded-t-[2rem] bg-plum-ink text-white-rose sm:rounded-t-[3rem]">
          {/* Subtle ambient radial glow inside footer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-deep-rose/30 blur-[100px]"
          />

          <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-14 sm:px-8 sm:pt-18 lg:px-12 lg:pt-20">
            {/* Watermark + CTA */}
            <div className="relative flex flex-col items-center text-center">
              <p
                aria-hidden="true"
                className="pointer-events-none select-none font-display text-[clamp(3.6rem,12.5vw,9.5rem)] font-bold leading-[0.82] tracking-[-0.06em] text-white-rose/[0.07]"
              >
                CHEMORA
              </p>

              <div className="-mt-4 flex flex-col items-center sm:-mt-8">
                <SystemStatusTag label="SẴN SÀNG TRẢI NGHIỆM · THPT" tone="plum" />
                <h2 className="mt-4 max-w-2xl font-display text-2xl font-bold tracking-[-0.03em] text-white-rose sm:text-4xl">
                  Bắt đầu hành trình học Hóa học trực quan cùng CHEMORA
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-white-rose/75 sm:text-base">
                  Mở không gian học tập theo khối lớp 10–12, lộ trình PDF, đề thi chấm điểm máy chủ
                  và phòng trò chơi theo mã.
                </p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    to={footerCtaHref}
                    className="chemora-cta-slide inline-flex min-h-[52px] items-center gap-2.5 rounded-full bg-primary px-8 py-3.5 font-display text-sm font-bold text-white-rose shadow-[0_14px_34px_-6px_rgba(185,54,112,0.55)] transition-transform duration-200 hover:scale-[1.03] sm:text-base"
                  >
                    <span>{footerCtaLabel}</span>
                    <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                  </Link>

                  {!activeRole ? (
                    <Link
                      to="/login"
                      className="inline-flex min-h-[52px] items-center gap-2 rounded-full border border-pastel-pink/35 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white-rose backdrop-blur-md transition-colors hover:border-pastel-pink/70 hover:bg-white/12"
                    >
                      <span>Tôi đã có tài khoản</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>

            {/* 3-Column Footer Metadata */}
            <div className="mt-14 grid gap-8 border-t border-white-rose/12 pt-8 md:grid-cols-3 md:items-center">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <ChemoraMark size="sm" variant="plum" />
                  <span className="font-display text-base font-bold tracking-[-0.03em] text-white-rose">
                    CHEMORA
                  </span>
                </div>
                <p className="max-w-xs text-xs leading-relaxed text-white-rose/70">
                  Nền tảng tự học và giảng dạy Hóa học THPT với mô hình phân tử 3D, bảng tuần hoàn
                  118 nguyên tố và hệ thống luyện đề chuẩn xác.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-white-rose/80 md:justify-center">
                <a href="#gioi-thieu" className="transition-colors hover:text-pastel-pink">
                  Giới thiệu
                </a>
                <a href="#bang-tuan-hoan" className="transition-colors hover:text-pastel-pink">
                  Bảng tuần hoàn
                </a>
                <a href="#cach-hoc" className="transition-colors hover:text-pastel-pink">
                  Cách học
                </a>
                <a href="#faq" className="transition-colors hover:text-pastel-pink">
                  FAQ
                </a>
                <Link to="/login" className="transition-colors hover:text-pastel-pink">
                  Đăng nhập
                </Link>
              </div>

              <div className="flex flex-col items-start gap-3 md:items-end">
                <div className="flex items-center gap-2">
                  <a
                    href="#bang-tuan-hoan"
                    aria-label="Đi tới bảng tuần hoàn 118 nguyên tố"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white-rose/25 text-white-rose/80 transition-colors hover:border-pastel-pink hover:bg-white/10 hover:text-white-rose"
                  >
                    <Atom className="h-4 w-4" strokeWidth={1.7} />
                  </a>
                  <a
                    href="#gioi-thieu"
                    aria-label="Khám phá kiến trúc học liệu"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white-rose/25 text-white-rose/80 transition-colors hover:border-pastel-pink hover:bg-white/10 hover:text-white-rose"
                  >
                    <BookOpen className="h-4 w-4" strokeWidth={1.7} />
                  </a>
                  <Link
                    to="/login"
                    aria-label="Đăng nhập hệ thống CHEMORA"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white-rose/25 text-white-rose/80 transition-colors hover:border-pastel-pink hover:bg-white/10 hover:text-white-rose"
                  >
                    <LogIn className="h-4 w-4" strokeWidth={1.7} />
                  </Link>
                </div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white-rose/55">
                  CHEMORA · THPT 10–12 · KATEX + MHCHEM
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
