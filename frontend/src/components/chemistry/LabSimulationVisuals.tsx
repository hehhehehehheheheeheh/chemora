import { useMemo } from 'react';
import {
  INDICATOR_OPTIONS,
  computeIndicatorColor,
  generateTitrationCurve,
  getUniversalIndicatorColor,
  type AtomicStructureResult,
  type ChemicalBondingResult,
  type IndicatorColorResult,
  type IndicatorId,
  type NeutralizationResult,
  type PhScaleResult,
  type ReactionRateResult,
  computeReactionRate,
} from '@/data/labSimulations';
import { ChemFormula } from './ChemFormula';

function formatSciConcentration(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0 M';
  const exp = Math.floor(Math.log10(value));
  const mantissa = value / 10 ** exp;
  return `${mantissa.toFixed(2).replace('.', ',')} × 10^(${exp}) M`;
}

// -----------------------------------------------------------------------------
// 01. pH Scale Visual (Beaker + Digital Meter + Universal Color Bar)
// -----------------------------------------------------------------------------

export function PhScaleVisual({ result }: { result: PhScaleResult }) {
  const universalStops = useMemo(
    () =>
      Array.from({ length: 15 }, (_, idx) => ({
        ph: idx,
        ...getUniversalIndicatorColor(idx),
      })),
    [],
  );

  const markerX = 24 + (result.ph / 14) * 312;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <div className="rounded-[var(--radius-card)] border border-border-strong/70 bg-white/90 p-4">
        <svg
          viewBox="0 0 360 270"
          role="img"
          aria-label={`Cốc dung dịch có pH ${result.ph.toFixed(1)}, môi trường ${result.environment}, màu chỉ thị vạn năng ${result.indicatorColorNameVi}`}
          className="h-auto w-full"
        >
          {/* Lab table surface */}
          <rect x="20" y="196" width="320" height="8" rx="4" fill="#F1D5E3" />

          {/* Beaker liquid */}
          <path
            d="M 106 106 L 106 184 Q 106 194 116 194 L 224 194 Q 234 194 234 184 L 234 106 Z"
            fill={result.indicatorHex}
            fillOpacity="0.86"
          />
          {/* Liquid meniscus highlight */}
          <ellipse cx="170" cy="106" rx="64" ry="7" fill={result.indicatorHex} />
          <ellipse cx="170" cy="106" rx="60" ry="4.5" fill="#FFFFFF" fillOpacity="0.28" />

          {/* Beaker glass outline */}
          <path
            d="M 96 58 L 104 68 L 104 184 Q 104 196 116 196 L 224 196 Q 236 196 236 184 L 236 62"
            fill="none"
            stroke="#70234A"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Graduation marks */}
          {[90, 118, 146, 174].map((y, idx) => (
            <g key={y}>
              <line x1="214" y1={y} x2="228" y2={y} stroke="#70234A" strokeWidth="1.5" opacity="0.65" />
              <text x="192" y={y + 3} fontSize="9" fill="#70234A" opacity="0.7" fontFamily="monospace">
                {(4 - idx) * 50} mL
              </text>
            </g>
          ))}

          {/* Digital pH meter probe dipping into liquid */}
          <line x1="145" y1="42" x2="145" y2="154" stroke="#475569" strokeWidth="5" strokeLinecap="round" />
          <circle cx="145" cy="158" r="5" fill="#0F172A" />
          <rect x="145" y="14" width="118" height="36" rx="10" fill="#2A1220" />
          <text
            x="204"
            y="36"
            textAnchor="middle"
            fontSize="15"
            fontWeight="700"
            fill="#FFF9FB"
            fontFamily="monospace"
          >
            pH {result.ph.toFixed(1)}
          </text>

          {/* Universal 0..14 color spectrum bar */}
          <g transform="translate(0, 218)">
            {universalStops.map((stop, idx) => (
              <g key={stop.ph}>
                <rect
                  x={24 + idx * (312 / 15)}
                  y="0"
                  width={312 / 15 + 0.5}
                  height="16"
                  rx={idx === 0 || idx === 14 ? 3 : 0}
                  fill={stop.hex}
                />
                {idx % 2 === 0 ? (
                  <text
                    x={24 + idx * (312 / 15) + 10}
                    y="30"
                    textAnchor="middle"
                    fontSize="10"
                    fill="#70234A"
                    fontFamily="monospace"
                  >
                    {stop.ph}
                  </text>
                ) : null}
              </g>
            ))}
            {/* Active pointer */}
            <polygon
              points={`${markerX},0 ${markerX - 6},-10 ${markerX + 6},-10`}
              fill="#70234A"
            />
          </g>
        </svg>

        {/* Explicit colorblind-safe legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg/75 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-4 w-4 shrink-0 rounded-full border border-ink/25"
              style={{ backgroundColor: result.indicatorHex }}
              aria-hidden="true"
            />
            <span className="font-semibold text-ink">
              Màu chỉ thị vạn năng: {result.indicatorColorNameVi}
            </span>
          </div>
          <span className="font-semibold text-primary">Môi trường: {result.environment}</span>
        </div>
      </div>

      {/* Quantitative telemetry */}
      <div className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <div className="rounded-2xl border border-border bg-bg/70 p-3.5">
          <p className="text-xs font-medium text-ink-muted">Giá trị pH / pOH (25 °C)</p>
          <p className="mt-1 font-mono text-xl font-bold text-ink tabular-nums">
            pH = {result.ph.toFixed(1)} · pOH = {result.poh.toFixed(1)}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg/70 p-3.5">
          <p className="text-xs font-medium text-ink-muted">Nồng độ ion hydro</p>
          <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
            [H⁺] = {formatSciConcentration(result.hPlus)}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg/70 p-3.5">
          <p className="text-xs font-medium text-ink-muted">Nồng độ ion hydroxide</p>
          <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
            [OH⁻] = {formatSciConcentration(result.ohMinus)}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface-pastel/60 p-3.5">
          <p className="text-xs font-medium text-ink-muted">Nhận xét môi trường</p>
          <p className="mt-1 text-sm font-semibold text-ink">{result.environment}</p>
          <p className="mt-1 text-xs text-ink-muted">{result.approximationNote}</p>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 02. Indicator Colors Visual (4 Side-by-Side Test Tubes)
// -----------------------------------------------------------------------------

export function IndicatorColorsVisual({
  ph,
  selectedIndicator,
  activeResult,
  onSelectIndicator,
}: {
  ph: number;
  selectedIndicator: IndicatorId;
  activeResult: IndicatorColorResult;
  onSelectIndicator: (id: IndicatorId) => void;
}) {
  const allResults = useMemo(
    () => INDICATOR_OPTIONS.map((opt) => computeIndicatorColor(ph, opt.id)),
    [ph],
  );

  return (
    <div className="space-y-4">
      <div className="rounded-[var(--radius-card)] border border-border-strong/70 bg-white/90 p-4">
        <svg
          viewBox="0 0 480 230"
          role="img"
          aria-label={`4 ống nghiệm so sánh màu chất chỉ thị tại pH ${ph.toFixed(1)}. Đang chọn ${activeResult.indicatorNameVi}: màu ${activeResult.colorNameVi}`}
          className="h-auto w-full"
        >
          {/* Rack crossbar */}
          <rect x="24" y="156" width="432" height="10" rx="5" fill="#E8A6C6" fillOpacity="0.65" />
          <rect x="24" y="186" width="432" height="12" rx="6" fill="#D484AC" fillOpacity="0.45" />

          {allResults.map((item, idx) => {
            const cx = 78 + idx * 108;
            const isSelected = item.indicator === selectedIndicator;
            return (
              <g
                key={item.indicator}
                onClick={() => onSelectIndicator(item.indicator)}
                className="cursor-pointer"
              >
                {isSelected ? (
                  <rect
                    x={cx - 46}
                    y="14"
                    width="92"
                    height="204"
                    rx="16"
                    fill="#FCE4EF"
                    fillOpacity="0.55"
                    stroke="#B93670"
                    strokeWidth="2"
                  />
                ) : null}

                {/* Liquid inside test tube */}
                <path
                  d={`M ${cx - 18} 90 L ${cx - 18} 152 A 18 18 0 0 0 ${cx + 18} 152 L ${cx + 18} 90 Z`}
                  fill={item.hex}
                  stroke={item.isColorless ? '#94A3B8' : 'none'}
                  strokeDasharray={item.isColorless ? '3 2' : undefined}
                />
                {/* Meniscus */}
                <ellipse
                  cx={cx}
                  cy="90"
                  rx="18"
                  ry="4"
                  fill={item.hex}
                  stroke={item.isColorless ? '#94A3B8' : '#70234A'}
                  strokeOpacity="0.25"
                />

                {/* Glass tube walls */}
                <path
                  d={`M ${cx - 21} 42 L ${cx - 19} 48 L ${cx - 19} 152 A 19 19 0 0 0 ${cx + 19} 152 L ${cx + 19} 48 L ${cx + 21} 42`}
                  fill="none"
                  stroke="#70234A"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />

                {/* Label above & explicit color text below */}
                <text
                  x={cx}
                  y="32"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isSelected ? '700' : '600'}
                  fill="#70234A"
                >
                  {item.indicatorNameVi}
                </text>
                <text
                  x={cx}
                  y="211"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#2A1220"
                >
                  {item.colorNameVi}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Accessible text breakdown of all 4 tubes */}
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {allResults.map((item) => {
            const isSelected = item.indicator === selectedIndicator;
            return (
              <button
                key={item.indicator}
                type="button"
                onClick={() => onSelectIndicator(item.indicator)}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                  isSelected
                    ? 'border-primary bg-surface-pink/75 text-ink'
                    : 'border-border bg-bg/60 text-ink-body hover:border-border-strong'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 shrink-0 rounded-full border ${
                    item.isColorless ? 'border-dashed border-slate-500' : 'border-ink/25'
                  }`}
                  style={{ backgroundColor: item.hex }}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">{item.indicatorNameVi}</span>
                  <span className="block truncate text-ink-muted">{item.colorNameVi}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface-pastel/60 p-4 text-sm text-ink-body">
        <p className="font-semibold text-ink">
          Đang quan sát: {activeResult.indicatorNameVi} tại pH = {activeResult.ph.toFixed(1)} → Màu:{' '}
          <span className="text-primary">{activeResult.colorNameVi}</span>
        </p>
        <p className="mt-1">{activeResult.transitionNote}</p>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 03. Neutralization Titration Visual (Apparatus + Live SVG Titration Curve)
// -----------------------------------------------------------------------------

export function NeutralizationVisual({
  result,
  maxBaseVolMl,
}: {
  result: NeutralizationResult;
  maxBaseVolMl: number;
}) {
  const curve = useMemo(
    () =>
      generateTitrationCurve(
        result.acidConcM,
        result.acidVolMl,
        result.baseConcM,
        maxBaseVolMl,
      ),
    [result.acidConcM, result.acidVolMl, result.baseConcM, maxBaseVolMl],
  );

  // SVG chart coordinates
  const plotLeft = 46;
  const plotRight = 356;
  const plotTop = 18;
  const plotBottom = 202;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const toX = (v: number) => plotLeft + (Math.min(maxBaseVolMl, Math.max(0, v)) / maxBaseVolMl) * plotW;
  const toY = (ph: number) => plotBottom - (Math.min(14, Math.max(0, ph)) / 14) * plotH;

  const polylinePoints = curve
    .map((pt) => `${toX(pt.vBaseMl).toFixed(1)},${toY(pt.ph).toFixed(1)}`)
    .join(' ');

  const currentX = toX(result.baseVolMl);
  const currentY = toY(result.ph);
  const eqX = toX(result.vEqMl);
  const eqInRange = result.vEqMl >= 0 && result.vEqMl <= maxBaseVolMl;

  // Flask liquid level grows smoothly with totalVolMl
  const liquidTopY = Math.max(150, 198 - (result.totalVolMl / 110) * 44);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
        {/* Burette & Erlenmeyer Flask SVG */}
        <div className="rounded-[var(--radius-card)] border border-border-strong/70 bg-white/90 p-4">
          <svg
            viewBox="0 0 220 245"
            role="img"
            aria-label={`Bình chuẩn độ HCl bằng NaOH. Đã nhỏ ${result.baseVolMl.toFixed(1)} mL NaOH, pH bằng ${result.ph.toFixed(2)}, màu phenolphthalein: ${result.phenolphthalein.colorNameVi}`}
            className="mx-auto h-auto w-full max-w-[240px]"
          >
            {/* Burette */}
            <rect x="98" y="12" width="24" height="86" rx="3" fill="#F8FAFC" stroke="#70234A" strokeWidth="2" />
            <rect
              x="100"
              y={18 + (result.baseVolMl / maxBaseVolMl) * 60}
              width="20"
              height={Math.max(8, 78 - (result.baseVolMl / maxBaseVolMl) * 60)}
              fill="#E2E8F0"
            />
            {/* Burette tip & stopcock */}
            <line x1="92" y1="106" x2="128" y2="106" stroke="#B93670" strokeWidth="4" strokeLinecap="round" />
            <polygon points="104,98 116,98 112,122 108,122" fill="#FFF9FB" stroke="#70234A" strokeWidth="1.8" />
            {result.baseVolMl > 0 ? (
              <circle cx="110" cy="133" r="3" fill="#38BDF8" />
            ) : null}

            <text x="134" y="42" fontSize="10" fontWeight="600" fill="#70234A">
              NaOH {result.baseConcM.toFixed(2)} M
            </text>
            <text x="134" y="56" fontSize="10" fill="#70234A" fontFamily="monospace">
              V = {result.baseVolMl.toFixed(1)} mL
            </text>

            {/* Erlenmeyer Flask liquid */}
            <clipPath id="chemora-flask-clip">
              <path d="M 96 142 L 124 142 L 124 156 L 160 212 Q 163 218 156 218 L 64 218 Q 57 218 60 212 L 96 156 Z" />
            </clipPath>
            <rect
              x="54"
              y={liquidTopY}
              width="112"
              height={222 - liquidTopY}
              fill={result.phenolphthalein.hex}
              fillOpacity={result.phenolphthalein.isColorless ? 0.55 : 0.85}
              clipPath="url(#chemora-flask-clip)"
            />

            {/* Flask glass outline */}
            <path
              d="M 94 134 L 96 142 L 96 156 L 60 212 Q 56 220 65 220 L 155 220 Q 164 220 160 212 L 124 156 L 124 142 L 126 134"
              fill="none"
              stroke="#70234A"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <rect x="40" y="221" width="140" height="7" rx="3.5" fill="#F1D5E3" />
          </svg>

          <div className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-border bg-bg/75 px-3 py-2 text-xs">
            <span
              className={`inline-block h-3.5 w-3.5 shrink-0 rounded-full border ${
                result.phenolphthalein.isColorless ? 'border-dashed border-slate-500' : 'border-ink/25'
              }`}
              style={{ backgroundColor: result.phenolphthalein.hex }}
              aria-hidden="true"
            />
            <span className="font-semibold text-ink">
              Phenolphthalein: {result.phenolphthalein.colorNameVi}
            </span>
          </div>
        </div>

        {/* Live SVG Titration Curve */}
        <div className="rounded-[var(--radius-card)] border border-border-strong/70 bg-white/90 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">Đường cong chuẩn độ pH theo thể tích NaOH</span>
            <span className="font-mono text-ink-muted">
              V_tương đương = {result.vEqMl.toFixed(1)} mL
            </span>
          </div>

          <svg
            viewBox="0 0 380 236"
            role="img"
            aria-label={`Đồ thị đường cong chuẩn độ pH theo thể tích NaOH. Điểm hiện tại: V=${result.baseVolMl.toFixed(1)} mL, pH=${result.ph.toFixed(2)}. Điểm tương đương tại V=${result.vEqMl.toFixed(1)} mL, pH=7.00`}
            className="h-auto w-full"
          >
            {/* Phenolphthalein transition band (pH 8.2..10.0) */}
            <rect
              x={plotLeft}
              y={toY(10.0)}
              width={plotW}
              height={toY(8.2) - toY(10.0)}
              fill="#F472B6"
              fillOpacity="0.18"
            />
            <text x={plotRight - 4} y={toY(9.2)} textAnchor="end" fontSize="9" fill="#9D174D">
              Vùng đổi màu phenolphthalein (8,2–10,0)
            </text>

            {/* Horizontal grid lines */}
            {[0, 2, 4, 7, 10, 12, 14].map((p) => (
              <g key={p}>
                <line
                  x1={plotLeft}
                  y1={toY(p)}
                  x2={plotRight}
                  y2={toY(p)}
                  stroke={p === 7 ? '#B93670' : '#E8A6C6'}
                  strokeOpacity={p === 7 ? '0.55' : '0.38'}
                  strokeDasharray={p === 7 ? '4 3' : undefined}
                />
                <text
                  x={plotLeft - 8}
                  y={toY(p) + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#70234A"
                  fontFamily="monospace"
                >
                  {p}
                </text>
              </g>
            ))}

            {/* Equivalence vertical guide */}
            {eqInRange ? (
              <g>
                <line
                  x1={eqX}
                  y1={plotTop}
                  x2={eqX}
                  y2={plotBottom}
                  stroke="#B93670"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                />
                <circle cx={eqX} cy={toY(7)} r="4" fill="#FFFFFF" stroke="#B93670" strokeWidth="2" />
              </g>
            ) : null}

            {/* Axes */}
            <line x1={plotLeft} y1={plotTop} x2={plotLeft} y2={plotBottom} stroke="#70234A" strokeWidth="1.8" />
            <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} stroke="#70234A" strokeWidth="1.8" />

            {/* X-axis ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const v = maxBaseVolMl * frac;
              const x = toX(v);
              return (
                <text
                  key={frac}
                  x={x}
                  y={plotBottom + 15}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#70234A"
                  fontFamily="monospace"
                >
                  {v.toFixed(0)}
                </text>
              );
            })}
            <text x={(plotLeft + plotRight) / 2} y="232" textAnchor="middle" fontSize="10" fontWeight="600" fill="#70234A">
              Thể tích NaOH thêm vào (mL)
            </text>
            <text
              x="14"
              y={(plotTop + plotBottom) / 2}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#70234A"
              transform={`rotate(-90 14 ${(plotTop + plotBottom) / 2})`}
            >
              pH
            </text>

            {/* Titration curve */}
            <polyline
              fill="none"
              stroke="#B93670"
              strokeWidth="2.6"
              strokeLinejoin="round"
              points={polylinePoints}
            />

            {/* Current operating point */}
            <circle cx={currentX} cy={currentY} r="6" fill="#70234A" stroke="#FFFFFF" strokeWidth="2" />
          </svg>
        </div>
      </div>

      {/* Quantitative readout cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-bg/70 p-3">
          <p className="text-xs text-ink-muted">pH dung dịch sau trộn</p>
          <p className="mt-1 font-mono text-xl font-bold text-primary tabular-nums">
            {result.ph.toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg/70 p-3">
          <p className="text-xs text-ink-muted">Số mol HCl / NaOH</p>
          <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
            {result.nAcidMmol.toFixed(2)} / {result.nBaseMmol.toFixed(2)} mmol
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg/70 p-3">
          <p className="text-xs text-ink-muted">Thể tích tương đương</p>
          <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
            V_eq = {result.vEqMl.toFixed(1)} mL
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface-pastel/60 p-3">
          <p className="text-xs text-ink-muted">Trạng thái dung dịch</p>
          <p className="mt-1 text-sm font-semibold text-ink">{result.excessSpeciesLabelVi}</p>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 04. Atomic Structure Visual (Bohr Shell Diagram)
// -----------------------------------------------------------------------------

const SHELL_RADII = [52, 82, 112, 140] as const;

export function AtomicStructureVisual({ result }: { result: AtomicStructureResult }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <div className="rounded-[var(--radius-card)] border border-border-strong/70 bg-white/90 p-4">
        <svg
          viewBox="0 0 360 320"
          role="img"
          aria-label={`Mô hình nguyên tử Bohr của ${result.nameVi} (${result.ionFormula}): ${result.protons} proton, ${result.neutrons} neutron, ${result.electrons} electron phân bố các lớp ${result.shells.join(', ') || '0'}`}
          className="mx-auto h-auto w-full max-w-[360px]"
        >
          {/* Shells */}
          {SHELL_RADII.map((radius, idx) => {
            const count = result.shells[idx] ?? 0;
            const shellName = ['K', 'L', 'M', 'N'][idx]!;
            const isOccupied = count > 0;
            return (
              <g key={shellName}>
                <circle
                  cx="180"
                  cy="160"
                  r={radius}
                  fill="none"
                  stroke={isOccupied ? '#B93670' : '#E8A6C6'}
                  strokeWidth={isOccupied ? '1.8' : '1'}
                  strokeDasharray={isOccupied ? undefined : '4 4'}
                  opacity={isOccupied ? 0.78 : 0.45}
                />
                {isOccupied ? (
                  <text
                    x={180 + radius - 6}
                    y="154"
                    fontSize="10"
                    fontWeight="700"
                    fill="#70234A"
                  >
                    {shellName}
                  </text>
                ) : null}

                {/* Electrons evenly spaced on ring */}
                {Array.from({ length: count }, (_, eIdx) => {
                  const angle = (eIdx / count) * Math.PI * 2 - Math.PI / 2;
                  const ex = 180 + radius * Math.cos(angle);
                  const ey = 160 + radius * Math.sin(angle);
                  return (
                    <g key={`${shellName}-${eIdx}`}>
                      <circle cx={ex} cy={ey} r="6.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.6" />
                      <text
                        x={ex}
                        y={ey + 3}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="700"
                        fill="#FFFFFF"
                      >
                        -
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Nucleus */}
          <circle cx="180" cy="160" r="28" fill="#FCE4EF" stroke="#B93670" strokeWidth="2.4" />
          <text x="180" y="156" textAnchor="middle" fontSize="14" fontWeight="700" fill="#70234A">
            {result.symbol}
          </text>
          <text
            x="180"
            y="171"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="600"
            fill="#B93670"
            fontFamily="monospace"
          >
            {result.protons}p / {result.neutrons}n
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-surface-pink border border-primary" aria-hidden="true" />
            Hạt nhân ({result.protons}p⁺, {result.neutrons}n⁰)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-blue-600" aria-hidden="true" />
            Electron ({result.electrons}e⁻)
          </span>
        </div>
      </div>

      <div className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <div className="rounded-2xl border border-border bg-bg/70 p-3.5">
          <p className="text-xs font-medium text-ink-muted">Nguyên tố & Ký hiệu đồng vị</p>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-lg font-bold text-ink">{result.nameVi}</p>
            <span className="rounded-lg bg-surface-pastel px-2.5 py-1 text-base text-ink">
              <ChemFormula formula={result.isotopeTex} />
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-border bg-bg/70 p-3.5">
            <p className="text-xs text-ink-muted">Ký hiệu hạt</p>
            <div className="mt-1 text-xl font-bold text-primary">
              <ChemFormula formula={result.ionFormulaTex} />
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">{result.classification}</p>
          </div>
          <div className="rounded-2xl border border-border bg-bg/70 p-3.5">
            <p className="text-xs text-ink-muted">Số khối A & Điện tích q</p>
            <p className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
              A = {result.massNumber}
            </p>
            <p className="mt-0.5 font-mono text-xs text-ink-muted tabular-nums">
              q = {result.charge > 0 ? `+${result.charge}` : result.charge}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface-pastel/60 p-3.5">
          <p className="text-xs font-medium text-ink-muted">Phân bố electron theo lớp (K / L / M / N)</p>
          {result.shellDetails.length === 0 ? (
            <p className="mt-1 text-sm font-semibold text-ink">0 electron (hạt nhân trần)</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {result.shellDetails.map((shell) => (
                <span
                  key={shell.name}
                  className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-white px-3 py-1 font-mono text-xs font-semibold text-ink"
                >
                  <span>Lớp {shell.name}:</span>
                  <span className="text-primary">{shell.count}e</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 05. Chemical Bonding Visual (Electron Transfer / Sharing + Delta-EN Scale)
// -----------------------------------------------------------------------------

export function ChemicalBondingVisual({ result }: { result: ChemicalBondingResult }) {
  const isIonic = result.bondCategory === 'ionic';
  const isPolar = result.bondCategory === 'polar_covalent';

  // Position along 0..3.0 delta-EN bar
  const pinX = 24 + (Math.min(3.0, result.deltaEn) / 3.0) * 332;
  const x04 = 24 + (0.4 / 3.0) * 332;
  const x17 = 24 + (1.7 / 3.0) * 332;

  const shiftDir = result.atomB.en >= result.atomA.en ? 1 : -1;

  return (
    <div className="space-y-4">
      <div className="rounded-[var(--radius-card)] border border-border-strong/70 bg-white/90 p-4">
        <svg
          viewBox="0 0 380 220"
          role="img"
          aria-label={`Sơ đồ liên kết của ${result.formula} (${result.nameVi}): hiệu độ âm điện ${result.deltaEn}, loại liên kết ${result.bondType}`}
          className="h-auto w-full"
        >
          {/* Electron cloud or ionic transfer stage */}
          {isIonic ? (
            <g>
              {/* Cation A */}
              <circle cx="115" cy="78" r="34" fill="#FCE4EF" stroke="#B93670" strokeWidth="2.4" />
              <text x="115" y="75" textAnchor="middle" fontSize="18" fontWeight="700" fill="#70234A">
                {result.atomA.symbol}
              </text>
              <text x="115" y="94" textAnchor="middle" fontSize="10" fill="#B93670" fontFamily="monospace">
                χ = {result.atomA.en.toFixed(2)}
              </text>
              <text x="150" y="54" fontSize="13" fontWeight="700" fill="#DC2626">
                +
              </text>

              {/* Electron transfer arrow */}
              <path
                d="M 152 66 Q 190 36 228 66"
                fill="none"
                stroke="#2563EB"
                strokeWidth="2.4"
                strokeDasharray="5 3"
              />
              <polygon points="231,68 221,67 227,59" fill="#2563EB" />
              <text x="190" y="42" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2563EB">
                Nhường e⁻
              </text>

              {/* Anion B */}
              <circle cx="265" cy="78" r="40" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2.4" />
              <text x="265" y="75" textAnchor="middle" fontSize="18" fontWeight="700" fill="#1E3A8A">
                {result.atomB.symbol}
              </text>
              <text x="265" y="94" textAnchor="middle" fontSize="10" fill="#1E40AF" fontFamily="monospace">
                χ = {result.atomB.en.toFixed(2)}
              </text>
              <text x="306" y="52" fontSize="14" fontWeight="700" fill="#2563EB">
                −
              </text>
            </g>
          ) : (
            <g>
              {/* Shared electron cloud */}
              <ellipse
                cx={190 + (isPolar ? shiftDir * 18 : 0)}
                cy="78"
                rx="106"
                ry="44"
                fill={isPolar ? '#FCE4EF' : '#DCFCE7'}
                fillOpacity="0.6"
                stroke={isPolar ? '#B93670' : '#15803D'}
                strokeWidth="1.6"
                strokeDasharray="5 3"
              />

              {/* Atom A */}
              <circle cx="132" cy="78" r="32" fill="#FFF9FB" stroke="#70234A" strokeWidth="2.2" />
              <text x="132" y="76" textAnchor="middle" fontSize="17" fontWeight="700" fill="#70234A">
                {result.atomA.symbol}
              </text>
              <text x="132" y="93" textAnchor="middle" fontSize="9.5" fill="#70234A" fontFamily="monospace">
                χ = {result.atomA.en.toFixed(2)}
              </text>

              {/* Atom B */}
              <circle cx="248" cy="78" r="32" fill="#FFF9FB" stroke="#70234A" strokeWidth="2.2" />
              <text x="248" y="76" textAnchor="middle" fontSize="17" fontWeight="700" fill="#70234A">
                {result.atomB.symbol}
              </text>
              <text x="248" y="93" textAnchor="middle" fontSize="9.5" fill="#70234A" fontFamily="monospace">
                χ = {result.atomB.en.toFixed(2)}
              </text>

              {/* Shared electron pair dots shifted toward higher EN */}
              <circle cx={190 + (isPolar ? shiftDir * 16 : 0)} cy="70" r="5" fill="#2563EB" />
              <circle cx={190 + (isPolar ? shiftDir * 16 : 0)} cy="86" r="5" fill="#2563EB" />

              {isPolar ? (
                <text x="190" y="25" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#B93670">
                  Cặp e⁻ lệch về {shiftDir > 0 ? result.atomB.symbol : result.atomA.symbol} ({result.bondNotation})
                </text>
              ) : (
                <text x="190" y="25" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#15803D">
                  Cặp e⁻ phân bố gần như đều ({result.bondNotation})
                </text>
              )}
            </g>
          )}

          {/* Delta-EN Scale Bar (0 .. 3.0) */}
          <g transform="translate(0, 152)">
            <rect x="24" y="0" width={x04 - 24} height="18" rx="4" fill="#DCFCE7" stroke="#15803D" />
            <rect x={x04} y="0" width={x17 - x04} height="18" fill="#FCE4EF" stroke="#B93670" />
            <rect x={x17} y="0" width={356 - x17} height="18" rx="4" fill="#DBEAFE" stroke="#2563EB" />

            <text x={(24 + x04) / 2} y="34" textAnchor="middle" fontSize="9" fontWeight="600" fill="#15803D">
              Không cực
            </text>
            <text x={(x04 + x17) / 2} y="34" textAnchor="middle" fontSize="9" fontWeight="600" fill="#B93670">
              CHT phân cực (0,4 – 1,7)
            </text>
            <text x={(x17 + 356) / 2} y="34" textAnchor="middle" fontSize="9" fontWeight="600" fill="#1D4ED8">
              Liên kết ion (≥ 1,7)
            </text>

            {/* Threshold numbers */}
            <text x="24" y="50" textAnchor="middle" fontSize="9" fill="#70234A" fontFamily="monospace">
              0,0
            </text>
            <text x={x04} y="50" textAnchor="middle" fontSize="9" fill="#70234A" fontFamily="monospace">
              0,4
            </text>
            <text x={x17} y="50" textAnchor="middle" fontSize="9" fill="#70234A" fontFamily="monospace">
              1,7
            </text>
            <text x="356" y="50" textAnchor="middle" fontSize="9" fill="#70234A" fontFamily="monospace">
              3,0
            </text>

            {/* Pin for current deltaEn */}
            <polygon points={`${pinX},0 ${pinX - 6},-10 ${pinX + 6},-10`} fill="#70234A" />
            <text
              x={pinX}
              y="-14"
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="#70234A"
              fontFamily="monospace"
            >
              Δχ = {result.deltaEn.toFixed(2)}
            </text>
          </g>
        </svg>
      </div>

      {/* Bonding properties breakdown */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-bg/70 p-3.5">
          <p className="text-xs text-ink-muted">Phân loại liên kết</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-base font-bold text-primary">{result.bondType}</span>
            <span className="rounded-md bg-surface-pastel px-2 py-0.5 font-mono text-xs text-ink">
              <ChemFormula formula={result.formulaTex} />
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">Hình học: {result.geometryLabel}</p>
        </div>

        <div className="rounded-2xl border border-border bg-bg/70 p-3.5">
          <p className="text-xs text-ink-muted">Tính phân cực toàn phân tử</p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {result.isMolecularPolar ? 'Phân cực / Hợp chất ion' : 'Phân tử không phân cực'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">{result.polarityNote}</p>
        </div>

        <div className="rounded-2xl border border-border bg-surface-pastel/55 p-3.5 sm:col-span-2">
          <p className="text-xs font-semibold text-ink">Cơ chế hình thành & Tính chất nổi bật</p>
          <p className="mt-1 text-sm text-ink-body">{result.electronSummary}</p>
          <p className="mt-1.5 text-xs text-ink-muted">{result.propertyNote}</p>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 06. Reaction Rate Visual (Flask + Gas Evolution Curve vs Baseline)
// -----------------------------------------------------------------------------

export function ReactionRateVisual({ result }: { result: ReactionRateResult }) {
  const baseline = useMemo(
    () =>
      computeReactionRate({
        concM: 1.0,
        tempC: 20,
        surfaceArea: 'chunk',
        hasCatalyst: false,
      }),
    [],
  );

  const plotLeft = 46;
  const plotRight = 356;
  const plotTop = 18;
  const plotBottom = 196;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const toX = (t: number) => plotLeft + (Math.min(120, Math.max(0, t)) / 120) * plotW;
  const toY = (vol: number) => plotBottom - (Math.min(100, Math.max(0, vol)) / 100) * plotH;

  const activePolyline = result.curvePoints
    .map((pt) => `${toX(pt.timeSec).toFixed(1)},${toY(pt.volumeMl).toFixed(1)}`)
    .join(' ');
  const basePolyline = baseline.curvePoints
    .map((pt) => `${toX(pt.timeSec).toFixed(1)},${toY(pt.volumeMl).toFixed(1)}`)
    .join(' ');

  const bubbleCount = Math.min(14, Math.max(3, Math.round(2 + Math.log2(result.vRel + 1) * 3)));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
        {/* Reaction Flask Illustration */}
        <div className="rounded-[var(--radius-card)] border border-border-strong/70 bg-white/90 p-4">
          <svg
            viewBox="0 0 220 228"
            role="img"
            aria-label={`Bình phản ứng CaCO3 tác dụng với HCl ${result.concM} M ở ${result.tempC} độ C, ${result.surfaceAreaLabelVi}. Tốc độ tương đối gấp ${result.vRel.toFixed(2)} lần chuẩn`}
            className="mx-auto h-auto w-full max-w-[230px]"
          >
            {/* Thermometer */}
            <rect x="22" y="34" width="12" height="104" rx="6" fill="#F8FAFC" stroke="#70234A" strokeWidth="1.8" />
            <circle cx="28" cy="142" r="10" fill="#DC2626" />
            <rect
              x="25"
              y={132 - ((result.tempC - 10) / 50) * 84}
              width="6"
              height={((result.tempC - 10) / 50) * 84 + 6}
              fill="#DC2626"
            />
            <text x="28" y="24" textAnchor="middle" fontSize="10" fontWeight="700" fill="#70234A" fontFamily="monospace">
              {result.tempC}°C
            </text>

            {/* Gas exit tube */}
            <path d="M 122 52 L 122 24 L 182 24" fill="none" stroke="#70234A" strokeWidth="2.5" strokeLinecap="round" />
            <text x="164" y="17" textAnchor="middle" fontSize="10" fontWeight="700" fill="#B93670">
              CO₂ ↑
            </text>

            {/* Flask liquid (HCl) */}
            <clipPath id="chemora-rate-flask">
              <path d="M 102 64 L 138 64 L 138 96 L 178 186 Q 182 196 172 196 L 68 196 Q 58 196 62 186 L 102 96 Z" />
            </clipPath>
            <rect
              x="54"
              y="128"
              width="132"
              height="74"
              fill="#E0F2FE"
              fillOpacity="0.85"
              clipPath="url(#chemora-rate-flask)"
            />

            {/* CaCO3 solid texture depending on surfaceArea */}
            {result.surfaceArea === 'chunk' ? (
              <g fill="#CBD5E1" stroke="#475569" strokeWidth="1.5">
                <rect x="92" y="174" width="24" height="18" rx="4" />
                <rect x="122" y="176" width="22" height="16" rx="4" />
              </g>
            ) : result.surfaceArea === 'granule' ? (
              <g fill="#CBD5E1" stroke="#475569" strokeWidth="1.2">
                {[84, 98, 112, 126, 140, 152].map((x, idx) => (
                  <circle key={x} cx={x} cy={idx % 2 === 0 ? 186 : 180} r="6" />
                ))}
              </g>
            ) : (
              <g fill="#94A3B8">
                {Array.from({ length: 18 }, (_, idx) => (
                  <circle
                    key={idx}
                    cx={76 + (idx % 9) * 11}
                    cy={idx < 9 ? 189 : 182}
                    r="2.8"
                  />
                ))}
              </g>
            )}

            {/* CO2 bubbles scaling with vRel */}
            {Array.from({ length: bubbleCount }, (_, idx) => {
              const bx = 86 + ((idx * 23) % 68);
              const by = 172 - ((idx * 17) % 44);
              return (
                <circle
                  key={idx}
                  cx={bx}
                  cy={by}
                  r={idx % 3 === 0 ? 3.5 : 2.3}
                  fill="#FFFFFF"
                  stroke="#0284C7"
                  strokeWidth="1.2"
                />
              );
            })}

            {/* Flask outline */}
            <path
              d="M 100 54 L 102 64 L 102 96 L 62 186 Q 58 196 68 196 L 172 196 Q 182 196 178 186 L 138 96 L 138 64 L 140 54"
              fill="none"
              stroke="#70234A"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect x="52" y="198" width="136" height="7" rx="3.5" fill="#F1D5E3" />
          </svg>

          <div className="mt-2 space-y-1 text-center text-xs">
            <p className="font-semibold text-ink">{result.surfaceAreaLabelVi}</p>
            <p className="text-ink-muted">
              HCl {result.concM.toFixed(1)} M · {result.tempC} °C ·{' '}
              {result.hasCatalyst ? 'Có chất xúc tác' : 'Không xúc tác'}
            </p>
          </div>
        </div>

        {/* SVG Gas Evolution Curve */}
        <div className="rounded-[var(--radius-card)] border border-border-strong/70 bg-white/90 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">Đồ thị thể tích khí CO₂ thoát ra theo thời gian</span>
            <span className="font-mono text-primary font-semibold">
              v_rel = ×{result.vRel.toFixed(2)}
            </span>
          </div>

          <svg
            viewBox="0 0 380 232"
            role="img"
            aria-label={`Đồ thị thể tích khí CO2 theo thời gian từ 0 đến 120 giây. Tốc độ tương đối gấp ${result.vRel.toFixed(2)} lần chuẩn, thời gian bán phản ứng ${result.tHalfSec.toFixed(1)} giây`}
            className="h-auto w-full"
          >
            {/* Horizontal grid */}
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line
                  x1={plotLeft}
                  y1={toY(v)}
                  x2={plotRight}
                  y2={toY(v)}
                  stroke="#E8A6C6"
                  strokeOpacity="0.45"
                  strokeDasharray={v === 50 ? '4 3' : undefined}
                />
                <text
                  x={plotLeft - 8}
                  y={toY(v) + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#70234A"
                  fontFamily="monospace"
                >
                  {v}
                </text>
              </g>
            ))}

            {/* Axes */}
            <line x1={plotLeft} y1={plotTop} x2={plotLeft} y2={plotBottom} stroke="#70234A" strokeWidth="1.8" />
            <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} stroke="#70234A" strokeWidth="1.8" />

            {[0, 30, 60, 90, 120].map((t) => (
              <text
                key={t}
                x={toX(t)}
                y={plotBottom + 15}
                textAnchor="middle"
                fontSize="10"
                fill="#70234A"
                fontFamily="monospace"
              >
                {t}s
              </text>
            ))}
            <text x={(plotLeft + plotRight) / 2} y="226" textAnchor="middle" fontSize="10" fontWeight="600" fill="#70234A">
              Thời gian phản ứng t (giây)
            </text>
            <text
              x="14"
              y={(plotTop + plotBottom) / 2}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#70234A"
              transform={`rotate(-90 14 ${(plotTop + plotBottom) / 2})`}
            >
              V CO₂ (mL)
            </text>

            {/* Reference baseline curve */}
            <polyline
              fill="none"
              stroke="#94A3B8"
              strokeWidth="1.8"
              strokeDasharray="5 4"
              points={basePolyline}
            />

            {/* Active curve */}
            <polyline
              fill="none"
              stroke="#B93670"
              strokeWidth="2.8"
              strokeLinejoin="round"
              points={activePolyline}
            />

            {/* Half-time marker (50 mL) */}
            {result.tHalfSec <= 120 ? (
              <g>
                <line
                  x1={toX(result.tHalfSec)}
                  y1={toY(50)}
                  x2={toX(result.tHalfSec)}
                  y2={plotBottom}
                  stroke="#B93670"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle cx={toX(result.tHalfSec)} cy={toY(50)} r="5" fill="#70234A" stroke="#FFFFFF" strokeWidth="1.8" />
                <text
                  x={Math.min(plotRight - 46, toX(result.tHalfSec) + 8)}
                  y={toY(50) - 6}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#70234A"
                  fontFamily="monospace"
                >
                  t₁/₂ = {result.tHalfSec.toFixed(1)}s
                </text>
              </g>
            ) : null}
          </svg>

          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 bg-primary" aria-hidden="true" />
              Thí nghiệm hiện tại
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-slate-400" aria-hidden="true" />
              Điều kiện chuẩn (1,0 M · 20 °C · Cục · Không xúc tác)
            </span>
          </div>
        </div>
      </div>

      {/* Factor breakdown */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-bg/70 p-3">
          <p className="text-xs text-ink-muted">Tốc độ tương đối</p>
          <p className="mt-1 font-mono text-xl font-bold text-primary tabular-nums">
            ×{result.vRel.toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg/70 p-3">
          <p className="text-xs text-ink-muted">Thời gian đạt 50% khí (t₁/₂)</p>
          <p className="mt-1 font-mono text-xl font-bold text-ink tabular-nums">
            {result.tHalfSec.toFixed(1)} s
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg/70 p-3">
          <p className="text-xs text-ink-muted">Hệ số Nồng độ × Nhiệt độ</p>
          <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
            ×{result.concFactor.toFixed(2)} · ×{result.tempFactor.toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-bg/70 p-3">
          <p className="text-xs text-ink-muted">Hệ số Bề mặt × Xúc tác</p>
          <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
            ×{result.surfaceFactor.toFixed(1)} · ×{result.catalystFactor.toFixed(1)}
          </p>
        </div>
      </div>
    </div>
  );
}
