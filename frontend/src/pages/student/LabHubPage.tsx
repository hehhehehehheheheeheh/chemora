import { useId, useMemo, useState } from 'react';
import {
  Atom,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  FlaskConical,
  Grid3x3,
  Lightbulb,
  Loader2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ApiError } from '@/api/httpClient';
import {
  useDeleteStudentLabResult,
  useSaveStudentLabResult,
  useStudentLabResults,
  type LabParametersMap,
} from '@/api/labResults.api';
import { ChemFormula } from '@/components/chemistry/ChemFormula';
import { ChemMarkdown } from '@/components/chemistry/ChemMarkdown';
import { LabCallout } from '@/components/chemistry/LabCallout';
import {
  AtomicStructureVisual,
  ChemicalBondingVisual,
  IndicatorColorsVisual,
  NeutralizationVisual,
  PhScaleVisual,
  ReactionRateVisual,
} from '@/components/chemistry/LabSimulationVisuals';
import { MoleculeViewer } from '@/components/chemistry/MoleculeViewer';
import { PeriodicTable } from '@/components/chemistry/PeriodicTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import {
  BONDING_PAIR_IDS,
  FIRST_20_ELEMENTS,
  INDICATOR_OPTIONS,
  LAB_SIMULATIONS,
  LAB_SIMULATION_MAP,
  PH_SOLUTION_PRESETS,
  computeAtomicStructure,
  computeChemicalBonding,
  computeIndicatorColor,
  computeNeutralization,
  computePhScale,
  computeReactionRate,
  type BondingPairId,
  type IndicatorId,
  type LabSimulationId,
  type SurfaceAreaKind,
} from '@/data/labSimulations';

type LabHubTabId = 'simulations' | 'periodic_table' | 'molecules_3d';

interface SimParamsState {
  ph_scale: { ph: number };
  indicator_colors: { ph: number; indicator: IndicatorId };
  neutralization: {
    acidConcM: number;
    acidVolMl: number;
    baseConcM: number;
    baseVolMl: number;
  };
  atomic_structure: { protons: number; neutrons: number; electrons: number };
  chemical_bonding: { pairId: BondingPairId };
  reaction_rate: {
    concM: number;
    tempC: number;
    surfaceArea: SurfaceAreaKind;
    hasCatalyst: boolean;
  };
}

const DEFAULT_SIM_PARAMS: SimParamsState = {
  ph_scale: { ph: 7.0 },
  indicator_colors: { ph: 7.0, indicator: 'phenolphthalein' },
  neutralization: {
    acidConcM: 0.1,
    acidVolMl: 25,
    baseConcM: 0.1,
    baseVolMl: 15,
  },
  atomic_structure: { protons: 11, neutrons: 12, electrons: 11 },
  chemical_bonding: { pairId: 'h2o' },
  reaction_rate: {
    concM: 1.0,
    tempC: 20,
    surfaceArea: 'chunk',
    hasCatalyst: false,
  },
};

function gradeBadgeVariant(gradeId: 10 | 11 | 12): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 10) return 'grade10';
  if (gradeId === 11) return 'grade11';
  return 'grade12';
}

function formatSavedTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatParametersSummary(simId: LabSimulationId, params: LabParametersMap): string {
  switch (simId) {
    case 'ph_scale':
      return `pH = ${params.ph ?? '—'}`;
    case 'indicator_colors':
      return `pH = ${params.ph ?? '—'} · Chỉ thị: ${String(params.indicator ?? '—')}`;
    case 'neutralization':
      return `HCl ${params.acidConcM ?? '—'} M (${params.acidVolMl ?? '—'} mL) + NaOH ${params.baseConcM ?? '—'} M (${params.baseVolMl ?? '—'} mL)`;
    case 'atomic_structure':
      return `Z = ${params.protons ?? '—'}, N = ${params.neutrons ?? '—'}, e = ${params.electrons ?? '—'}`;
    case 'chemical_bonding':
      return `Hợp chất: ${String(params.pairId ?? '—').toUpperCase()}`;
    case 'reaction_rate':
      return `HCl ${params.concM ?? '—'} M · ${params.tempC ?? '—'} °C · Bề mặt: ${String(params.surfaceArea ?? '—')} · Xúc tác: ${params.hasCatalyst ? 'Có' : 'Không'}`;
  }
}

export function LabHubPage() {
  const tabBaseId = useId();
  const [activeTab, setActiveTab] = useState<LabHubTabId>('simulations');
  const [activeSimId, setActiveSimId] = useState<LabSimulationId>('ph_scale');

  const [params, setParams] = useState<SimParamsState>(DEFAULT_SIM_PARAMS);
  const [predictions, setPredictions] = useState<Partial<Record<LabSimulationId, string>>>({});
  const [observations, setObservations] = useState<Partial<Record<LabSimulationId, string>>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [checkedSims, setCheckedSims] = useState<Partial<Record<LabSimulationId, boolean>>>({});
  const [saveBanner, setSaveBanner] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [logsExpanded, setLogsExpanded] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  const allLabResultsQuery = useStudentLabResults();
  const saveResultMutation = useSaveStudentLabResult();
  const deleteResultMutation = useDeleteStudentLabResult();

  const completedSimIds = useMemo(() => {
    const ids = allLabResultsQuery.data?.completed_simulation_ids;
    if (Array.isArray(ids)) {
      return new Set<LabSimulationId>(ids);
    }
    return new Set<LabSimulationId>(
      (allLabResultsQuery.data?.items ?? []).map((item) => item.simulation_id),
    );
  }, [allLabResultsQuery.data]);

  const activeSim = LAB_SIMULATION_MAP[activeSimId];

  const activeSimLogs = useMemo(
    () =>
      (allLabResultsQuery.data?.items ?? []).filter(
        (item) => item.simulation_id === activeSimId,
      ),
    [allLabResultsQuery.data, activeSimId],
  );

  // Live computed simulation results
  const phScaleResult = useMemo(
    () => computePhScale(params.ph_scale.ph),
    [params.ph_scale.ph],
  );

  const indicatorResult = useMemo(
    () =>
      computeIndicatorColor(params.indicator_colors.ph, params.indicator_colors.indicator),
    [params.indicator_colors.ph, params.indicator_colors.indicator],
  );

  const neutralizationMaxBaseVol = 60;
  const neutralizationResult = useMemo(
    () => computeNeutralization(params.neutralization),
    [params.neutralization],
  );

  const atomicResult = useMemo(
    () => computeAtomicStructure(params.atomic_structure),
    [params.atomic_structure],
  );

  const bondingResult = useMemo(
    () => computeChemicalBonding(params.chemical_bonding.pairId),
    [params.chemical_bonding.pairId],
  );

  const reactionRateResult = useMemo(
    () => computeReactionRate(params.reaction_rate),
    [params.reaction_rate],
  );

  // Quick check evaluation for the active simulation
  const isActiveSimChecked = Boolean(checkedSims[activeSimId]);
  const allQuestionsAnswered = activeSim.check_questions.every((q) => Boolean(selectedAnswers[q.id]));
  const correctQuestionCount = activeSim.check_questions.filter(
    (q) => selectedAnswers[q.id] === q.correctOptionId,
  ).length;
  const isCheckPassed =
    isActiveSimChecked && correctQuestionCount === activeSim.check_questions.length;

  const handleSelectSimulation = (simId: LabSimulationId) => {
    setActiveSimId(simId);
    setSaveBanner(null);
  };

  const handleResetActiveSim = () => {
    setParams((prev) => ({
      ...prev,
      [activeSimId]: DEFAULT_SIM_PARAMS[activeSimId],
    }));
  };

  const handleSelectOption = (questionId: string, optionId: 'A' | 'B' | 'C' | 'D') => {
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionId }));
    setCheckedSims((prev) => ({ ...prev, [activeSimId]: false }));
  };

  const handleCheckAnswers = () => {
    if (!allQuestionsAnswered) return;
    setCheckedSims((prev) => ({ ...prev, [activeSimId]: true }));
  };

  const getCurrentParametersMap = (): LabParametersMap => {
    switch (activeSimId) {
      case 'ph_scale':
        return { ph: params.ph_scale.ph };
      case 'indicator_colors':
        return {
          ph: params.indicator_colors.ph,
          indicator: params.indicator_colors.indicator,
        };
      case 'neutralization':
        return {
          acidConcM: params.neutralization.acidConcM,
          acidVolMl: params.neutralization.acidVolMl,
          baseConcM: params.neutralization.baseConcM,
          baseVolMl: params.neutralization.baseVolMl,
        };
      case 'atomic_structure':
        return {
          protons: params.atomic_structure.protons,
          neutrons: params.atomic_structure.neutrons,
          electrons: params.atomic_structure.electrons,
        };
      case 'chemical_bonding':
        return { pairId: params.chemical_bonding.pairId };
      case 'reaction_rate':
        return {
          concM: params.reaction_rate.concM,
          tempC: params.reaction_rate.tempC,
          surfaceArea: params.reaction_rate.surfaceArea,
          hasCatalyst: params.reaction_rate.hasCatalyst,
        };
    }
  };

  const handleSaveLabResult = () => {
    setSaveBanner(null);
    const predictionText = (predictions[activeSimId] ?? '').trim();
    const observationNote = (observations[activeSimId] ?? '').trim();

    saveResultMutation.mutate(
      {
        simulation_id: activeSimId,
        prediction_text: predictionText || null,
        parameters_json: getCurrentParametersMap(),
        observation_note: observationNote || null,
        check_passed: isCheckPassed,
      },
      {
        onSuccess: () => {
          setSaveBanner({
            kind: 'success',
            message: 'Đã lưu kết quả thí nghiệm vào nhật ký học tập của bạn.',
          });
          setLogsExpanded(true);
        },
        onError: (err) => {
          setSaveBanner({
            kind: 'error',
            message:
              err instanceof ApiError
                ? err.message
                : 'Không thể lưu kết quả thí nghiệm lúc này. Vui lòng thử lại.',
          });
        },
      },
    );
  };

  const handleDeleteLog = (logId: string) => {
    setDeletingLogId(logId);
    deleteResultMutation.mutate(logId, {
      onError: (err) => {
        setSaveBanner({
          kind: 'error',
          message:
            err instanceof ApiError
              ? err.message
              : 'Không thể xóa mục nhật ký này lúc này.',
        });
      },
      onSettled: () => {
        setDeletingLogId((cur) => (cur === logId ? null : cur));
      },
    });
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="pink">CHEMORA LAB</Badge>
          <Badge variant="lavender">Hóa học THPT 10–12</Badge>
          <Badge variant="outline" className="font-mono tabular-nums">
            Đã hoàn thành {completedSimIds.size}/6 mô phỏng
          </Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-ink sm:text-3xl">
          Phòng thí nghiệm Hóa học ảo
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
          Trực quan hóa các hiện tượng Hóa học trọng tâm bằng thí nghiệm ảo an toàn theo quy trình
          khoa học 5 bước, kết hợp Bảng tuần hoàn 118 nguyên tố và Mô hình phân tử 3D.
        </p>
      </header>

      {/* Top Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Các khu vực phòng thí nghiệm ảo"
        className="chemora-glass inline-flex w-full flex-wrap gap-2 rounded-[var(--radius-card)] p-2 sm:w-auto"
      >
        {(
          [
            {
              id: 'simulations',
              label: 'Thí nghiệm ảo (6 mô phỏng)',
              Icon: FlaskConical,
            },
            {
              id: 'periodic_table',
              label: 'Bảng tuần hoàn (118 nguyên tố)',
              Icon: Grid3x3,
            },
            {
              id: 'molecules_3d',
              label: 'Mô hình phân tử 3D',
              Icon: Atom,
            },
          ] as const
        ).map(({ id, label, Icon }) => {
          const selected = activeTab === id;
          return (
            <button
              key={id}
              id={`${tabBaseId}-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${tabBaseId}-panel-${id}`}
              onClick={() => setActiveTab(id)}
              className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors sm:flex-initial ${
                selected
                  ? 'bg-primary text-primary-foreground shadow-[0_6px_18px_-6px_rgba(185,54,112,0.45)]'
                  : 'text-ink-muted hover:bg-surface-pastel/80 hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panel 1: 6 Virtual Lab Simulations */}
      {activeTab === 'simulations' ? (
        <div
          id={`${tabBaseId}-panel-simulations`}
          role="tabpanel"
          aria-labelledby={`${tabBaseId}-tab-simulations`}
          className="space-y-8"
        >
          {/* 6 Simulation Selector Cards */}
          <section aria-label="Danh sách 6 thí nghiệm ảo" className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {LAB_SIMULATIONS.map((sim) => {
                const isSelected = sim.id === activeSimId;
                const isCompleted = completedSimIds.has(sim.id);

                return (
                  <button
                    key={sim.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectSimulation(sim.id)}
                    className={`chemora-card-lift flex flex-col justify-between rounded-[var(--radius-card)] border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-primary bg-surface-pink/75 ring-2 ring-primary/20'
                        : 'border-border bg-surface hover:border-border-strong'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface-pastel font-mono text-xs font-bold text-primary">
                            {sim.number}
                          </span>
                          <Badge variant={gradeBadgeVariant(sim.grade_id)}>
                            Hóa {sim.grade_id}
                          </Badge>
                        </div>

                        {isCompleted ? (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                            <span>Đã hoàn thành</span>
                          </Badge>
                        ) : (
                          <Badge variant="outline">Chưa lưu</Badge>
                        )}
                      </div>

                      <div className="space-y-1">
                        <h2 className="font-display text-base font-semibold leading-snug text-ink">
                          {sim.title}
                        </h2>
                        <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
                          {sim.short_desc}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-xs font-medium text-primary">
                      {isSelected ? 'Đang mở trên bàn thí nghiệm' : 'Chọn để thực hành'}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-dashed border-border-strong/75 bg-surface-pastel/45 px-4 py-3 text-xs text-ink-muted">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.7} />
              <p>
                <strong className="font-semibold text-ink">Lộ trình mở rộng CHEMORA LAB:</strong> 6
                mô phỏng nâng cao tiếp theo (pin điện hóa, cân bằng chuyển dịch, phổ khối lượng,
                điện phân, ester hóa và năng lượng hoạt hóa) sẽ tiếp tục được bổ sung trong các
                phiên bản kế tiếp.
              </p>
            </div>
          </section>

          {/* Active Lab Workspace Card (5-step flow) */}
          <Card glass className="overflow-hidden">
            <CardHeader className="border-b border-border/80 bg-white/60">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="pink" className="font-mono">
                      Thí nghiệm {activeSim.number}
                    </Badge>
                    <Badge variant={gradeBadgeVariant(activeSim.grade_id)}>
                      Hóa học {activeSim.grade_id}
                    </Badge>
                    <Badge variant="lavender">{activeSim.topic}</Badge>
                  </div>
                  <CardTitle className="text-xl sm:text-2xl">{activeSim.title}</CardTitle>
                  <CardDescription>{activeSim.short_desc}</CardDescription>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 self-start"
                  onClick={handleResetActiveSim}
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>Đặt lại thông số</span>
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-8 p-5 sm:p-6">
              {/* STEP 1: Prediction */}
              <section aria-labelledby="step-1-heading" className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    1
                  </span>
                  <h3 id="step-1-heading" className="font-display text-base font-semibold text-ink">
                    Dự đoán trước khi thí nghiệm
                  </h3>
                </div>

                <div className="rounded-2xl border border-border-strong/65 bg-surface-pastel/55 p-4 text-sm text-ink-body">
                  <div className="flex items-start gap-2.5">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.7} />
                    <p>{activeSim.prediction_prompt}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="lab-prediction-input">
                    Giả thuyết / dự đoán của bạn (không bắt buộc nhưng nên ghi trước khi kéo thanh trượt)
                  </Label>
                  <textarea
                    id="lab-prediction-input"
                    rows={2}
                    maxLength={500}
                    value={predictions[activeSimId] ?? ''}
                    onChange={(e) =>
                      setPredictions((prev) => ({
                        ...prev,
                        [activeSimId]: e.target.value,
                      }))
                    }
                    placeholder="Ví dụ: Tôi dự đoán khi tăng nhiệt độ thì tốc độ thoát khí tăng nhanh hơn..."
                    className="w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted/65 focus-visible:border-primary focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                  />
                </div>
              </section>

              {/* STEP 2: Controls & Parameters */}
              <section aria-labelledby="step-2-heading" className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      2
                    </span>
                    <h3 id="step-2-heading" className="font-display text-base font-semibold text-ink">
                      Thao tác &amp; Điều chỉnh thông số
                    </h3>
                  </div>
                  <SlidersHorizontal className="h-4 w-4 text-primary" strokeWidth={1.7} />
                </div>

                <div className="rounded-[var(--radius-card)] border border-border bg-white/80 p-4 sm:p-5">
                  {/* Controls for Sim 01: pH Scale */}
                  {activeSimId === 'ph_scale' ? (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="sim-ph-slider">Giá trị pH dung dịch (0,0 – 14,0)</Label>
                          <span className="font-mono text-sm font-bold text-primary tabular-nums">
                            pH = {params.ph_scale.ph.toFixed(1)}
                          </span>
                        </div>
                        <input
                          id="sim-ph-slider"
                          type="range"
                          min={0}
                          max={14}
                          step={0.1}
                          value={params.ph_scale.ph}
                          onChange={(e) =>
                            setParams((prev) => ({
                              ...prev,
                              ph_scale: { ph: Number(e.target.value) },
                            }))
                          }
                          className="h-2.5 w-full cursor-pointer accent-primary"
                        />
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-ink-muted">
                          Chọn nhanh dung dịch mẫu ở 25 °C:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {PH_SOLUTION_PRESETS.map((preset) => (
                            <Button
                              key={preset.id}
                              type="button"
                              variant={
                                Math.abs(params.ph_scale.ph - preset.ph) < 0.05
                                  ? 'default'
                                  : 'outline'
                              }
                              size="sm"
                              onClick={() =>
                                setParams((prev) => ({
                                  ...prev,
                                  ph_scale: { ph: preset.ph },
                                }))
                              }
                            >
                              <span>
                                {preset.label} (pH {preset.ph.toFixed(1)})
                              </span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Controls for Sim 02: Indicator Colors */}
                  {activeSimId === 'indicator_colors' ? (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="sim-ind-ph-slider">Giá trị pH mẫu thử (0,0 – 14,0)</Label>
                          <span className="font-mono text-sm font-bold text-primary tabular-nums">
                            pH = {params.indicator_colors.ph.toFixed(1)}
                          </span>
                        </div>
                        <input
                          id="sim-ind-ph-slider"
                          type="range"
                          min={0}
                          max={14}
                          step={0.1}
                          value={params.indicator_colors.ph}
                          onChange={(e) =>
                            setParams((prev) => ({
                              ...prev,
                              indicator_colors: {
                                ...prev.indicator_colors,
                                ph: Number(e.target.value),
                              },
                            }))
                          }
                          className="h-2.5 w-full cursor-pointer accent-primary"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="sim-indicator-select">Chất chỉ thị tập trung phân tích</Label>
                        <select
                          id="sim-indicator-select"
                          value={params.indicator_colors.indicator}
                          onChange={(e) =>
                            setParams((prev) => ({
                              ...prev,
                              indicator_colors: {
                                ...prev.indicator_colors,
                                indicator: e.target.value as IndicatorId,
                              },
                            }))
                          }
                          className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-4 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                        >
                          {INDICATOR_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.nameVi} — {opt.rangeLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : null}

                  {/* Controls for Sim 03: Neutralization */}
                  {activeSimId === 'neutralization' ? (
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="sim-acid-conc">Nồng độ HCl (M)</Label>
                            <span className="font-mono font-bold text-ink tabular-nums">
                              {params.neutralization.acidConcM.toFixed(2)} M
                            </span>
                          </div>
                          <input
                            id="sim-acid-conc"
                            type="range"
                            min={0.05}
                            max={0.5}
                            step={0.05}
                            value={params.neutralization.acidConcM}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                neutralization: {
                                  ...prev.neutralization,
                                  acidConcM: Number(e.target.value),
                                },
                              }))
                            }
                            className="h-2 w-full cursor-pointer accent-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="sim-acid-vol">Thể tích HCl ban đầu (mL)</Label>
                            <span className="font-mono font-bold text-ink tabular-nums">
                              {params.neutralization.acidVolMl.toFixed(0)} mL
                            </span>
                          </div>
                          <input
                            id="sim-acid-vol"
                            type="range"
                            min={10}
                            max={50}
                            step={5}
                            value={params.neutralization.acidVolMl}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                neutralization: {
                                  ...prev.neutralization,
                                  acidVolMl: Number(e.target.value),
                                },
                              }))
                            }
                            className="h-2 w-full cursor-pointer accent-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="sim-base-conc">Nồng độ NaOH trên buret (M)</Label>
                            <span className="font-mono font-bold text-ink tabular-nums">
                              {params.neutralization.baseConcM.toFixed(2)} M
                            </span>
                          </div>
                          <input
                            id="sim-base-conc"
                            type="range"
                            min={0.05}
                            max={0.5}
                            step={0.05}
                            value={params.neutralization.baseConcM}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                neutralization: {
                                  ...prev.neutralization,
                                  baseConcM: Number(e.target.value),
                                },
                              }))
                            }
                            className="h-2 w-full cursor-pointer accent-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="sim-base-vol">Thể tích NaOH đã nhỏ (mL)</Label>
                            <span className="font-mono font-bold text-primary tabular-nums">
                              {params.neutralization.baseVolMl.toFixed(1)} mL
                            </span>
                          </div>
                          <input
                            id="sim-base-vol"
                            type="range"
                            min={0}
                            max={neutralizationMaxBaseVol}
                            step={0.5}
                            value={params.neutralization.baseVolMl}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                neutralization: {
                                  ...prev.neutralization,
                                  baseVolMl: Number(e.target.value),
                                },
                              }))
                            }
                            className="h-2 w-full cursor-pointer accent-primary"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              neutralization: {
                                ...prev.neutralization,
                                baseVolMl: Math.min(
                                  neutralizationMaxBaseVol,
                                  Number((prev.neutralization.baseVolMl + 0.5).toFixed(1)),
                                ),
                              },
                            }))
                          }
                        >
                          Nhỏ thêm +0,5 mL NaOH
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              neutralization: {
                                ...prev.neutralization,
                                baseVolMl: Math.min(
                                  neutralizationMaxBaseVol,
                                  Number(neutralizationResult.vEqMl.toFixed(2)),
                                ),
                              },
                            }))
                          }
                        >
                          Tới đúng điểm tương đương (V_eq = {neutralizationResult.vEqMl.toFixed(1)}{' '}
                          mL)
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {/* Controls for Sim 04: Atomic Structure */}
                  {activeSimId === 'atomic_structure' ? (
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="sim-protons">Số proton (Z: 1–20)</Label>
                            <span className="font-mono font-bold text-primary tabular-nums">
                              {params.atomic_structure.protons} p⁺
                            </span>
                          </div>
                          <input
                            id="sim-protons"
                            type="range"
                            min={1}
                            max={20}
                            step={1}
                            value={params.atomic_structure.protons}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                atomic_structure: {
                                  ...prev.atomic_structure,
                                  protons: Number(e.target.value),
                                },
                              }))
                            }
                            className="h-2 w-full cursor-pointer accent-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="sim-neutrons">Số neutron (N: 0–24)</Label>
                            <span className="font-mono font-bold text-ink tabular-nums">
                              {params.atomic_structure.neutrons} n⁰
                            </span>
                          </div>
                          <input
                            id="sim-neutrons"
                            type="range"
                            min={0}
                            max={24}
                            step={1}
                            value={params.atomic_structure.neutrons}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                atomic_structure: {
                                  ...prev.atomic_structure,
                                  neutrons: Number(e.target.value),
                                },
                              }))
                            }
                            className="h-2 w-full cursor-pointer accent-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="sim-electrons">Số electron (e: 0–22)</Label>
                            <span className="font-mono font-bold text-blue-700 tabular-nums">
                              {params.atomic_structure.electrons} e⁻
                            </span>
                          </div>
                          <input
                            id="sim-electrons"
                            type="range"
                            min={0}
                            max={22}
                            step={1}
                            value={params.atomic_structure.electrons}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                atomic_structure: {
                                  ...prev.atomic_structure,
                                  electrons: Number(e.target.value),
                                },
                              }))
                            }
                            className="h-2 w-full cursor-pointer accent-primary"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const elem = FIRST_20_ELEMENTS[params.atomic_structure.protons - 1]!;
                            setParams((prev) => ({
                              ...prev,
                              atomic_structure: {
                                protons: elem.z,
                                neutrons: elem.commonNeutrons,
                                electrons: elem.z,
                              },
                            }));
                          }}
                        >
                          Đặt nguyên tử trung hòa (e = Z)
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              atomic_structure: { protons: 11, neutrons: 12, electrons: 10 },
                            }))
                          }
                        >
                          Cation Na⁺
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              atomic_structure: { protons: 12, neutrons: 12, electrons: 10 },
                            }))
                          }
                        >
                          Cation Mg²⁺
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              atomic_structure: { protons: 17, neutrons: 18, electrons: 18 },
                            }))
                          }
                        >
                          Anion Cl⁻
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              atomic_structure: { protons: 8, neutrons: 8, electrons: 10 },
                            }))
                          }
                        >
                          Anion O²⁻
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {/* Controls for Sim 05: Chemical Bonding */}
                  {activeSimId === 'chemical_bonding' ? (
                    <div className="space-y-3">
                      <Label htmlFor="sim-bonding-select">Chọn hợp chất hoặc phân tử để khảo sát liên kết</Label>
                      <select
                        id="sim-bonding-select"
                        value={params.chemical_bonding.pairId}
                        onChange={(e) =>
                          setParams((prev) => ({
                            ...prev,
                            chemical_bonding: { pairId: e.target.value as BondingPairId },
                          }))
                        }
                        className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-4 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                      >
                        {BONDING_PAIR_IDS.map((pairId) => {
                          const entry = computeChemicalBonding(pairId);
                          return (
                            <option key={pairId} value={pairId}>
                              {entry.formula} — {entry.nameVi} (Δχ = {entry.deltaEn.toFixed(2)})
                            </option>
                          );
                        })}
                      </select>

                      <div className="flex flex-wrap gap-2">
                        {BONDING_PAIR_IDS.map((pairId) => {
                          const entry = computeChemicalBonding(pairId);
                          return (
                            <Button
                              key={pairId}
                              type="button"
                              variant={
                                params.chemical_bonding.pairId === pairId ? 'default' : 'outline'
                              }
                              size="sm"
                              onClick={() =>
                                setParams((prev) => ({
                                  ...prev,
                                  chemical_bonding: { pairId },
                                }))
                              }
                            >
                              {entry.formula}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Controls for Sim 06: Reaction Rate */}
                  {activeSimId === 'reaction_rate' ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <Label htmlFor="sim-rate-conc">Nồng độ dung dịch HCl (M)</Label>
                          <span className="font-mono font-bold text-primary tabular-nums">
                            {params.reaction_rate.concM.toFixed(1)} M
                          </span>
                        </div>
                        <input
                          id="sim-rate-conc"
                          type="range"
                          min={0.2}
                          max={3.0}
                          step={0.2}
                          value={params.reaction_rate.concM}
                          onChange={(e) =>
                            setParams((prev) => ({
                              ...prev,
                              reaction_rate: {
                                ...prev.reaction_rate,
                                concM: Number(e.target.value),
                              },
                            }))
                          }
                          className="h-2 w-full cursor-pointer accent-primary"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <Label htmlFor="sim-rate-temp">Nhiệt độ phản ứng (°C)</Label>
                          <span className="font-mono font-bold text-primary tabular-nums">
                            {params.reaction_rate.tempC} °C
                          </span>
                        </div>
                        <input
                          id="sim-rate-temp"
                          type="range"
                          min={10}
                          max={60}
                          step={5}
                          value={params.reaction_rate.tempC}
                          onChange={(e) =>
                            setParams((prev) => ({
                              ...prev,
                              reaction_rate: {
                                ...prev.reaction_rate,
                                tempC: Number(e.target.value),
                              },
                            }))
                          }
                          className="h-2 w-full cursor-pointer accent-primary"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="sim-rate-surface">Diện tích tiếp xúc của CaCO₃</Label>
                        <select
                          id="sim-rate-surface"
                          value={params.reaction_rate.surfaceArea}
                          onChange={(e) =>
                            setParams((prev) => ({
                              ...prev,
                              reaction_rate: {
                                ...prev.reaction_rate,
                                surfaceArea: e.target.value as SurfaceAreaKind,
                              },
                            }))
                          }
                          className="flex h-11 w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-4 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10"
                        >
                          <option value="chunk">Dạng cục (hệ số ×1,0)</option>
                          <option value="granule">Dạng hạt nhỏ (hệ số ×2,2)</option>
                          <option value="powder">Dạng bột mịn (hệ số ×4,5)</option>
                        </select>
                      </div>

                      <div className="flex items-end">
                        <label
                          htmlFor="sim-rate-catalyst"
                          className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-4 py-2 text-sm text-ink sm:min-h-[40px]"
                        >
                          <span className="font-medium">Chất xúc tác minh họa (×2,5)</span>
                          <input
                            id="sim-rate-catalyst"
                            type="checkbox"
                            checked={params.reaction_rate.hasCatalyst}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                reaction_rate: {
                                  ...prev.reaction_rate,
                                  hasCatalyst: e.target.checked,
                                },
                              }))
                            }
                            className="h-4 w-4 accent-primary"
                          />
                        </label>
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>

              {/* STEP 3: Visual Observation */}
              <section aria-labelledby="step-3-heading" className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    3
                  </span>
                  <h3 id="step-3-heading" className="font-display text-base font-semibold text-ink">
                    Quan sát trực quan &amp; Số liệu tức thời
                  </h3>
                </div>

                {activeSimId === 'ph_scale' ? <PhScaleVisual result={phScaleResult} /> : null}
                {activeSimId === 'indicator_colors' ? (
                  <IndicatorColorsVisual
                    ph={params.indicator_colors.ph}
                    selectedIndicator={params.indicator_colors.indicator}
                    activeResult={indicatorResult}
                    onSelectIndicator={(indicator) =>
                      setParams((prev) => ({
                        ...prev,
                        indicator_colors: { ...prev.indicator_colors, indicator },
                      }))
                    }
                  />
                ) : null}
                {activeSimId === 'neutralization' ? (
                  <NeutralizationVisual
                    result={neutralizationResult}
                    maxBaseVolMl={neutralizationMaxBaseVol}
                  />
                ) : null}
                {activeSimId === 'atomic_structure' ? (
                  <AtomicStructureVisual result={atomicResult} />
                ) : null}
                {activeSimId === 'chemical_bonding' ? (
                  <ChemicalBondingVisual result={bondingResult} />
                ) : null}
                {activeSimId === 'reaction_rate' ? (
                  <ReactionRateVisual result={reactionRateResult} />
                ) : null}
              </section>

              {/* STEP 4: Scientific Explanation */}
              <section aria-labelledby="step-4-heading" className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    4
                  </span>
                  <h3 id="step-4-heading" className="font-display text-base font-semibold text-ink">
                    Giải thích khoa học
                  </h3>
                </div>

                <div className="rounded-[var(--radius-card)] border border-border bg-white/85 p-4 sm:p-5 space-y-4">
                  <div className="rounded-xl border border-border-strong/60 bg-surface-pastel/45 px-4 py-3 text-center">
                    <ChemFormula formula={activeSim.equation_tex} displayMode />
                  </div>

                  <ChemMarkdown
                    content={activeSim.scientific_points.map((pt) => `- ${pt}`).join('\n')}
                  />

                  <LabCallout
                    variant="lavender"
                    title="Phạm vi mô hình & giả định gần đúng"
                  >
                    <p>{activeSim.approximation_note}</p>
                  </LabCallout>
                </div>
              </section>

              {/* STEP 5: Quick Check & Save Lab Log */}
              <section aria-labelledby="step-5-heading" className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      5
                    </span>
                    <h3 id="step-5-heading" className="font-display text-base font-semibold text-ink">
                      Kiểm tra nhanh &amp; Lưu nhật ký thí nghiệm
                    </h3>
                  </div>

                  {isActiveSimChecked ? (
                    <Badge variant={isCheckPassed ? 'success' : 'warning'}>
                      {isCheckPassed
                        ? 'Đạt kiểm tra nhanh (2/2)'
                        : `Đúng ${correctQuestionCount}/${activeSim.check_questions.length} câu`}
                    </Badge>
                  ) : null}
                </div>

                {/* 2 Conceptual Multiple-Choice Questions */}
                <div className="grid gap-4 lg:grid-cols-2">
                  {activeSim.check_questions.map((question, qIndex) => {
                    const chosen = selectedAnswers[question.id];
                    const isCorrect = chosen === question.correctOptionId;

                    return (
                      <div
                        key={question.id}
                        className="flex flex-col justify-between rounded-[var(--radius-card)] border border-border bg-white/85 p-4 space-y-3"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold leading-snug text-ink">
                              Câu {qIndex + 1}: {question.prompt}
                            </p>
                            {isActiveSimChecked ? (
                              isCorrect ? (
                                <CheckCircle2
                                  className="h-5 w-5 shrink-0 text-success"
                                  aria-label="Trả lời đúng"
                                />
                              ) : (
                                <XCircle
                                  className="h-5 w-5 shrink-0 text-danger"
                                  aria-label="Trả lời chưa đúng"
                                />
                              )
                            ) : null}
                          </div>

                          <div className="space-y-2" role="radiogroup" aria-label={`Câu ${qIndex + 1}`}>
                            {question.options.map((opt) => {
                              const isPicked = chosen === opt.id;
                              const showCorrectHighlight =
                                isActiveSimChecked && opt.id === question.correctOptionId;
                              const showWrongHighlight =
                                isActiveSimChecked && isPicked && opt.id !== question.correctOptionId;

                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  role="radio"
                                  aria-checked={isPicked}
                                  onClick={() => handleSelectOption(question.id, opt.id)}
                                  className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                                    showCorrectHighlight
                                      ? 'border-success bg-success-bg text-ink'
                                      : showWrongHighlight
                                        ? 'border-danger bg-danger-bg text-ink'
                                        : isPicked
                                          ? 'border-primary bg-surface-pink/75 text-ink'
                                          : 'border-border bg-bg/60 text-ink-body hover:border-border-strong'
                                  }`}
                                >
                                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current font-mono text-[11px] font-bold">
                                    {opt.id}
                                  </span>
                                  <span className="leading-relaxed">{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {isActiveSimChecked ? (
                          <div className="rounded-xl border border-border-strong/60 bg-surface-pastel/60 px-3 py-2.5 text-xs leading-relaxed text-ink-body">
                            <span className="font-semibold text-ink">Giải thích: </span>
                            {question.explanation}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!allQuestionsAnswered}
                    onClick={handleCheckAnswers}
                  >
                    <ClipboardCheck className="h-4 w-4" strokeWidth={1.7} />
                    <span>Kiểm tra câu trả lời</span>
                  </Button>
                  {!allQuestionsAnswered ? (
                    <span className="text-xs text-ink-muted">
                      Hãy chọn đáp án cho cả 2 câu hỏi để xem giải thích chi tiết.
                    </span>
                  ) : null}
                </div>

                {/* Observation Note + Save Button */}
                <div className="space-y-3 rounded-[var(--radius-card)] border border-border bg-white/85 p-4 sm:p-5">
                  <div className="space-y-1.5">
                    <Label htmlFor="lab-observation-input">
                      Ghi chú quan sát sau thí nghiệm (đối chiếu với dự đoán ban đầu)
                    </Label>
                    <textarea
                      id="lab-observation-input"
                      rows={3}
                      maxLength={1000}
                      value={observations[activeSimId] ?? ''}
                      onChange={(e) =>
                        setObservations((prev) => ({
                          ...prev,
                          [activeSimId]: e.target.value,
                        }))
                      }
                      placeholder="Ghi lại hiện tượng màu sắc, giá trị pH, đồ thị hoặc kết luận bạn rút ra từ thí nghiệm..."
                      className="w-full rounded-[var(--radius-control)] border border-border-strong/85 bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted/65 focus-visible:border-primary focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
                    />
                  </div>

                  {saveBanner ? (
                    <LabCallout
                      variant={saveBanner.kind === 'success' ? 'pink' : 'warning'}
                      title={
                        saveBanner.kind === 'success'
                          ? 'Đã lưu nhật ký thí nghiệm'
                          : 'Không thể lưu nhật ký'
                      }
                      role={saveBanner.kind === 'error' ? 'alert' : 'status'}
                    >
                      <p>{saveBanner.message}</p>
                    </LabCallout>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-ink-muted">
                      Hệ thống sẽ lưu bộ thông số hiện tại, dự đoán, ghi chú quan sát và kết quả
                      kiểm tra nhanh của bạn.
                    </p>
                    <Button
                      type="button"
                      disabled={saveResultMutation.isPending}
                      onClick={handleSaveLabResult}
                    >
                      {saveResultMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" strokeWidth={1.7} />
                      )}
                      <span>Lưu kết quả thí nghiệm</span>
                    </Button>
                  </div>
                </div>

                {/* Collapsible Saved Lab Logs for Current Simulation */}
                <div className="rounded-[var(--radius-card)] border border-border bg-white/80">
                  <button
                    type="button"
                    aria-expanded={logsExpanded}
                    onClick={() => setLogsExpanded((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-pastel/45"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <BookOpen className="h-4 w-4 text-primary" strokeWidth={1.7} />
                      <span className="font-display text-sm font-semibold text-ink">
                        Nhật ký thí nghiệm đã lưu ({activeSim.title})
                      </span>
                      <Badge variant="lavender" className="font-mono tabular-nums">
                        {allLabResultsQuery.isPending ? '...' : `${activeSimLogs.length} bản ghi`}
                      </Badge>
                    </div>
                    {logsExpanded ? (
                      <ChevronUp className="h-4 w-4 text-ink-muted" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-ink-muted" />
                    )}
                  </button>

                  {logsExpanded ? (
                    <div className="border-t border-border p-4">
                      {allLabResultsQuery.isPending ? (
                        <div className="flex items-center gap-2 text-xs text-ink-muted" role="status">
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          <span>Đang tải nhật ký thí nghiệm...</span>
                        </div>
                      ) : allLabResultsQuery.isError ? (
                        <LabCallout
                          variant="warning"
                          title="Chưa tải được nhật ký từ máy chủ"
                          role="alert"
                        >
                          <p>
                            {allLabResultsQuery.error instanceof ApiError
                              ? allLabResultsQuery.error.message
                              : 'Không thể kết nối tới API nhật ký thí nghiệm. Bạn vẫn có thể thực hành mô phỏng bình thường.'}
                          </p>
                        </LabCallout>
                      ) : activeSimLogs.length === 0 ? (
                        <EmptyState
                          icon={FlaskConical}
                          title="Chưa có nhật ký nào cho thí nghiệm này"
                          description="Hãy điều chỉnh thông số, trả lời 2 câu kiểm tra nhanh rồi nhấn Lưu kết quả thí nghiệm để lưu lại lần thực hành của bạn."
                          className="py-8"
                        />
                      ) : (
                        <ul className="space-y-3">
                          {activeSimLogs.map((log) => {
                            const isDeleting =
                              deleteResultMutation.isPending && deletingLogId === log.id;
                            return (
                              <li
                                key={log.id}
                                className="rounded-2xl border border-border bg-bg/65 p-3.5 text-xs space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant={log.check_passed ? 'success' : 'outline'}>
                                      {log.check_passed ? 'Đạt kiểm tra 2/2' : 'Bản ghi thực hành'}
                                    </Badge>
                                    <span className="inline-flex items-center gap-1 font-mono text-ink-muted">
                                      <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                                      {formatSavedTimestamp(log.created_at)}
                                    </span>
                                  </div>

                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={isDeleting}
                                    aria-label="Xóa bản ghi thí nghiệm này"
                                    onClick={() => handleDeleteLog(log.id)}
                                  >
                                    {isDeleting ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-3.5 w-3.5 text-danger" strokeWidth={1.7} />
                                    )}
                                    <span className="text-danger">Xóa</span>
                                  </Button>
                                </div>

                                <p className="font-mono text-ink">
                                  <span className="font-sans font-semibold text-ink-muted">
                                    Thông số:{' '}
                                  </span>
                                  {formatParametersSummary(log.simulation_id, log.parameters_json)}
                                </p>

                                {log.prediction_text ? (
                                  <p className="text-ink-body">
                                    <span className="font-semibold text-ink">Dự đoán: </span>
                                    {log.prediction_text}
                                  </p>
                                ) : null}

                                {log.observation_note ? (
                                  <p className="text-ink-body">
                                    <span className="font-semibold text-ink">Quan sát: </span>
                                    {log.observation_note}
                                  </p>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </div>
              </section>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Tab Panel 2: Periodic Table (118 Elements) */}
      {activeTab === 'periodic_table' ? (
        <div
          id={`${tabBaseId}-panel-periodic_table`}
          role="tabpanel"
          aria-labelledby={`${tabBaseId}-tab-periodic_table`}
        >
          <PeriodicTable />
        </div>
      ) : null}

      {/* Tab Panel 3: 3D Molecule Viewer */}
      {activeTab === 'molecules_3d' ? (
        <div
          id={`${tabBaseId}-panel-molecules_3d`}
          role="tabpanel"
          aria-labelledby={`${tabBaseId}-tab-molecules_3d`}
        >
          <MoleculeViewer />
        </div>
      ) : null}
    </div>
  );
}

export default LabHubPage;
