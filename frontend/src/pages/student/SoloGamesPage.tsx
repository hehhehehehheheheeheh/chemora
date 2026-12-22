import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  Gamepad2,
  Grid3X3,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Scale,
  Shuffle,
  Sparkles,
  Timer,
  Trophy,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ChemFormula } from '@/components/chemistry/ChemFormula';
import { LabCallout } from '@/components/chemistry/LabCallout';
import { LabProgress } from '@/components/chemistry/LabProgress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  BALANCE_EQUATIONS,
  CROSSWORD_PUZZLES,
  MYSTERY_ELEMENTS,
  SOLO_GAMES_META,
  SPRINT_QUESTIONS,
  buildMatchRound,
  buildMysteryClues,
  checkMysteryGuess,
  computeMysteryScore,
  computeSprintSummary,
  crosswordCellKey,
  evaluateEquationBalance,
  getWordCells,
  gradeCrosswordGrid,
  normalizeCrosswordChar,
  validateCrosswordPuzzle,
  type CrosswordDirection,
  type CrosswordGradeResult,
  type CrosswordWord,
  type SoloGameId,
  type SoloGradeId,
} from '@/data/soloGames';
import { cn } from '@/lib/utils';

const GAME_ICONS: Record<SoloGameId, typeof Scale> = {
  balance_equation: Scale,
  match_formula: Shuffle,
  mystery_element: HelpCircle,
  sprint_60s: Timer,
  crossword: Grid3X3,
};

function gradeBadgeVariant(gradeId: SoloGradeId): 'grade10' | 'grade11' | 'grade12' {
  if (gradeId === 10) return 'grade10';
  if (gradeId === 11) return 'grade11';
  return 'grade12';
}

// ============================================================================
// GAME 1: CÂN BẰNG PHƯƠNG TRÌNH
// ============================================================================

function BalanceEquationGame() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const equation = BALANCE_EQUATIONS[currentIndex];
  const totalSpecies = equation.reactants.length + equation.products.length;

  const [rawCoeffs, setRawCoeffs] = useState<string[]>(() =>
    Array.from({ length: totalSpecies }, () => '1'),
  );
  const [hasChecked, setHasChecked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  const selectEquation = (nextIndex: number) => {
    const safeIdx = (nextIndex + BALANCE_EQUATIONS.length) % BALANCE_EQUATIONS.length;
    const nextEq = BALANCE_EQUATIONS[safeIdx];
    const count = nextEq.reactants.length + nextEq.products.length;
    setCurrentIndex(safeIdx);
    setRawCoeffs(Array.from({ length: count }, () => '1'));
    setHasChecked(false);
    setShowHint(false);
  };

  const parsedCoeffs = useMemo(
    () =>
      rawCoeffs.map((val) => {
        const cleaned = val.trim();
        if (!/^\d+$/.test(cleaned)) return Number.NaN;
        return Number(cleaned);
      }),
    [rawCoeffs],
  );

  const evaluation = useMemo(
    () => evaluateEquationBalance(equation, parsedCoeffs),
    [equation, parsedCoeffs],
  );

  const handleCoeffChange = (idx: number, value: string) => {
    const digitsOnly = value.replace(/[^\d]/g, '').slice(0, 2);
    setRawCoeffs((prev) => {
      const next = [...prev];
      next[idx] = digitsOnly;
      return next;
    });
    setHasChecked(false);
  };

  const handleCheck = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasChecked(true);
    if (evaluation.isBalanced) {
      setSolvedIds((prev) => (prev.includes(equation.id) ? prev : [...prev, equation.id]));
    }
  };

  const handleReset = () => {
    setRawCoeffs(Array.from({ length: totalSpecies }, () => '1'));
    setHasChecked(false);
  };

  const isSolved = solvedIds.includes(equation.id);

  return (
    <div className="space-y-5">
      <LabProgress
        completed={solvedIds.length}
        total={BALANCE_EQUATIONS.length}
        label="Tiến độ cân bằng phương trình"
      />

      <Card glass bento className="chemora-noise">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={gradeBadgeVariant(equation.grade_id)}>
                Hóa {equation.grade_id}
              </Badge>
              <Badge variant="outline" className="font-mono tabular-nums">
                Phương trình {currentIndex + 1}/{BALANCE_EQUATIONS.length}
              </Badge>
              {isSolved ? (
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Đã hoàn thành</span>
                </Badge>
              ) : null}
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => selectEquation(currentIndex - 1)}
                aria-label="Phương trình trước"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
                <span className="hidden sm:inline">Trước</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => selectEquation(currentIndex + 1)}
                aria-label="Phương trình tiếp theo"
              >
                <span className="hidden sm:inline">Tiếp theo</span>
                <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
              </Button>
            </div>
          </div>
          <CardTitle className="pt-2 text-lg">{equation.topic}</CardTitle>
          <CardDescription>
            Điền hệ số nguyên dương tối giản (từ 1 đến 50) vào ô trước mỗi chất rồi nhấn Kiểm tra.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <form onSubmit={handleCheck} className="space-y-5">
            {/* Interactive equation row */}
            <div className="rounded-[var(--radius-card)] border border-border-strong/75 bg-white/85 p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                {equation.reactants.map((species, idx) => (
                  <div key={`r-${idx}`} className="flex items-center gap-2">
                    {idx > 0 ? (
                      <span className="px-1 font-display text-lg font-semibold text-ink-muted">
                        +
                      </span>
                    ) : null}
                    <div className="flex items-center gap-1.5 rounded-[var(--radius-control)] border border-border bg-surface-pastel/45 px-2.5 py-1.5">
                      <Input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={rawCoeffs[idx] ?? ''}
                        onChange={(e) => handleCoeffChange(idx, e.target.value)}
                        aria-label={`Hệ số chất tham gia ${idx + 1}`}
                        className="h-10 w-14 bg-white px-2 text-center font-mono text-base font-bold tabular-nums"
                      />
                      <span className="text-base font-medium text-ink sm:text-lg">
                        <ChemFormula formula={species.formulaLatex} />
                      </span>
                    </div>
                  </div>
                ))}

                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface-pink text-primary"
                  aria-label="phản ứng tạo thành"
                >
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </span>

                {equation.products.map((species, idx) => {
                  const coeffIdx = equation.reactants.length + idx;
                  return (
                    <div key={`p-${idx}`} className="flex items-center gap-2">
                      {idx > 0 ? (
                        <span className="px-1 font-display text-lg font-semibold text-ink-muted">
                          +
                        </span>
                      ) : null}
                      <div className="flex items-center gap-1.5 rounded-[var(--radius-control)] border border-border bg-surface-pastel/45 px-2.5 py-1.5">
                        <Input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={rawCoeffs[coeffIdx] ?? ''}
                          onChange={(e) => handleCoeffChange(coeffIdx, e.target.value)}
                          aria-label={`Hệ số sản phẩm ${idx + 1}`}
                          className="h-10 w-14 bg-white px-2 text-center font-mono text-base font-bold tabular-nums"
                        />
                        <span className="text-base font-medium text-ink sm:text-lg">
                          <ChemFormula formula={species.formulaLatex} />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Element Atom Count Table */}
            <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-white/80">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-pastel/55 text-xs font-semibold text-ink-muted">
                    <th className="px-4 py-2.5">Nguyên tố</th>
                    <th className="px-4 py-2.5 text-center">Vế trái (Tham gia)</th>
                    <th className="px-4 py-2.5 text-center">Vế phải (Sản phẩm)</th>
                    <th className="px-4 py-2.5 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {evaluation.elementRows.map((row) => (
                    <tr key={row.element} className="transition-colors hover:bg-surface-pastel/30">
                      <td className="px-4 py-2.5 font-mono font-bold text-ink">{row.element}</td>
                      <td className="px-4 py-2.5 text-center font-mono font-semibold tabular-nums text-ink">
                        {row.lhs}
                      </td>
                      <td className="px-4 py-2.5 text-center font-mono font-semibold tabular-nums text-ink">
                        {row.rhs}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {row.matched ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                            <CheckCircle2 className="h-4 w-4" strokeWidth={1.8} />
                            <span>Khớp</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                            <AlertCircle className="h-4 w-4" strokeWidth={1.8} />
                            <span>Chênh lệch</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Feedback banner after Check */}
            {hasChecked ? (
              <LabCallout
                variant={evaluation.isBalanced ? 'lavender' : 'warning'}
                title={evaluation.isBalanced ? 'Cân bằng thành công' : 'Cần điều chỉnh thêm'}
                role="status"
                className={
                  evaluation.isBalanced ? 'border-success/35 bg-success-bg/70' : undefined
                }
              >
                {evaluation.feedback}
              </LabCallout>
            ) : null}

            {/* Progressive Hint */}
            {showHint ? (
              <LabCallout variant="pink" title="Gợi ý phương pháp cân bằng">
                {equation.hint}
              </LabCallout>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="submit">
                <Check className="h-4 w-4" strokeWidth={1.8} />
                <span>Kiểm tra</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowHint((prev) => !prev)}
              >
                <Lightbulb className="h-4 w-4" strokeWidth={1.6} />
                <span>{showHint ? 'Ẩn gợi ý' : 'Xem gợi ý'}</span>
              </Button>
              <Button type="button" variant="outline" onClick={handleReset}>
                <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
                <span>Đặt lại hệ số</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="ml-auto"
                onClick={() => selectEquation(currentIndex + 1)}
              >
                <span>Câu tiếp theo</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// GAME 2: GHÉP TÊN CHẤT – CÔNG THỨC
// ============================================================================

function MatchFormulaGame() {
  const [roundNumber, setRoundNumber] = useState(1);
  const [round, setRound] = useState(() => buildMatchRound(6));
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [selectedRightId, setSelectedRightId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    title: string;
    detail: string;
  } | null>(null);

  const startNewRound = () => {
    setRound(buildMatchRound(6));
    setRoundNumber((prev) => prev + 1);
    setSelectedLeftId(null);
    setSelectedRightId(null);
    setMatchedIds([]);
    setMistakes(0);
    setFeedback(null);
  };

  const evaluatePair = (leftId: string, rightId: string) => {
    if (leftId === rightId) {
      const pair = round.pairs.find((p) => p.id === leftId);
      setMatchedIds((prev) => (prev.includes(leftId) ? prev : [...prev, leftId]));
      setStreak((prev) => {
        const next = prev + 1;
        setBestStreak((best) => Math.max(best, next));
        return next;
      });
      setFeedback({
        type: 'success',
        title: `Ghép đúng: ${pair?.nameVi ?? ''}`,
        detail: pair?.note ?? 'Chính xác!',
      });
    } else {
      setStreak(0);
      setMistakes((prev) => prev + 1);
      setFeedback({
        type: 'error',
        title: 'Cặp chất chưa khớp',
        detail: 'Hãy đối chiếu kỹ tên danh pháp hóa học và thành phần nguyên tố trong công thức.',
      });
    }
    setSelectedLeftId(null);
    setSelectedRightId(null);
  };

  const handleSelectLeft = (id: string) => {
    if (matchedIds.includes(id)) return;
    if (selectedRightId) {
      evaluatePair(id, selectedRightId);
    } else {
      setSelectedLeftId((prev) => (prev === id ? null : id));
    }
  };

  const handleSelectRight = (id: string) => {
    if (matchedIds.includes(id)) return;
    if (selectedLeftId) {
      evaluatePair(selectedLeftId, id);
    } else {
      setSelectedRightId((prev) => (prev === id ? null : id));
    }
  };

  const isRoundComplete = matchedIds.length === round.pairs.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="pink" className="font-mono tabular-nums">
            Vòng #{roundNumber}
          </Badge>
          <Badge variant="lavender" className="font-mono tabular-nums">
            <Flame className="h-3.5 w-3.5 text-primary" strokeWidth={1.6} />
            <span>Chuỗi đúng: {streak} (Kỷ lục: {bestStreak})</span>
          </Badge>
          <Badge variant="outline" className="font-mono tabular-nums">
            Lỗi sai: {mistakes}
          </Badge>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={startNewRound}>
          <Shuffle className="h-4 w-4" strokeWidth={1.6} />
          <span>Vòng mới</span>
        </Button>
      </div>

      <LabProgress
        completed={matchedIds.length}
        total={round.pairs.length}
        label="Cặp chất đã ghép thành công"
      />

      {feedback ? (
        <LabCallout
          variant={feedback.type === 'success' ? 'lavender' : 'warning'}
          title={feedback.title}
          role="status"
          className={
            feedback.type === 'success' ? 'border-success/35 bg-success-bg/70' : undefined
          }
        >
          {feedback.detail}
        </LabCallout>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {/* Left Column: Substance Names */}
        <Card glass>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Cột tên chất (GDPT 2018)</CardTitle>
            <CardDescription>Chọn một tên chất rồi ghép với công thức tương ứng.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {round.leftItems.map((item) => {
              const matched = matchedIds.includes(item.id);
              const selected = selectedLeftId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={matched}
                  aria-pressed={selected}
                  onClick={() => handleSelectLeft(item.id)}
                  className={cn(
                    'flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                    matched
                      ? 'cursor-default border-success/35 bg-success-bg/70 text-success'
                      : selected
                        ? 'border-primary bg-surface-pink/90 text-ink shadow-[var(--shadow-soft)] ring-2 ring-primary/25'
                        : 'cursor-pointer border-border bg-white/85 text-ink hover:border-primary/45 hover:bg-surface-pastel/60',
                  )}
                >
                  <span className="font-medium">{item.nameVi}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant={gradeBadgeVariant(item.grade_id)}>Hóa {item.grade_id}</Badge>
                    {matched ? <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.8} /> : null}
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Right Column: Chemical Formulas */}
        <Card glass>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Cột công thức hóa học</CardTitle>
            <CardDescription>Có thể chọn công thức trước hoặc sau khi chọn tên chất.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {round.rightItems.map((item) => {
              const matched = matchedIds.includes(item.id);
              const selected = selectedRightId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={matched}
                  aria-pressed={selected}
                  onClick={() => handleSelectRight(item.id)}
                  className={cn(
                    'flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                    matched
                      ? 'cursor-default border-success/35 bg-success-bg/70 text-success'
                      : selected
                        ? 'border-primary bg-surface-pink/90 text-ink shadow-[var(--shadow-soft)] ring-2 ring-primary/25'
                        : 'cursor-pointer border-border bg-white/85 text-ink hover:border-primary/45 hover:bg-surface-pastel/60',
                  )}
                >
                  <span className="text-base font-semibold">
                    <ChemFormula formula={item.formulaLatex} />
                  </span>
                  {matched ? <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.8} /> : null}
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {isRoundComplete ? (
        <Card glass bento className="border-success/35 bg-success-bg/50">
          <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="font-display text-base font-bold text-ink">
                Hoàn thành vòng #{roundNumber}!
              </p>
              <p className="text-sm text-ink-body">
                Bạn đã ghép đúng toàn bộ {round.pairs.length} cặp chất với {mistakes} lượt sai.
              </p>
            </div>
            <Button type="button" onClick={startNewRound}>
              <Sparkles className="h-4 w-4" strokeWidth={1.6} />
              <span>Chơi vòng tiếp theo</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

// ============================================================================
// GAME 3: TRUY TÌM NGUYÊN TỐ BÍ ẨN
// ============================================================================

function MysteryElementGame() {
  const [elementIndex, setElementIndex] = useState(0);
  const [cluesRevealed, setCluesRevealed] = useState(1);
  const [guessInput, setGuessInput] = useState('');
  const [wrongGuesses, setWrongGuesses] = useState<string[]>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'revealed'>('playing');
  const [totalScore, setTotalScore] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [lastEarned, setLastEarned] = useState<number | null>(null);

  const targetElement = MYSTERY_ELEMENTS[elementIndex];
  const clues = useMemo(() => buildMysteryClues(targetElement), [targetElement]);
  const potentialScore = computeMysteryScore(cluesRevealed);

  const loadElement = (nextIdx: number) => {
    setElementIndex((nextIdx + MYSTERY_ELEMENTS.length) % MYSTERY_ELEMENTS.length);
    setCluesRevealed(1);
    setGuessInput('');
    setWrongGuesses([]);
    setStatus('playing');
    setLastEarned(null);
  };

  const handleSubmitGuess = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status !== 'playing') return;
    const trimmed = guessInput.trim();
    if (!trimmed) return;

    const result = checkMysteryGuess(targetElement, trimmed);
    if (result.isCorrect) {
      const earned = computeMysteryScore(cluesRevealed);
      setStatus('won');
      setTotalScore((prev) => prev + earned);
      setSolvedCount((prev) => prev + 1);
      setLastEarned(earned);
    } else {
      setWrongGuesses((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
      setGuessInput('');
    }
  };

  const handleNextRandom = () => {
    if (MYSTERY_ELEMENTS.length <= 1) return;
    let nextIdx = elementIndex;
    while (nextIdx === elementIndex) {
      nextIdx = Math.floor(Math.random() * MYSTERY_ELEMENTS.length);
    }
    loadElement(nextIdx);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="pink" className="font-mono tabular-nums">
            <Trophy className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Tổng điểm: {totalScore} đ</span>
          </Badge>
          <Badge variant="lavender" className="font-mono tabular-nums">
            Đã giải: {solvedCount} nguyên tố
          </Badge>
          <Badge variant="outline" className="font-mono tabular-nums">
            Điểm câu này: +{potentialScore} đ
          </Badge>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleNextRandom}>
          <Shuffle className="h-4 w-4" strokeWidth={1.6} />
          <span>Nguyên tố ngẫu nhiên</span>
        </Button>
      </div>

      <Card glass bento className="chemora-noise">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">
            Nguyên tố bí ẩn #{elementIndex + 1}/{MYSTERY_ELEMENTS.length}
          </CardTitle>
          <CardDescription>
            Nhập ký hiệu hóa học (VD: Fe), số hiệu nguyên tử (VD: 26), hoặc tên tiếng Việt / tiếng Anh không cần phân biệt dấu.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Progressive Clues */}
          <div className="space-y-3">
            {clues.map((clue) => {
              const visible = clue.level <= cluesRevealed || status !== 'playing';
              return (
                <div
                  key={clue.level}
                  className={cn(
                    'rounded-[var(--radius-control)] border p-4 transition-all',
                    visible
                      ? 'border-border-strong/70 bg-white/85'
                      : 'border-dashed border-border bg-surface-pastel/40 text-ink-muted',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Gợi ý {clue.level} · {clue.label}
                    </span>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {computeMysteryScore(clue.level)} đ
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-body">
                    {visible
                      ? clue.text
                      : 'Gợi ý đang khóa — nhấn "Mở thêm gợi ý" nếu bạn cần thêm dữ kiện.'}
                  </p>
                </div>
              );
            })}
          </div>

          {status === 'playing' ? (
            <div className="space-y-4">
              <form
                onSubmit={handleSubmitGuess}
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
              >
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="mystery-element-guess">Câu trả lời của bạn</Label>
                  <Input
                    id="mystery-element-guess"
                    value={guessInput}
                    onChange={(e) => setGuessInput(e.target.value)}
                    placeholder="VD: Na, 11, Natri hoặc Sodium..."
                    autoComplete="off"
                    className="h-11 bg-white"
                  />
                </div>
                <Button type="submit" className="h-11 sm:min-w-[150px]">
                  <Check className="h-4 w-4" strokeWidth={1.8} />
                  <span>Đoán ngay</span>
                </Button>
              </form>

              {wrongGuesses.length > 0 ? (
                <LabCallout variant="warning" title="Chưa chính xác" role="status">
                  Các lần đoán chưa đúng: <strong>{wrongGuesses.join(', ')}</strong>. Thử kiểm tra lại chu kì, nhóm hoặc mở thêm gợi ý.
                </LabCallout>
              ) : null}

              <div className="flex flex-wrap items-center gap-2.5">
                {cluesRevealed < 4 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setCluesRevealed((prev) => Math.min(4, prev + 1))}
                  >
                    <Lightbulb className="h-4 w-4" strokeWidth={1.6} />
                    <span>Mở thêm gợi ý ({cluesRevealed + 1}/4)</span>
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCluesRevealed(4);
                    setStatus('revealed');
                  }}
                >
                  <Eye className="h-4 w-4" strokeWidth={1.6} />
                  <span>Bỏ qua &amp; xem đáp án</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <LabCallout
                variant={status === 'won' ? 'lavender' : 'pink'}
                title={
                  status === 'won'
                    ? `Chính xác! Bạn nhận được +${lastEarned ?? 0} điểm`
                    : 'Đáp án nguyên tố bí ẩn'
                }
                role="status"
                className={status === 'won' ? 'border-success/35 bg-success-bg/70' : undefined}
              >
                <div className="space-y-2">
                  <p className="text-base font-bold text-ink">
                    Z = {targetElement.number} · {targetElement.symbol} — {targetElement.nameVi}
                  </p>
                  <p className="font-mono text-xs text-ink-muted">
                    {targetElement.groupLabelVi} · Chu kì {targetElement.period} · M ≈{' '}
                    {targetElement.atomicMass} · {targetElement.electronConfig}
                  </p>
                  <p>{targetElement.summaryVi}</p>
                </div>
              </LabCallout>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button type="button" onClick={() => loadElement(elementIndex + 1)}>
                  <span>Nguyên tố tiếp theo</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                </Button>
                <Button type="button" variant="outline" onClick={handleNextRandom}>
                  <Shuffle className="h-4 w-4" strokeWidth={1.6} />
                  <span>Đổi ngẫu nhiên</span>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// GAME 4: THỬ THÁCH 60 GIÂY
// ============================================================================

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function Sprint60sGame() {
  const [phase, setPhase] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [questionOrder, setQuestionOrder] = useState<number[]>(() =>
    SPRINT_QUESTIONS.map((_, idx) => idx),
  );
  const [cursor, setCursor] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<{
    isCorrect: boolean;
    explanation: string;
  } | null>(null);

  useEffect(() => {
    if (phase !== 'playing') return undefined;

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setPhase('finished');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [phase]);

  const startSprint = () => {
    const shuffled = SPRINT_QUESTIONS.map((_, idx) => idx);
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    setQuestionOrder(shuffled);
    setCursor(0);
    setCorrect(0);
    setWrong(0);
    setStreak(0);
    setBestStreak(0);
    setLastFeedback(null);
    setSecondsLeft(60);
    setPhase('playing');
  };

  const currentQuestion = SPRINT_QUESTIONS[questionOrder[cursor % questionOrder.length]];

  const handleChooseOption = (optionIndex: number) => {
    if (phase !== 'playing') return;
    const isCorrect = optionIndex === currentQuestion.correctIndex;

    if (isCorrect) {
      setCorrect((prev) => prev + 1);
      setStreak((prev) => {
        const next = prev + 1;
        setBestStreak((best) => Math.max(best, next));
        return next;
      });
    } else {
      setWrong((prev) => prev + 1);
      setStreak(0);
    }

    setLastFeedback({
      isCorrect,
      explanation: currentQuestion.explanation,
    });
    setCursor((prev) => prev + 1);
  };

  const summary = useMemo(
    () => computeSprintSummary(correct, wrong, bestStreak),
    [correct, wrong, bestStreak],
  );

  if (phase === 'idle') {
    return (
      <Card glass bento className="chemora-noise">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="pink">
              <Timer className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>60 giây tốc độ</span>
            </Badge>
            <Badge variant="outline" className="font-mono tabular-nums">
              {SPRINT_QUESTIONS.length} câu hỏi Hóa học 10–12
            </Badge>
          </div>
          <CardTitle className="pt-2 text-xl">Sẵn sàng cho Thử thách 60 giây?</CardTitle>
          <CardDescription>
            Trả lời nhanh nhất có thể các câu hỏi khái niệm Hóa học THPT cốt lõi. Mỗi câu đúng cộng
            10 điểm, chuỗi đúng cao nhất cộng thêm 5 điểm mỗi bậc và mỗi câu sai trừ 2 điểm.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[var(--radius-control)] border border-border bg-white/80 p-3.5">
              <p className="text-xs font-medium text-ink-muted">Câu trả lời đúng</p>
              <p className="mt-1 font-mono text-lg font-bold text-success">+10 điểm</p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-white/80 p-3.5">
              <p className="text-xs font-medium text-ink-muted">Thưởng chuỗi đúng</p>
              <p className="mt-1 font-mono text-lg font-bold text-primary">+5 đ / chuỗi</p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-white/80 p-3.5">
              <p className="text-xs font-medium text-ink-muted">Câu trả lời sai</p>
              <p className="mt-1 font-mono text-lg font-bold text-ink">-2 điểm</p>
            </div>
          </div>

          <Button type="button" variant="pulse" size="lg" onClick={startSprint}>
            <Play className="h-4 w-4" strokeWidth={1.8} />
            <span>Bắt đầu 60 giây</span>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (phase === 'finished') {
    return (
      <Card glass bento className="chemora-noise">
        <CardHeader>
          <Badge variant="pink" className="w-fit">
            <Trophy className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>{summary.rankLabel}</span>
          </Badge>
          <CardTitle className="pt-2 text-xl">Tổng kết Thử thách 60 giây</CardTitle>
          <CardDescription>
            Bạn đã trả lời {summary.totalAnswered} câu hỏi trong lượt luyện tập vừa rồi.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-[var(--radius-control)] border border-border bg-white/85 p-4 text-center">
              <p className="text-xs text-ink-muted">Tổng điểm</p>
              <p className="mt-1 font-mono text-2xl font-bold text-primary tabular-nums">
                {summary.score}
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-white/85 p-4 text-center">
              <p className="text-xs text-ink-muted">Đúng / Sai</p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                <span className="text-success">{summary.correct}</span>
                <span className="mx-1 text-ink-muted">/</span>
                <span className="text-danger">{summary.wrong}</span>
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-white/85 p-4 text-center">
              <p className="text-xs text-ink-muted">Độ chính xác</p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                {summary.accuracyPercent}%
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-border bg-white/85 p-4 text-center">
              <p className="text-xs text-ink-muted">Chuỗi dài nhất</p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink tabular-nums">
                {summary.bestStreak}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={startSprint}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
              <span>Chơi lại</span>
            </Button>
            <Button type="button" variant="outline" onClick={() => setPhase('idle')}>
              <span>Về màn hình hướng dẫn</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Live Timer & Score HUD */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          className={cn(
            'flex items-center justify-between rounded-[var(--radius-control)] border px-4 py-3',
            secondsLeft <= 10
              ? 'border-danger/45 bg-danger-bg text-danger'
              : 'border-border-strong/75 bg-white/85 text-ink',
          )}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
            <Clock className="h-4 w-4" strokeWidth={1.7} />
            <span>Còn lại</span>
          </span>
          <span className="font-mono text-xl font-bold tabular-nums">{secondsLeft}s</span>
        </div>

        <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-white/85 px-4 py-3">
          <span className="text-xs text-ink-muted">Điểm</span>
          <span className="font-mono text-xl font-bold text-primary tabular-nums">
            {summary.score}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-white/85 px-4 py-3">
          <span className="text-xs text-ink-muted">Chuỗi</span>
          <span className="inline-flex items-center gap-1 font-mono text-xl font-bold text-ink tabular-nums">
            <Flame className="h-4 w-4 text-primary" strokeWidth={1.7} />
            {streak}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-white/85 px-4 py-3">
          <span className="text-xs text-ink-muted">Đúng / Sai</span>
          <span className="font-mono text-base font-bold tabular-nums">
            <span className="text-success">{correct}</span> /{' '}
            <span className="text-danger">{wrong}</span>
          </span>
        </div>
      </div>

      {/* Active Question Card */}
      <Card glass bento className="chemora-noise">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={gradeBadgeVariant(currentQuestion.grade_id)}>
                Hóa {currentQuestion.grade_id}
              </Badge>
              <Badge variant="outline">{currentQuestion.topic}</Badge>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPhase('finished')}
            >
              <span>Kết thúc sớm</span>
            </Button>
          </div>
          <CardTitle className="pt-2 text-lg leading-relaxed">
            {currentQuestion.prompt}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {currentQuestion.options.map((option, idx) => (
              <button
                key={`${currentQuestion.id}-${idx}`}
                type="button"
                onClick={() => handleChooseOption(idx)}
                className="flex min-h-[54px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-border bg-white/90 px-4 py-3 text-left text-sm font-medium text-ink transition-all hover:border-primary/55 hover:bg-surface-pink/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:translate-y-px"
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-pastel font-mono text-xs font-bold text-primary">
                  {OPTION_LETTERS[idx]}
                </span>
                <span className="leading-snug">{option}</span>
              </button>
            ))}
          </div>

          {lastFeedback ? (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                'flex items-start gap-2.5 rounded-[var(--radius-control)] border px-4 py-3 text-xs leading-relaxed',
                lastFeedback.isCorrect
                  ? 'border-success/35 bg-success-bg/75 text-ink-body'
                  : 'border-danger/30 bg-danger-bg/80 text-ink-body',
              )}
            >
              {lastFeedback.isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={1.8} />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" strokeWidth={1.8} />
              )}
              <span>
                <strong className="text-ink">
                  {lastFeedback.isCorrect ? 'Câu trước chính xác: ' : 'Lưu ý câu trước: '}
                </strong>
                {lastFeedback.explanation}
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// GAME 5: Ô CHỮ HÓA HỌC
// ============================================================================

function CrosswordGame() {
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const puzzle = CROSSWORD_PUZZLES[puzzleIndex];
  const validation = useMemo(() => validateCrosswordPuzzle(puzzle), [puzzle]);

  const [userGrid, setUserGrid] = useState<Record<string, string>>({});
  const [gradeResult, setGradeResult] = useState<CrosswordGradeResult | null>(null);
  const [activeDirection, setActiveDirection] = useState<CrosswordDirection>('across');
  const [activeCell, setActiveCell] = useState<string>(() => {
    const first = puzzle.words[0];
    return crosswordCellKey(first.row, first.col);
  });
  const [hintsUsed, setHintsUsed] = useState(0);

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Precompute cell metadata (start number + owning words)
  const cellMeta = useMemo(() => {
    const startNumbers: Record<string, number> = {};
    const owners: Record<string, CrosswordWord[]> = {};

    for (const word of puzzle.words) {
      const startKey = crosswordCellKey(word.row, word.col);
      if (startNumbers[startKey] === undefined) {
        startNumbers[startKey] = word.number;
      }
      for (const { row, col } of getWordCells(word)) {
        const key = crosswordCellKey(row, col);
        if (!owners[key]) owners[key] = [];
        owners[key].push(word);
      }
    }
    return { startNumbers, owners };
  }, [puzzle]);

  const activeWord = useMemo(() => {
    const owners = cellMeta.owners[activeCell] ?? [];
    return (
      owners.find((w) => w.direction === activeDirection) ??
      owners[0] ??
      puzzle.words[0]
    );
  }, [activeCell, activeDirection, cellMeta.owners, puzzle.words]);

  const activeWordKeys = useMemo(() => {
    const set = new Set<string>();
    for (const { row, col } of getWordCells(activeWord)) {
      set.add(crosswordCellKey(row, col));
    }
    return set;
  }, [activeWord]);

  const switchPuzzle = (nextIndex: number) => {
    const target = CROSSWORD_PUZZLES[nextIndex];
    setPuzzleIndex(nextIndex);
    setUserGrid({});
    setGradeResult(null);
    setHintsUsed(0);
    setActiveDirection(target.words[0].direction);
    setActiveCell(crosswordCellKey(target.words[0].row, target.words[0].col));
  };

  const focusCell = (row: number, col: number) => {
    const key = crosswordCellKey(row, col);
    if (validation.solutionGrid[key] === undefined) return;
    setActiveCell(key);
    window.requestAnimationFrame(() => {
      inputRefs.current[key]?.focus();
    });
  };

  const handleSelectCell = (row: number, col: number) => {
    const key = crosswordCellKey(row, col);
    const owners = cellMeta.owners[key] ?? [];
    if (key === activeCell && owners.length > 1) {
      setActiveDirection((prev) => (prev === 'across' ? 'down' : 'across'));
    } else if (owners.length === 1) {
      setActiveDirection(owners[0].direction);
    }
    setActiveCell(key);
  };

  const handleSelectWord = (word: CrosswordWord) => {
    setActiveDirection(word.direction);
    focusCell(word.row, word.col);
  };

  const moveStep = (row: number, col: number, dRow: number, dCol: number) => {
    let r = row + dRow;
    let c = col + dCol;
    while (r >= 0 && r < puzzle.rows && c >= 0 && c < puzzle.cols) {
      const key = crosswordCellKey(r, c);
      if (validation.solutionGrid[key] !== undefined) {
        focusCell(r, c);
        return;
      }
      r += dRow;
      c += dCol;
    }
  };

  const handleCellChange = (row: number, col: number, rawValue: string) => {
    const key = crosswordCellKey(row, col);
    const char = normalizeCrosswordChar(rawValue);
    setUserGrid((prev) => ({ ...prev, [key]: char }));
    setGradeResult(null);

    if (char) {
      const dRow = activeDirection === 'down' ? 1 : 0;
      const dCol = activeDirection === 'across' ? 1 : 0;
      const nextKey = crosswordCellKey(row + dRow, col + dCol);
      if (validation.solutionGrid[nextKey] !== undefined) {
        focusCell(row + dRow, col + dCol);
      }
    }
  };

  const handleCellKeyDown = (
    row: number,
    col: number,
    event: KeyboardEvent<HTMLInputElement>,
  ) => {
    const key = crosswordCellKey(row, col);
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setActiveDirection('across');
      moveStep(row, col, 0, 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setActiveDirection('across');
      moveStep(row, col, 0, -1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveDirection('down');
      moveStep(row, col, 1, 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveDirection('down');
      moveStep(row, col, -1, 0);
    } else if (event.key === 'Backspace') {
      if (userGrid[key]) {
        event.preventDefault();
        setUserGrid((prev) => ({ ...prev, [key]: '' }));
        setGradeResult(null);
      } else {
        event.preventDefault();
        const dRow = activeDirection === 'down' ? -1 : 0;
        const dCol = activeDirection === 'across' ? -1 : 0;
        const prevKey = crosswordCellKey(row + dRow, col + dCol);
        if (validation.solutionGrid[prevKey] !== undefined) {
          setUserGrid((prev) => ({ ...prev, [prevKey]: '' }));
          setGradeResult(null);
          focusCell(row + dRow, col + dCol);
        }
      }
    }
  };

  const handleHintOneCell = () => {
    // Prioritize an empty or wrong cell in the active word first, then anywhere in puzzle
    const prioritizedKeys = [
      ...getWordCells(activeWord).map(({ row, col }) => crosswordCellKey(row, col)),
      ...Object.keys(validation.solutionGrid),
    ];

    const targetKey = prioritizedKeys.find((k) => {
      const expected = validation.solutionGrid[k];
      return normalizeCrosswordChar(userGrid[k] ?? '') !== expected;
    });

    if (!targetKey) return;

    const nextGrid = { ...userGrid, [targetKey]: validation.solutionGrid[targetKey] };
    setUserGrid(nextGrid);
    setHintsUsed((prev) => prev + 1);
    setGradeResult(null);

    const [rStr, cStr] = targetKey.split(',');
    focusCell(Number(rStr), Number(cStr));
  };

  const handleCheckCrossword = () => {
    setGradeResult(gradeCrosswordGrid(puzzle, userGrid));
  };

  const handleResetCrossword = () => {
    setUserGrid({});
    setGradeResult(null);
    setHintsUsed(0);
    const first = puzzle.words[0];
    setActiveDirection(first.direction);
    focusCell(first.row, first.col);
  };

  const acrossWords = puzzle.words.filter((w) => w.direction === 'across');
  const downWords = puzzle.words.filter((w) => w.direction === 'down');

  return (
    <div className="space-y-5">
      {/* Puzzle Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {CROSSWORD_PUZZLES.map((item, idx) => (
            <Button
              key={item.id}
              type="button"
              variant={idx === puzzleIndex ? 'default' : 'outline'}
              size="sm"
              onClick={() => switchPuzzle(idx)}
            >
              {item.title}
            </Button>
          ))}
        </div>
        <Badge variant="outline" className="font-mono tabular-nums">
          Gợi ý đã dùng: {hintsUsed}
        </Badge>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {/* Interactive Crossword Grid */}
        <Card glass bento className="chemora-noise">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">{puzzle.title}</CardTitle>
            <CardDescription>{puzzle.subtitle}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Active Clue Strip */}
            <div className="rounded-[var(--radius-control)] border border-border-strong/70 bg-surface-pink/75 px-3.5 py-2.5 text-xs sm:text-sm">
              <span className="font-semibold text-primary">
                {activeWord.number} {activeWord.direction === 'across' ? 'Ngang' : 'Dọc'} (
                {activeWord.answer.length} chữ):{' '}
              </span>
              <span className="text-ink-body">{activeWord.clue}</span>
            </div>

            {/* Grid */}
            <div className="mx-auto w-full max-w-[440px]">
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
                }}
                role="grid"
                aria-label={puzzle.title}
              >
                {Array.from({ length: puzzle.rows }).map((_, r) =>
                  Array.from({ length: puzzle.cols }).map((__, c) => {
                    const key = crosswordCellKey(r, c);
                    const isPlayable = validation.solutionGrid[key] !== undefined;

                    if (!isPlayable) {
                      return (
                        <div
                          key={key}
                          aria-hidden="true"
                          className="aspect-square rounded-[8px] bg-surface-lavender/35"
                        />
                      );
                    }

                    const startNum = cellMeta.startNumbers[key];
                    const isFocused = activeCell === key;
                    const isInActiveWord = activeWordKeys.has(key);
                    const status = gradeResult?.cellStatus[key];

                    return (
                      <div key={key} className="relative aspect-square">
                        {startNum !== undefined ? (
                          <span className="pointer-events-none absolute top-0.5 left-1 z-10 font-mono text-[10px] font-bold leading-none text-ink-muted">
                            {startNum}
                          </span>
                        ) : null}
                        <input
                          ref={(el) => {
                            inputRefs.current[key] = el;
                          }}
                          type="text"
                          inputMode="text"
                          maxLength={2}
                          autoComplete="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          value={userGrid[key] ?? ''}
                          onFocus={() => handleSelectCell(r, c)}
                          onClick={() => handleSelectCell(r, c)}
                          onChange={(e) => handleCellChange(r, c, e.target.value)}
                          onKeyDown={(e) => handleCellKeyDown(r, c, e)}
                          aria-label={`Ô hàng ${r + 1} cột ${c + 1}${startNum ? `, bắt đầu từ số ${startNum}` : ''}`}
                          className={cn(
                            'h-full w-full rounded-[8px] border text-center font-mono text-base font-bold uppercase transition-colors focus:outline-none sm:text-lg',
                            status === 'correct'
                              ? 'border-success/60 bg-success-bg/85 text-success'
                              : status === 'wrong'
                                ? 'border-danger/60 bg-danger-bg/85 text-danger'
                                : isFocused
                                  ? 'border-primary bg-surface-pink text-ink ring-2 ring-primary/35'
                                  : isInActiveWord
                                    ? 'border-primary/45 bg-surface-pastel/85 text-ink'
                                    : 'border-border-strong/75 bg-white/95 text-ink hover:border-primary/45',
                          )}
                        />
                      </div>
                    );
                  }),
                )}
              </div>
            </div>

            {gradeResult ? (
              <LabCallout
                variant={gradeResult.isComplete ? 'lavender' : 'warning'}
                title={
                  gradeResult.isComplete
                    ? 'Xuất sắc! Bạn đã giải trọn bộ ô chữ'
                    : `Đã giải đúng ${gradeResult.solvedWordCount}/${gradeResult.totalWords} từ`
                }
                role="status"
                className={
                  gradeResult.isComplete ? 'border-success/35 bg-success-bg/70' : undefined
                }
              >
                {gradeResult.isComplete
                  ? `Hoàn thành toàn bộ ${gradeResult.totalCells} ô chữ chính xác (đã dùng ${hintsUsed} gợi ý).`
                  : `Đúng ${gradeResult.correctCells}/${gradeResult.totalCells} ô chữ. Các ô màu đỏ chưa khớp, hãy điều chỉnh lại nhé.`}
              </LabCallout>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" onClick={handleCheckCrossword}>
                <Check className="h-4 w-4" strokeWidth={1.8} />
                <span>Kiểm tra ô chữ</span>
              </Button>
              <Button type="button" variant="secondary" onClick={handleHintOneCell}>
                <Lightbulb className="h-4 w-4" strokeWidth={1.6} />
                <span>Gợi ý 1 ô</span>
              </Button>
              <Button type="button" variant="outline" onClick={handleResetCrossword}>
                <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
                <span>Làm lại</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Clue Lists */}
        <Card glass>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Danh sách gợi ý</CardTitle>
            <CardDescription>
              Nhấn vào một gợi ý để chuyển nhanh con trỏ tới từ tương ứng. Dùng phím mũi tên để di chuyển trong lưới.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <h4 className="font-display text-xs font-bold uppercase tracking-wider text-primary">
                Hàng ngang
              </h4>
              <ul className="space-y-2">
                {acrossWords.map((word) => {
                  const isActive = activeWord.id === word.id;
                  const isWordSolved = gradeResult?.solvedWordIds.includes(word.id) ?? false;
                  return (
                    <li key={word.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectWord(word)}
                        className={cn(
                          'flex w-full cursor-pointer items-start justify-between gap-2 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35',
                          isActive
                            ? 'border-primary/60 bg-surface-pink/80 text-ink'
                            : 'border-border bg-white/80 text-ink-body hover:border-primary/40 hover:bg-surface-pastel/55',
                        )}
                      >
                        <span>
                          <strong className="font-mono text-primary">{word.number}.</strong>{' '}
                          {word.clue}{' '}
                          <span className="font-mono text-xs text-ink-muted">
                            ({word.answer.length} chữ)
                          </span>
                        </span>
                        {isWordSolved ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-success"
                            strokeWidth={1.8}
                          />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="space-y-2">
              <h4 className="font-display text-xs font-bold uppercase tracking-wider text-primary">
                Hàng dọc
              </h4>
              <ul className="space-y-2">
                {downWords.map((word) => {
                  const isActive = activeWord.id === word.id;
                  const isWordSolved = gradeResult?.solvedWordIds.includes(word.id) ?? false;
                  return (
                    <li key={word.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectWord(word)}
                        className={cn(
                          'flex w-full cursor-pointer items-start justify-between gap-2 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35',
                          isActive
                            ? 'border-primary/60 bg-surface-pink/80 text-ink'
                            : 'border-border bg-white/80 text-ink-body hover:border-primary/40 hover:bg-surface-pastel/55',
                        )}
                      >
                        <span>
                          <strong className="font-mono text-primary">{word.number}.</strong>{' '}
                          {word.clue}{' '}
                          <span className="font-mono text-xs text-ink-muted">
                            ({word.answer.length} chữ)
                          </span>
                        </span>
                        {isWordSolved ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-success"
                            strokeWidth={1.8}
                          />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN PAGE SHELL
// ============================================================================

export function SoloGamesPage() {
  const [activeGame, setActiveGame] = useState<SoloGameId>('balance_equation');
  const activeMeta = SOLO_GAMES_META.find((g) => g.id === activeGame) ?? SOLO_GAMES_META[0];

  return (
    <div className="space-y-6">
      {/* Header + Back Link */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="pink">
              <Gamepad2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Chơi tự luyện — Không cần mã phòng</span>
            </Badge>
            <Badge variant="outline" className="font-mono tabular-nums">
              5 chế độ Hóa học THPT
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">
            Trò chơi Hóa học tự luyện
          </h1>
          <p className="text-sm text-ink-muted">
            Rèn luyện phản xạ cân bằng phương trình, nhớ nhanh công thức, nguyên tố và thuật ngữ chuẩn GDPT 2018.
          </p>
        </div>

        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link to="/app/rooms">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            <span>Về Phòng trò chơi</span>
          </Link>
        </Button>
      </div>

      {/* 5-Game Hub Selector Cards */}
      <div
        role="tablist"
        aria-label="Chọn chế độ trò chơi tự luyện"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        {SOLO_GAMES_META.map((game) => {
          const Icon = GAME_ICONS[game.id];
          const selected = activeGame === game.id;
          return (
            <button
              key={game.id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`solo-panel-${game.id}`}
              id={`solo-tab-${game.id}`}
              onClick={() => setActiveGame(game.id)}
              className={cn(
                'flex cursor-pointer flex-col justify-between gap-2.5 rounded-[var(--radius-card)] border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                selected
                  ? 'border-primary/70 bg-surface-pink/90 shadow-[var(--shadow-soft)] ring-1 ring-primary/25'
                  : 'border-border bg-white/80 hover:border-primary/40 hover:bg-surface-pastel/60',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    'inline-flex h-9 w-9 items-center justify-center rounded-full',
                    selected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-surface-pastel text-primary',
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.7} />
                </span>
                <span className="font-mono text-[11px] text-ink-muted">{game.estimatedTime}</span>
              </div>
              <div>
                <p className="font-display text-sm font-bold leading-snug text-ink">
                  {game.shortTitle}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">{game.badgeLabel}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Game Panel */}
      <section
        id={`solo-panel-${activeMeta.id}`}
        role="tabpanel"
        aria-labelledby={`solo-tab-${activeMeta.id}`}
        className="space-y-4"
      >
        <div className="flex flex-col gap-1 border-b border-border/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">{activeMeta.title}</h2>
            <p className="text-sm text-ink-muted">{activeMeta.subtitle}</p>
          </div>
          <Badge variant="lavender" className="w-fit">
            {activeMeta.badgeLabel}
          </Badge>
        </div>

        {activeGame === 'balance_equation' ? <BalanceEquationGame /> : null}
        {activeGame === 'match_formula' ? <MatchFormulaGame /> : null}
        {activeGame === 'mystery_element' ? <MysteryElementGame /> : null}
        {activeGame === 'sprint_60s' ? <Sprint60sGame /> : null}
        {activeGame === 'crossword' ? <CrosswordGame /> : null}
      </section>
    </div>
  );
}

export default SoloGamesPage;
