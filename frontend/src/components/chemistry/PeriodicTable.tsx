import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  ELEMENTS,
  ELEMENT_FAMILIES,
  ELEMENT_FAMILY_MAP,
  searchElements,
  type ChemicalElement,
  type ElementFamilyId,
} from './elements';

export interface PeriodicTableProps {
  className?: string;
}

const DEFAULT_ELEMENT_NUMBER = 8; // Oxygen (Oxi)

const GROUP_HEADERS: readonly { col: number; num: string; roman: string }[] = [
  { col: 1, num: '1', roman: 'IA' },
  { col: 2, num: '2', roman: 'IIA' },
  { col: 3, num: '3', roman: 'IIIB' },
  { col: 4, num: '4', roman: 'IVB' },
  { col: 5, num: '5', roman: 'VB' },
  { col: 6, num: '6', roman: 'VIB' },
  { col: 7, num: '7', roman: 'VIIB' },
  { col: 8, num: '8', roman: 'VIIIB' },
  { col: 9, num: '9', roman: 'VIIIB' },
  { col: 10, num: '10', roman: 'VIIIB' },
  { col: 11, num: '11', roman: 'IB' },
  { col: 12, num: '12', roman: 'IIB' },
  { col: 13, num: '13', roman: 'IIIA' },
  { col: 14, num: '14', roman: 'IVA' },
  { col: 15, num: '15', roman: 'VA' },
  { col: 16, num: '16', roman: 'VIA' },
  { col: 17, num: '17', roman: 'VIIA' },
  { col: 18, num: '18', roman: 'VIIIA' },
];

const ELEMENTS_BY_NUMBER = new Map<number, ChemicalElement>(
  ELEMENTS.map((el) => [el.number, el]),
);

const ELEMENTS_BY_COORD = new Map<string, ChemicalElement>(
  ELEMENTS.map((el) => [`${el.gridRow},${el.gridCol}`, el]),
);

const GRID_ROWS = [1, 2, 3, 4, 5, 6, 7, 9, 10] as const;

function findNextElement(
  current: ChemicalElement,
  direction: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown',
): ChemicalElement | null {
  const { gridRow, gridCol } = current;

  if (direction === 'ArrowRight') {
    for (let col = gridCol + 1; col <= 18; col += 1) {
      const candidate = ELEMENTS_BY_COORD.get(`${gridRow},${col}`);
      if (candidate) return candidate;
    }
    const rowIdx = GRID_ROWS.indexOf(gridRow as (typeof GRID_ROWS)[number]);
    for (let r = rowIdx + 1; r < GRID_ROWS.length; r += 1) {
      const targetRow = GRID_ROWS[r];
      for (let col = 1; col <= 18; col += 1) {
        const candidate = ELEMENTS_BY_COORD.get(`${targetRow},${col}`);
        if (candidate) return candidate;
      }
    }
    return null;
  }

  if (direction === 'ArrowLeft') {
    for (let col = gridCol - 1; col >= 1; col -= 1) {
      const candidate = ELEMENTS_BY_COORD.get(`${gridRow},${col}`);
      if (candidate) return candidate;
    }
    const rowIdx = GRID_ROWS.indexOf(gridRow as (typeof GRID_ROWS)[number]);
    for (let r = rowIdx - 1; r >= 0; r -= 1) {
      const targetRow = GRID_ROWS[r];
      for (let col = 18; col >= 1; col -= 1) {
        const candidate = ELEMENTS_BY_COORD.get(`${targetRow},${col}`);
        if (candidate) return candidate;
      }
    }
    return null;
  }

  const rowIdx = GRID_ROWS.indexOf(gridRow as (typeof GRID_ROWS)[number]);
  const step = direction === 'ArrowDown' ? 1 : -1;

  // First try exact column in subsequent/previous rows
  for (let r = rowIdx + step; r >= 0 && r < GRID_ROWS.length; r += step) {
    const candidate = ELEMENTS_BY_COORD.get(`${GRID_ROWS[r]},${gridCol}`);
    if (candidate) return candidate;
  }

  // Fallback: nearest element in the immediately adjacent populated row
  const adjacentRow = GRID_ROWS[rowIdx + step];
  if (adjacentRow !== undefined) {
    let best: ChemicalElement | null = null;
    let bestDist = Infinity;
    for (let col = 1; col <= 18; col += 1) {
      const candidate = ELEMENTS_BY_COORD.get(`${adjacentRow},${col}`);
      if (candidate) {
        const dist = Math.abs(col - gridCol);
        if (dist < bestDist) {
          bestDist = dist;
          best = candidate;
        }
      }
    }
    return best;
  }

  return null;
}

export function PeriodicTable({ className }: PeriodicTableProps) {
  const searchInputId = useId();
  const [query, setQuery] = useState('');
  const [activeFamily, setActiveFamily] = useState<ElementFamilyId | 'all'>('all');
  const [pinnedNumber, setPinnedNumber] = useState<number>(DEFAULT_ELEMENT_NUMBER);
  const [hoveredNumber, setHoveredNumber] = useState<number | null>(null);

  const cellRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map());
  const isInitialRender = useRef(true);

  const matchedElements = useMemo(
    () => searchElements(ELEMENTS, query, activeFamily),
    [query, activeFamily],
  );

  const matchedNumbers = useMemo(
    () => new Set(matchedElements.map((el) => el.number)),
    [matchedElements],
  );

  const isFiltering = query.trim().length > 0 || activeFamily !== 'all';

  const scrollElementIntoView = useCallback((atomicNumber: number) => {
    const btn = cellRefs.current.get(atomicNumber);
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, []);

  // Auto-select top match when searching or switching to a family without current selection
  useEffect(() => {
    if (isInitialRender.current) {
      isInitialRender.current = false;
      return;
    }

    if (matchedElements.length === 0) {
      return;
    }

    const topMatch = matchedElements[0];

    if (query.trim().length > 0) {
      setPinnedNumber(topMatch.number);
      setHoveredNumber(null);
      scrollElementIntoView(topMatch.number);
    } else if (activeFamily !== 'all' && !matchedNumbers.has(pinnedNumber)) {
      setPinnedNumber(topMatch.number);
      setHoveredNumber(null);
      scrollElementIntoView(topMatch.number);
    }
  }, [query, activeFamily, matchedElements, matchedNumbers, pinnedNumber, scrollElementIntoView]);

  const activeNumber = hoveredNumber ?? pinnedNumber;
  const activeElement =
    ELEMENTS_BY_NUMBER.get(activeNumber) ?? ELEMENTS_BY_NUMBER.get(DEFAULT_ELEMENT_NUMBER)!;
  const activeFamilyMeta = ELEMENT_FAMILY_MAP[activeElement.family];

  const handleResetFilters = useCallback(() => {
    setQuery('');
    setActiveFamily('all');
    setHoveredNumber(null);
  }, []);

  const handleJumpSeries = useCallback(
    (series: 'lanthanide' | 'actinide', firstAtomicNumber: number) => {
      setActiveFamily((prev) => (prev === series ? 'all' : series));
      setPinnedNumber(firstAtomicNumber);
      setHoveredNumber(null);
      scrollElementIntoView(firstAtomicNumber);
    },
    [scrollElementIntoView],
  );

  const handleCellKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, element: ChemicalElement) => {
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown'
      ) {
        const next = findNextElement(element, e.key);
        if (next) {
          e.preventDefault();
          setPinnedNumber(next.number);
          setHoveredNumber(null);
          const nextBtn = cellRefs.current.get(next.number);
          nextBtn?.focus();
          scrollElementIntoView(next.number);
        }
      }
    },
    [scrollElementIntoView],
  );

  const statusText = useMemo(() => {
    if (matchedElements.length === 0) {
      return 'Không tìm thấy nguyên tố phù hợp';
    }
    if (!isFiltering) {
      return 'Hiển thị đủ 118 nguyên tố hóa học';
    }
    return `Tìm thấy ${matchedElements.length} / 118 nguyên tố`;
  }, [matchedElements.length, isFiltering]);

  return (
    <section
      aria-label="Tra cứu Bảng tuần hoàn các nguyên tố hóa học"
      className={cn('space-y-4', className)}
    >
      {/* Thanh tìm kiếm & bộ lọc họ nguyên tố */}
      <div className="chemora-glass-strong rounded-[var(--radius-bento)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <label htmlFor={searchInputId} className="sr-only">
              Tìm nguyên tố theo ký hiệu, tên tiếng Việt hoặc số hiệu nguyên tử
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            />
            <input
              id={searchInputId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên, ký hiệu (O, Fe) hoặc Z..."
              aria-label="Tìm nguyên tố theo ký hiệu, tên tiếng Việt hoặc số hiệu nguyên tử"
              className="h-11 w-full rounded-full border border-border-strong/75 bg-white-rose/90 pl-10 pr-11 text-sm text-ink placeholder:text-ink-muted/75 transition-colors focus:border-primary focus:bg-surface focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-pastel hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <p
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-ink-muted tabular-nums"
            >
              {statusText}
            </p>
            {isFiltering && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-badge)] border border-border-strong bg-surface-pastel px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>

        {/* Bộ lọc 10 họ nguyên tố */}
        <div
          role="group"
          aria-label="Lọc theo họ nguyên tố"
          className="mt-3 flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            aria-pressed={activeFamily === 'all'}
            onClick={() => setActiveFamily('all')}
            className={cn(
              'inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--radius-badge)] border px-3 py-1 text-xs font-semibold transition-colors',
              activeFamily === 'all'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-bg text-ink hover:border-border-strong hover:bg-surface-pastel',
            )}
          >
            Tất cả
          </button>

          {ELEMENT_FAMILIES.map((family) => {
            const isActive = activeFamily === family.id;
            return (
              <button
                key={family.id}
                type="button"
                aria-pressed={isActive}
                onClick={() =>
                  setActiveFamily((prev) => (prev === family.id ? 'all' : family.id))
                }
                className={cn(
                  'inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--radius-badge)] border px-3 py-1 text-xs font-semibold transition-colors',
                  isActive
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-surface text-ink hover:border-border-strong',
                )}
                style={
                  isActive
                    ? undefined
                    : {
                        backgroundColor: `var(${family.bgVar})`,
                        borderColor: `var(${family.borderVar})`,
                        color: family.textHex,
                      }
                }
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full border"
                  style={
                    isActive
                      ? {
                          backgroundColor: '#FFFFFF',
                          borderColor: 'rgba(255,255,255,0.7)',
                        }
                      : {
                          backgroundColor: family.textHex,
                          borderColor: family.textHex,
                        }
                  }
                />
                {family.labelVi}
              </button>
            );
          })}
        </div>
      </div>

      {/* Trạng thái rỗng khi không có nguyên tố phù hợp */}
      {matchedElements.length === 0 && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-[var(--radius-card)] border border-border-strong bg-surface-pastel/60 px-4 py-3.5 sm:flex-row sm:items-center"
        >
          <div>
            <p className="text-sm font-semibold text-ink">Không tìm thấy nguyên tố phù hợp</p>
            <p className="text-xs text-ink-muted">
              Hãy thử nhập ký hiệu (như Fe, Cu, Cl), tên tiếng Việt (như Sắt, Lưu huỳnh) hoặc số
              hiệu nguyên tử từ 1 đến 118.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Xóa bộ lọc
          </button>
        </div>
      )}

      {/* Bố cục chính: Bảng tuần hoàn 18 cột + Bảng chi tiết nguyên tố */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_284px] xl:items-start">
        {/* Cột trái: Bảng tuần hoàn 118 nguyên tố */}
        <div className="chemora-glass-strong min-w-0 rounded-[var(--radius-bento)] p-3.5 sm:p-5">
          <div
            tabIndex={0}
            role="region"
            aria-label="Bảng tuần hoàn 118 nguyên tố hóa học"
            className="overflow-x-auto pb-2 focus-visible:outline-2"
          >
            <div className="min-w-[820px] xl:min-w-0">
              {/* Thanh chỉ số nhóm 1..18 */}
              <div
                aria-hidden="true"
                className="mb-1.5 grid gap-[3px] text-center"
                style={{ gridTemplateColumns: 'repeat(18, minmax(41px, 1fr))' }}
              >
                {GROUP_HEADERS.map((group) => (
                  <div
                    key={group.col}
                    className="flex flex-col items-center justify-end py-0.5 text-[10px] leading-tight text-ink-muted tabular-nums"
                  >
                    <span className="font-semibold text-ink">{group.num}</span>
                    <span className="text-[9px] opacity-80">{group.roman}</span>
                  </div>
                ))}
              </div>

              {/* Lưới 18 cột x 10 hàng (hàng 1-7 chính, hàng 8 đệm, hàng 9 Lantan, hàng 10 Actini) */}
              <div
                className="grid gap-[3px]"
                style={{ gridTemplateColumns: 'repeat(18, minmax(41px, 1fr))' }}
                onMouseLeave={() => setHoveredNumber(null)}
              >
                {/* Ô giữ chỗ 57–71 tại (6, 3) */}
                <button
                  type="button"
                  onClick={() => handleJumpSeries('lanthanide', 57)}
                  aria-label="Họ Lantan từ nguyên tố 57 đến 71 — nhấn để lọc"
                  aria-pressed={activeFamily === 'lanthanide'}
                  style={{ gridRow: 6, gridColumn: 3 }}
                  className={cn(
                    'flex min-h-[48px] flex-col items-center justify-center rounded-lg border border-dashed px-1 py-1 text-center transition-colors',
                    activeFamily === 'lanthanide'
                      ? 'border-primary bg-surface-pastel text-primary'
                      : 'border-border-strong bg-bg text-ink-muted hover:border-primary hover:bg-surface-pastel/70 hover:text-ink',
                  )}
                >
                  <span className="text-[10px] font-bold leading-none tabular-nums">57–71</span>
                  <span className="mt-0.5 text-[9px] font-medium leading-none">La–Lu</span>
                </button>

                {/* Ô giữ chỗ 89–103 tại (7, 3) */}
                <button
                  type="button"
                  onClick={() => handleJumpSeries('actinide', 89)}
                  aria-label="Họ Actini từ nguyên tố 89 đến 103 — nhấn để lọc"
                  aria-pressed={activeFamily === 'actinide'}
                  style={{ gridRow: 7, gridColumn: 3 }}
                  className={cn(
                    'flex min-h-[48px] flex-col items-center justify-center rounded-lg border border-dashed px-1 py-1 text-center transition-colors',
                    activeFamily === 'actinide'
                      ? 'border-primary bg-surface-pastel text-primary'
                      : 'border-border-strong bg-bg text-ink-muted hover:border-primary hover:bg-surface-pastel/70 hover:text-ink',
                  )}
                >
                  <span className="text-[10px] font-bold leading-none tabular-nums">89–103</span>
                  <span className="mt-0.5 text-[9px] font-medium leading-none">Ac–Lr</span>
                </button>

                {/* Hàng 8: khoảng đệm phân tách bảng chính và khối f-block */}
                <div
                  aria-hidden="true"
                  style={{ gridRow: 8, gridColumn: '1 / -1' }}
                  className="flex h-4 items-center"
                >
                  <div className="h-px w-full border-t border-dashed border-border" />
                </div>

                {/* Nhãn hàng Họ Lantan (hàng 9, cột 1-3) */}
                <button
                  type="button"
                  onClick={() => handleJumpSeries('lanthanide', 57)}
                  aria-pressed={activeFamily === 'lanthanide'}
                  style={{ gridRow: 9, gridColumn: '1 / span 3' }}
                  className={cn(
                    'flex min-h-[48px] flex-col items-end justify-center rounded-lg border px-2.5 py-1 text-right transition-colors',
                    activeFamily === 'lanthanide'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-bg text-ink hover:border-border-strong hover:bg-surface-pastel/60',
                  )}
                >
                  <span className="text-[11px] font-bold leading-tight">Họ Lantan</span>
                  <span
                    className={cn(
                      'text-[10px] tabular-nums leading-tight',
                      activeFamily === 'lanthanide' ? 'text-primary-foreground/85' : 'text-ink-muted',
                    )}
                  >
                    57–71 · f-block
                  </span>
                </button>

                {/* Nhãn hàng Họ Actini (hàng 10, cột 1-3) */}
                <button
                  type="button"
                  onClick={() => handleJumpSeries('actinide', 89)}
                  aria-pressed={activeFamily === 'actinide'}
                  style={{ gridRow: 10, gridColumn: '1 / span 3' }}
                  className={cn(
                    'flex min-h-[48px] flex-col items-end justify-center rounded-lg border px-2.5 py-1 text-right transition-colors',
                    activeFamily === 'actinide'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-bg text-ink hover:border-border-strong hover:bg-surface-pastel/60',
                  )}
                >
                  <span className="text-[11px] font-bold leading-tight">Họ Actini</span>
                  <span
                    className={cn(
                      'text-[10px] tabular-nums leading-tight',
                      activeFamily === 'actinide' ? 'text-primary-foreground/85' : 'text-ink-muted',
                    )}
                  >
                    89–103 · f-block
                  </span>
                </button>

                {/* 118 ô nguyên tố */}
                {ELEMENTS.map((el) => {
                  const fam = ELEMENT_FAMILY_MAP[el.family];
                  const isMatched = matchedNumbers.has(el.number);
                  const isSelected = activeElement.number === el.number;
                  const isDimmed = isFiltering && !isMatched;

                  return (
                    <button
                      key={el.number}
                      ref={(node) => {
                        cellRefs.current.set(el.number, node);
                      }}
                      type="button"
                      aria-label={`${el.number} - ${el.nameVi}, ${fam.labelVi}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setPinnedNumber(el.number);
                        setHoveredNumber(null);
                      }}
                      onMouseEnter={() => {
                        if (!isDimmed) {
                          setHoveredNumber(el.number);
                        }
                      }}
                      onFocus={() => {
                        setPinnedNumber(el.number);
                      }}
                      onKeyDown={(e) => handleCellKeyDown(e, el)}
                      style={{
                        gridRow: el.gridRow,
                        gridColumn: el.gridCol,
                        backgroundColor: `var(${fam.bgVar})`,
                        borderColor: isSelected ? 'var(--primary)' : `var(${fam.borderVar})`,
                        color: fam.textHex,
                      }}
                      className={cn(
                        'relative flex min-h-[48px] flex-col items-start justify-between rounded-lg border p-1.5 text-left transition-transform duration-150',
                        'focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-primary',
                        isSelected &&
                          'z-10 -translate-y-0.5 border-2 border-primary ring-2 ring-primary/20 shadow-xs',
                        !isSelected && !isDimmed && 'hover:-translate-y-0.5 hover:border-primary/70',
                        isDimmed && 'opacity-25',
                      )}
                    >
                      <span className="text-[10px] font-semibold leading-none opacity-80 tabular-nums">
                        {el.number}
                      </span>
                      <span className="w-full text-center text-sm font-bold leading-tight tracking-tight">
                        {el.symbol}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="mt-2 text-[11px] text-ink-muted">
            Mẹo: Nhấn vào ô để ghim nguyên tố, hoặc dùng phím mũi tên để di chuyển trên lưới 18 cột.
          </p>
        </div>

        {/* Cột phải: Bảng chi tiết nguyên tố đang chọn */}
        <aside
          aria-label="Thông tin chi tiết nguyên tố đang chọn"
          className="chemora-glass-strong rounded-[var(--radius-bento)] p-5 sm:p-6"
        >
          <div className="flex items-start gap-4">
            {/* Ô nguyên tố phóng lớn */}
            <div
              className="flex h-20 w-20 shrink-0 flex-col justify-between rounded-[var(--radius-control)] border-2 p-2.5"
              style={{
                backgroundColor: `var(${activeFamilyMeta.bgVar})`,
                borderColor: `var(${activeFamilyMeta.borderVar})`,
                color: activeFamilyMeta.textHex,
              }}
            >
              <span className="text-xs font-bold leading-none tabular-nums">
                {activeElement.number}
              </span>
              <span className="text-center font-display text-3xl font-extrabold leading-none tracking-tight">
                {activeElement.symbol}
              </span>
              <span className="text-center text-[10px] font-semibold leading-none tabular-nums opacity-85">
                {activeElement.atomicMass}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="inline-flex items-center rounded-[var(--radius-badge)] border px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: `var(${activeFamilyMeta.bgVar})`,
                    borderColor: `var(${activeFamilyMeta.borderVar})`,
                    color: activeFamilyMeta.textHex,
                  }}
                >
                  {activeFamilyMeta.labelVi}
                </span>
                {hoveredNumber !== null && hoveredNumber !== pinnedNumber && (
                  <span className="text-[11px] font-medium text-ink-muted">Xem trước</span>
                )}
              </div>

              <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-ink">
                {activeElement.nameVi}
              </h3>

              <p className="mt-0.5 text-xs font-medium text-ink-muted">
                {activeElement.groupLabelVi} • Chu kỳ {activeElement.period}
              </p>
            </div>
          </div>

          {/* Thông số hóa học cơ bản */}
          <dl className="mt-4 divide-y divide-border rounded-[var(--radius-control)] border border-border bg-bg/70 px-3.5 py-1 text-sm">
            <div className="flex items-baseline justify-between gap-3 py-2">
              <dt className="text-xs font-medium text-ink-muted">Nguyên tử khối</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {activeElement.atomicMass} u
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-3 py-2">
              <dt className="shrink-0 text-xs font-medium text-ink-muted">Cấu hình electron</dt>
              <dd className="text-right font-mono text-xs font-semibold text-ink">
                {activeElement.electronConfig}
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-3 py-2">
              <dt className="text-xs font-medium text-ink-muted">Độ âm điện</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {activeElement.electronegativity}
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-3 py-2">
              <dt className="shrink-0 text-xs font-medium text-ink-muted">Số oxi hóa</dt>
              <dd className="text-right font-semibold text-ink tabular-nums">
                {activeElement.oxidationStates}
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-3 py-2">
              <dt className="text-xs font-medium text-ink-muted">Trạng thái (đktc)</dt>
              <dd className="font-semibold text-ink">{activeElement.stateVi}</dd>
            </div>
          </dl>

          {/* Ghi chú kiến thức THPT */}
          <div className="mt-4 rounded-[var(--radius-control)] border border-border bg-surface-pastel/45 p-3.5">
            <h4 className="text-xs font-bold uppercase tracking-wide text-primary">
              Ghi chú Hóa học THPT
            </h4>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-body">
              {activeElement.summaryVi}
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
