import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Move3d, Pause, Play, RotateCcw } from 'lucide-react';
import { ChemFormula } from '@/components/chemistry/ChemFormula';
import {
  MOLECULES,
  MOLECULE_ORDER,
  projectPoint3D,
  rotatePoint3D,
  type AtomSpec,
  type ElementKind,
  type MoleculeId,
  type ProjectedPoint,
} from '@/components/chemistry/molecules';
import { cn } from '@/lib/utils';

export interface MoleculeViewerProps {
  initialMolecule?: MoleculeId;
  className?: string;
  compact?: boolean;
}

const VIEWBOX_WIDTH = 560;
const VIEWBOX_HEIGHT = 400;
const STAGE_CX = VIEWBOX_WIDTH / 2;
const STAGE_CY = 178;
const CAMERA_Z = 8.4;
const FOV = 7.4;

const STAGE_SCALE: Record<MoleculeId, number> = {
  ethanol: 49,
  water: 104,
  methane: 80,
  co2: 84,
  nh3: 92,
  ethene: 70,
};

const MAX_PITCH = Math.PI / 2 - 0.14;
const KEYBOARD_STEP = 0.18;
const DRAG_SENSITIVITY = 0.0085;
const AUTO_ROTATE_SPEED = 0.42; // rad/s

interface ProjectedAtom {
  atom: AtomSpec;
  projected: ProjectedPoint;
  screenRadius: number;
}

type RenderPrimitive =
  | {
      kind: 'atom';
      key: string;
      z: number;
      data: ProjectedAtom;
    }
  | {
      kind: 'bond';
      key: string;
      z: number;
      from: ProjectedAtom;
      to: ProjectedAtom;
      order: 1 | 2;
    };

function clampPitch(value: number): number {
  return Math.max(-MAX_PITCH, Math.min(MAX_PITCH, value));
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getElementLabelColor(element: ElementKind): string {
  if (element === 'H') {
    return '#70234A';
  }
  return '#FFF9FB';
}

interface BondCylinderPolygons {
  body: string;
  highlight: string;
  shadow: string;
}

function buildCylinderPolygons(
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  nx: number,
  ny: number,
  w1: number,
  w2: number,
): BondCylinderPolygons {
  const body = `${(sx + nx * w1).toFixed(2)},${(sy + ny * w1).toFixed(2)} ${(ex + nx * w2).toFixed(2)},${(ey + ny * w2).toFixed(2)} ${(ex - nx * w2).toFixed(2)},${(ey - ny * w2).toFixed(2)} ${(sx - nx * w1).toFixed(2)},${(sy - ny * w1).toFixed(2)}`;

  // Specular strip shifted toward upper-left normal
  const hiOuter1 = w1 * 0.68;
  const hiInner1 = w1 * 0.1;
  const hiOuter2 = w2 * 0.68;
  const hiInner2 = w2 * 0.1;
  const highlight = `${(sx + nx * hiOuter1).toFixed(2)},${(sy + ny * hiOuter1).toFixed(2)} ${(ex + nx * hiOuter2).toFixed(2)},${(ey + ny * hiOuter2).toFixed(2)} ${(ex + nx * hiInner2).toFixed(2)},${(ey + ny * hiInner2).toFixed(2)} ${(sx + nx * hiInner1).toFixed(2)},${(sy + ny * hiInner1).toFixed(2)}`;

  // Lower-right shadow strip for cylindrical curvature
  const shInner1 = w1 * 0.28;
  const shInner2 = w2 * 0.28;
  const shadow = `${(sx - nx * shInner1).toFixed(2)},${(sy - ny * shInner1).toFixed(2)} ${(ex - nx * shInner2).toFixed(2)},${(ey - ny * shInner2).toFixed(2)} ${(ex - nx * w2).toFixed(2)},${(ey - ny * w2).toFixed(2)} ${(sx - nx * w1).toFixed(2)},${(sy - ny * w1).toFixed(2)}`;

  return { body, highlight, shadow };
}

function computeBondPolygons(
  from: ProjectedAtom,
  to: ProjectedAtom,
  order: 1 | 2 = 1,
): BondCylinderPolygons[] | null {
  const dx = to.projected.x - from.projected.x;
  const dy = to.projected.y - from.projected.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 2.5) {
    return null;
  }

  const ux = dx / dist;
  const uy = dy / dist;
  // Normal pointing roughly up-left for cylindrical highlight placement
  let nx = -uy;
  let ny = ux;
  if (nx * -0.6 + ny * -0.8 < 0) {
    nx = -nx;
    ny = -ny;
  }

  const trimFactor = order === 2 ? 0.5 : 0.42;
  const trimStart = Math.min(from.screenRadius * trimFactor, dist * 0.35);
  const trimEnd = Math.min(to.screenRadius * trimFactor, dist * 0.35);

  const sx = from.projected.x + ux * trimStart;
  const sy = from.projected.y + uy * trimStart;
  const ex = to.projected.x - ux * trimEnd;
  const ey = to.projected.y - uy * trimEnd;

  if (order === 2) {
    const w1 = Math.max(2.1, 3.0 * from.projected.depthScale);
    const w2 = Math.max(2.1, 3.0 * to.projected.depthScale);
    const off1 = Math.max(3.6, 5.0 * from.projected.depthScale);
    const off2 = Math.max(3.6, 5.0 * to.projected.depthScale);

    return [
      buildCylinderPolygons(
        sx + nx * off1,
        sy + ny * off1,
        ex + nx * off2,
        ey + ny * off2,
        nx,
        ny,
        w1,
        w2,
      ),
      buildCylinderPolygons(
        sx - nx * off1,
        sy - ny * off1,
        ex - nx * off2,
        ey - ny * off2,
        nx,
        ny,
        w1,
        w2,
      ),
    ];
  }

  const w1 = Math.max(3.1, 4.7 * from.projected.depthScale);
  const w2 = Math.max(3.1, 4.7 * to.projected.depthScale);

  return [buildCylinderPolygons(sx, sy, ex, ey, nx, ny, w1, w2)];
}

export function MoleculeViewer({
  initialMolecule = 'ethanol',
  className,
  compact = false,
}: MoleculeViewerProps) {
  const uid = useId().replace(/:/g, '');
  const gradC = `${uid}-atom-c`;
  const gradO = `${uid}-atom-o`;
  const gradN = `${uid}-atom-n`;
  const gradH = `${uid}-atom-h`;
  const gradShadow = `${uid}-contact-shadow`;

  const [moleculeId, setMoleculeId] = useState<MoleculeId>(initialMolecule);
  const molecule = MOLECULES[moleculeId];

  const [rotation, setRotation] = useState<{ x: number; y: number }>(
    () => ({ ...MOLECULES[initialMolecule].defaultRotation }),
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(() => !prefersReducedMotion());
  const [isDragging, setIsDragging] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden,
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number | null;
    lastX: number;
    lastY: number;
  }>({ pointerId: null, lastX: 0, lastY: 0 });

  // Respect runtime changes to prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsPlaying(false);
      }
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Pause animation when tab/window is hidden
  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    const handleVisibility = () => {
      setIsPageVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Pause animation when scrolled offscreen
  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsInView(entry.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Auto-rotation loop via requestAnimationFrame
  useEffect(() => {
    if (!isPlaying || isDragging || !isInView || !isPageVisible) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      setRotation((prev) => ({
        x: prev.x,
        y: prev.y + AUTO_ROTATE_SPEED * dt,
      }));
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, isDragging, isInView, isPageVisible]);

  const handleSelectMolecule = useCallback((nextId: MoleculeId) => {
    setMoleculeId(nextId);
    setRotation({ ...MOLECULES[nextId].defaultRotation });
  }, []);

  const handleReset = useCallback(() => {
    setRotation({ ...MOLECULES[moleculeId].defaultRotation });
  }, [moleculeId]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handlePointerDown = useCallback((event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
    };
    setIsDragging(true);
  }, []);

  const handlePointerMove = useCallback((event: PointerEvent<SVGSVGElement>) => {
    if (dragRef.current.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - dragRef.current.lastX;
    const dy = event.clientY - dragRef.current.lastY;
    dragRef.current.lastX = event.clientX;
    dragRef.current.lastY = event.clientY;

    setRotation((prev) => ({
      x: clampPitch(prev.x - dy * DRAG_SENSITIVITY),
      y: prev.y + dx * DRAG_SENSITIVITY,
    }));
  }, []);

  const finishDrag = useCallback((event: PointerEvent<SVGSVGElement>) => {
    if (dragRef.current.pointerId !== event.pointerId) {
      return;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current.pointerId = null;
    setIsDragging(false);
  }, []);

  const handleStageKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          setRotation((prev) => ({ ...prev, y: prev.y - KEYBOARD_STEP }));
          break;
        case 'ArrowRight':
          event.preventDefault();
          setRotation((prev) => ({ ...prev, y: prev.y + KEYBOARD_STEP }));
          break;
        case 'ArrowUp':
          event.preventDefault();
          setRotation((prev) => ({ ...prev, x: clampPitch(prev.x + KEYBOARD_STEP) }));
          break;
        case 'ArrowDown':
          event.preventDefault();
          setRotation((prev) => ({ ...prev, x: clampPitch(prev.x - KEYBOARD_STEP) }));
          break;
        case ' ':
          event.preventDefault();
          setIsPlaying((prev) => !prev);
          break;
        case 'r':
        case 'R':
          event.preventDefault();
          setRotation({ ...MOLECULES[moleculeId].defaultRotation });
          break;
        default:
          break;
      }
    },
    [moleculeId],
  );

  const { primitives, shadowRx } = useMemo(() => {
    const scale = STAGE_SCALE[moleculeId];
    const projectedMap = new Map<string, ProjectedAtom>();
    let minX = VIEWBOX_WIDTH;
    let maxX = 0;

    for (const atom of molecule.atoms) {
      const rotated = rotatePoint3D(atom.position, rotation.x, rotation.y);
      const projected = projectPoint3D(rotated, {
        fov: FOV,
        cameraZ: CAMERA_Z,
        scale,
        cx: STAGE_CX,
        cy: STAGE_CY,
      });
      const screenRadius = atom.radius * projected.depthScale;
      minX = Math.min(minX, projected.x - screenRadius);
      maxX = Math.max(maxX, projected.x + screenRadius);
      projectedMap.set(atom.id, { atom, projected, screenRadius });
    }

    const items: RenderPrimitive[] = [];

    for (const bond of molecule.bonds) {
      const from = projectedMap.get(bond.from);
      const to = projectedMap.get(bond.to);
      if (!from || !to) {
        continue;
      }
      items.push({
        kind: 'bond',
        key: bond.id,
        z: (from.projected.z + to.projected.z) / 2 - 0.001,
        from,
        to,
        order: bond.order ?? 1,
      });
    }

    for (const item of projectedMap.values()) {
      items.push({
        kind: 'atom',
        key: item.atom.id,
        z: item.projected.z,
        data: item,
      });
    }

    items.sort((a, b) => a.z - b.z);

    const span = Math.max(110, maxX - minX);
    const computedShadowRx = Math.min(155, Math.max(66, span * 0.42));

    return { primitives: items, shadowRx: computedShadowRx };
  }, [molecule, moleculeId, rotation.x, rotation.y]);

  const elementGradient = (element: ElementKind): string => {
    if (element === 'C') return `url(#${gradC})`;
    if (element === 'O') return `url(#${gradO})`;
    if (element === 'N') return `url(#${gradN})`;
    return `url(#${gradH})`;
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        'chemora-glass-strong rounded-[var(--radius-stage)] p-4 sm:p-5',
        className,
      )}
    >
      {/* Top toolbar: molecule switcher + playback/reset controls */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="group"
          aria-label="Chọn mô hình phân tử 3D"
          className="flex flex-wrap items-center gap-1.5 sm:gap-2"
        >
          {MOLECULE_ORDER.map((id) => {
            const spec = MOLECULES[id];
            const isSelected = id === moleculeId;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectMolecule(id)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:py-2 sm:text-sm',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                    : 'border-border-strong/75 bg-surface-pastel/60 text-ink hover:border-border-strong hover:bg-surface-pastel',
                )}
              >
                <span>{spec.shortLabel}</span>
                <span
                  className={cn(
                    'text-[0.82em] opacity-90',
                    isSelected ? 'text-primary-foreground' : 'text-primary',
                  )}
                >
                  <ChemFormula formula={spec.formulaTex} />
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-pressed={!isPlaying}
            aria-label={isPlaying ? 'Tạm dừng xoay tự động' : 'Tiếp tục xoay tự động'}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border-strong/80 bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-pastel sm:text-sm"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
                <span>Tạm dừng</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
                <span>Xoay tiếp</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            aria-label="Đặt lại góc nhìn mặc định"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border-strong/80 bg-surface px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-pastel sm:text-sm"
          >
            <RotateCcw className="h-4 w-4 text-primary" strokeWidth={1.6} aria-hidden="true" />
            <span className="hidden sm:inline">Đặt lại</span>
          </button>
        </div>
      </div>

      {/* Center 3D interactive stage */}
      <div
        tabIndex={0}
        role="region"
        aria-roledescription="Mô hình phân tử 3D tương tác"
        aria-label={`Mô hình phân tử 3D ${molecule.nameVi} (${molecule.formulaPlain}). Kéo bằng chuột hoặc chạm để xoay, dùng các phím mũi tên để xoay góc nhìn, phím Space để tạm dừng hoặc xoay tiếp, phím R để đặt lại.`}
        onKeyDown={handleStageKeyDown}
        className="relative overflow-hidden rounded-[1.5rem] border border-powder-pink/65 bg-white-rose bg-lab-grid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <svg
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          role="img"
          aria-label={`Mô hình cầu–que 3D của ${molecule.nameVi} (${molecule.formulaPlain}), ${molecule.bondAngleLabel}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className={cn(
            'block w-full select-none touch-none cursor-grab active:cursor-grabbing',
            compact ? 'max-h-[290px]' : 'max-h-[380px]',
          )}
        >
          <defs>
            {/* Carbon (C): deep plum-rose 3D sphere */}
            <radialGradient id={gradC} cx="36%" cy="32%" fx="32%" fy="28%" r="68%">
              <stop offset="0%" stopColor="#8D3B63" />
              <stop offset="46%" stopColor="#4F1834" />
              <stop offset="86%" stopColor="#2C0B1C" />
              <stop offset="100%" stopColor="#1D0612" />
            </radialGradient>

            {/* Oxygen (O): rich deep-rose 3D sphere */}
            <radialGradient id={gradO} cx="36%" cy="32%" fx="32%" fy="28%" r="68%">
              <stop offset="0%" stopColor="#EA7BA9" />
              <stop offset="48%" stopColor="#B93670" />
              <stop offset="86%" stopColor="#6F1B42" />
              <stop offset="100%" stopColor="#521230" />
            </radialGradient>

            {/* Nitrogen (N): CPK blue 3D sphere */}
            <radialGradient id={gradN} cx="36%" cy="32%" fx="32%" fy="28%" r="68%">
              <stop offset="0%" stopColor="#7C9BFF" />
              <stop offset="48%" stopColor="#3050F8" />
              <stop offset="86%" stopColor="#1A2E9C" />
              <stop offset="100%" stopColor="#101E6B" />
            </radialGradient>

            {/* Hydrogen (H): pearlescent white-rose 3D sphere */}
            <radialGradient id={gradH} cx="36%" cy="30%" fx="32%" fy="26%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="52%" stopColor="#FCE4EF" />
              <stop offset="88%" stopColor="#D99AB9" />
              <stop offset="100%" stopColor="#C47DA1" />
            </radialGradient>

            {/* Local grounded contact shadow under the physical model */}
            <radialGradient id={gradShadow} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#70234A" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#70234A" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#70234A" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Grounded contact shadow */}
          <ellipse
            cx={STAGE_CX}
            cy={330}
            rx={shadowRx}
            ry={16}
            fill={`url(#${gradShadow})`}
          />

          {/* Depth-sorted bonds and atoms */}
          {primitives.map((item) => {
            if (item.kind === 'bond') {
              const cylinders = computeBondPolygons(item.from, item.to, item.order);
              if (!cylinders) {
                return null;
              }
              const depthFade = Math.max(0.76, Math.min(1, 0.88 + item.z * 0.05));
              return (
                <g key={item.key} opacity={depthFade}>
                  {cylinders.map((polys, idx) => (
                    <g key={`${item.key}-${idx}`}>
                      <polygon
                        points={polys.body}
                        fill="#9D5A7B"
                        stroke="#70234A"
                        strokeOpacity="0.22"
                        strokeWidth="0.7"
                        strokeLinejoin="round"
                      />
                      <polygon points={polys.highlight} fill="#FCE4EF" fillOpacity="0.72" />
                      <polygon points={polys.shadow} fill="#70234A" fillOpacity="0.28" />
                    </g>
                  ))}
                </g>
              );
            }

            const { atom, projected, screenRadius } = item.data;
            const depthOpacity = Math.max(0.86, Math.min(1, 0.94 + projected.z * 0.03));
            const showLabel =
              (atom.element === 'H' && screenRadius >= 11.5) ||
              (atom.element !== 'H' && screenRadius >= 13.5);

            return (
              <g key={item.key} opacity={depthOpacity}>
                <circle
                  cx={projected.x}
                  cy={projected.y}
                  r={screenRadius}
                  fill={elementGradient(atom.element)}
                  stroke={
                    atom.element === 'H'
                      ? '#D99AB9'
                      : atom.element === 'N'
                        ? '#1A2E9C'
                        : '#70234A'
                  }
                  strokeOpacity={atom.element === 'H' ? 0.9 : 0.25}
                  strokeWidth={atom.element === 'H' ? 1 : 0.75}
                />
                {/* Crisp top-left specular gleam */}
                <ellipse
                  cx={projected.x - screenRadius * 0.3}
                  cy={projected.y - screenRadius * 0.32}
                  rx={screenRadius * 0.24}
                  ry={screenRadius * 0.14}
                  transform={`rotate(-32 ${(projected.x - screenRadius * 0.3).toFixed(2)} ${(projected.y - screenRadius * 0.32).toFixed(2)})`}
                  fill="#FFFFFF"
                  fillOpacity={atom.element === 'H' ? 0.7 : 0.3}
                />
                {showLabel ? (
                  <text
                    x={projected.x}
                    y={projected.y + screenRadius * 0.06}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={getElementLabelColor(atom.element)}
                    fontSize={Math.max(10, Math.round(screenRadius * 0.56))}
                    fontWeight={700}
                    fontFamily="var(--font-display)"
                    style={{ pointerEvents: 'none' }}
                  >
                    {atom.element}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>

        {/* Bottom-left compact info badge */}
        <div className="chemora-glass-strong pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-[1rem] px-3.5 py-2 sm:max-w-[calc(100%-11.5rem)]">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-display text-sm font-bold text-ink">{molecule.nameVi}</span>
            <ChemFormula
              formula={molecule.formulaTex}
              className="text-sm font-semibold text-primary"
            />
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-ink-muted tabular-nums sm:text-xs">
            {molecule.molarMass} <span aria-hidden="true">·</span> {molecule.bondAngleLabel}
          </p>
        </div>

        {/* Bottom-right subtle interaction hint pill */}
        <div
          aria-hidden="true"
          className="chemora-glass pointer-events-none absolute right-3 bottom-3 hidden items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] font-semibold text-ink sm:inline-flex"
        >
          <Move3d className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
          <span>Kéo để xoay 360°</span>
        </div>
      </div>

      {/* Bottom legend row */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full border border-ink/25"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #8D3B63 0%, #4F1834 55%, #2C0B1C 100%)',
              }}
            />
            Carbon (C)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full border border-primary/30"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #EA7BA9 0%, #B93670 55%, #6F1B42 100%)',
              }}
            />
            Oxygen (O)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full border border-[#1A2E9C]/35"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #7C9BFF 0%, #3050F8 55%, #1A2E9C 100%)',
              }}
            />
            Nitrogen (N)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full border border-[#D99AB9]"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #FFFFFF 0%, #FCE4EF 60%, #D99AB9 100%)',
              }}
            />
            Hydrogen (H)
          </span>
        </div>

        <span className="text-[11px] font-medium text-ink-muted sm:text-xs">
          Mô hình cầu–que chuẩn hóa trị
        </span>
      </div>
    </div>
  );
}
