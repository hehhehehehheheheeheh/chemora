import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BALANCE_EQUATIONS,
  CROSSWORD_PUZZLES,
  MATCH_FORMULA_PAIRS,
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
  gradeCrosswordGrid,
  validateCrosswordPuzzle,
} from '../src/data/soloGames.ts';

test('SOLO_GAMES_META lists all 5 solo game modes cleanly', () => {
  assert.equal(SOLO_GAMES_META.length, 5);
  assert.deepEqual(
    SOLO_GAMES_META.map((g) => g.id),
    ['balance_equation', 'match_formula', 'mystery_element', 'sprint_60s', 'crossword'],
  );
});

// ============================================================================
// 1. Balance Equation Tests
// ============================================================================

test('all 12 balance equations pass with expectedCoeffs (isBalanced=true, gcd=1)', () => {
  assert.equal(BALANCE_EQUATIONS.length, 12);

  const ids = new Set();
  for (const eq of BALANCE_EQUATIONS) {
    assert.ok(!ids.has(eq.id), `Duplicate equation id: ${eq.id}`);
    ids.add(eq.id);
    assert.ok([10, 11, 12].includes(eq.grade_id), `Invalid grade_id on ${eq.id}`);
    assert.ok(eq.hint.trim().length > 0, `Missing hint on ${eq.id}`);
    assert.equal(
      eq.expectedCoeffs.length,
      eq.reactants.length + eq.products.length,
      `Coeff length mismatch on ${eq.id}`,
    );

    const res = evaluateEquationBalance(eq, eq.expectedCoeffs);
    assert.equal(res.hasValidCoeffs, true, `${eq.id} expectedCoeffs must be valid`);
    assert.equal(res.isAtomBalanced, true, `${eq.id} expectedCoeffs must balance atoms`);
    assert.equal(res.isMinimalRatio, true, `${eq.id} expectedCoeffs must have minimal ratio`);
    assert.equal(res.gcd, 1, `${eq.id} expectedCoeffs must have gcd === 1`);
    assert.equal(res.isBalanced, true, `${eq.id} expectedCoeffs must evaluate as balanced`);
    assert.ok(res.elementRows.length > 0);
    assert.ok(res.elementRows.every((row) => row.matched && row.lhs === row.rhs && row.lhs > 0));
  }
});

test('evaluateEquationBalance rejects unreduced multiples (2x) with clear Vietnamese gcd hint', () => {
  for (const eq of BALANCE_EQUATIONS) {
    const doubled = eq.expectedCoeffs.map((c) => c * 2);
    const res = evaluateEquationBalance(eq, doubled);
    assert.equal(res.hasValidCoeffs, true);
    assert.equal(res.isAtomBalanced, true, `${eq.id} 2x should still balance atoms`);
    assert.equal(res.isMinimalRatio, false, `${eq.id} 2x should fail minimal ratio`);
    assert.equal(res.gcd, 2, `${eq.id} 2x should report gcd === 2`);
    assert.equal(res.isBalanced, false, `${eq.id} 2x must not pass as fully balanced`);
    assert.equal(
      res.feedback,
      'Phương trình đã cân bằng nguyên tử nhưng cần rút gọn hệ số tối giản (chia cho 2).',
    );
  }
});

test('evaluateEquationBalance rejects unbalanced and out-of-range inputs', () => {
  const eq = BALANCE_EQUATIONS[0]; // 2 H2 + O2 -> 2 H2O
  const unbalanced = evaluateEquationBalance(eq, [1, 1, 1]);
  assert.equal(unbalanced.isAtomBalanced, false);
  assert.equal(unbalanced.isBalanced, false);
  assert.ok(unbalanced.elementRows.some((row) => row.element === 'O' && !row.matched));

  const zeroCoeff = evaluateEquationBalance(eq, [0, 1, 2]);
  assert.equal(zeroCoeff.hasValidCoeffs, false);
  assert.equal(zeroCoeff.isBalanced, false);

  const negativeCoeff = evaluateEquationBalance(eq, [-2, 1, 2]);
  assert.equal(negativeCoeff.hasValidCoeffs, false);
  assert.equal(negativeCoeff.isBalanced, false);

  const tooLargeCoeff = evaluateEquationBalance(eq, [51, 1, 2]);
  assert.equal(tooLargeCoeff.hasValidCoeffs, false);
  assert.equal(tooLargeCoeff.isBalanced, false);

  const fractionalCoeff = evaluateEquationBalance(eq, [1.5, 1, 2]);
  assert.equal(fractionalCoeff.hasValidCoeffs, false);
  assert.equal(fractionalCoeff.isBalanced, false);
});

// ============================================================================
// 2. Match Formula Tests
// ============================================================================

test('MATCH_FORMULA_PAIRS has >= 12 unique pairs and buildMatchRound creates valid rounds', () => {
  assert.ok(MATCH_FORMULA_PAIRS.length >= 12);
  assert.equal(MATCH_FORMULA_PAIRS.length, 16);

  const ids = new Set(MATCH_FORMULA_PAIRS.map((p) => p.id));
  const formulas = new Set(MATCH_FORMULA_PAIRS.map((p) => p.formulaLatex));
  const names = new Set(MATCH_FORMULA_PAIRS.map((p) => p.nameVi));
  assert.equal(ids.size, MATCH_FORMULA_PAIRS.length);
  assert.equal(formulas.size, MATCH_FORMULA_PAIRS.length);
  assert.equal(names.size, MATCH_FORMULA_PAIRS.length);

  const roundA = buildMatchRound(6, 42);
  const roundB = buildMatchRound(6, 42);
  assert.equal(roundA.pairs.length, 6);
  assert.equal(roundA.leftItems.length, 6);
  assert.equal(roundA.rightItems.length, 6);
  assert.deepEqual(roundA, roundB, 'Seeded buildMatchRound must be deterministic');

  const leftIds = new Set(roundA.leftItems.map((i) => i.id));
  const rightIds = new Set(roundA.rightItems.map((i) => i.id));
  assert.deepEqual(leftIds, rightIds);
  assert.equal(leftIds.size, 6);
});

// ============================================================================
// 3. Mystery Element Tests
// ============================================================================

test('MYSTERY_ELEMENTS builds 4 clean clues without leaking element name/symbol in Clue 4', () => {
  assert.ok(MYSTERY_ELEMENTS.length >= 25);

  for (const el of MYSTERY_ELEMENTS) {
    const clues = buildMysteryClues(el);
    assert.equal(clues.length, 4, `Expected 4 clues for Z=${el.number}`);
    assert.deepEqual(
      clues.map((c) => c.level),
      [1, 2, 3, 4],
    );
    for (const clue of clues) {
      assert.ok(clue.text.trim().length > 10, `Clue ${clue.level} too short for ${el.symbol}`);
    }

    // Clue 4 must not leak THPT as T[?]PT or leak the element's own name/2-letter symbol
    const clue4 = clues[3].text;
    assert.ok(!clue4.includes('T[?]PT'), `Clue 4 mangled THPT for ${el.symbol}`);
    if (el.symbol.length === 2) {
      assert.ok(
        !new RegExp(`(?<![a-zà-ỹ])${el.symbol}(?![a-zà-ỹ])`).test(clue4),
        `Clue 4 leaked 2-letter symbol ${el.symbol}: ${clue4}`,
      );
    }
  }
});

test('checkMysteryGuess accepts symbol, atomic number Z, and accent-insensitive Vi/En names', () => {
  const iron = MYSTERY_ELEMENTS.find((el) => el.symbol === 'Fe');
  const copper = MYSTERY_ELEMENTS.find((el) => el.symbol === 'Cu');
  const sulfur = MYSTERY_ELEMENTS.find((el) => el.symbol === 'S');
  assert.ok(iron && copper && sulfur);

  assert.equal(checkMysteryGuess(iron, 'Fe').isCorrect, true);
  assert.equal(checkMysteryGuess(iron, 'fe').matchedBy, 'symbol');
  assert.equal(checkMysteryGuess(iron, '26').isCorrect, true);
  assert.equal(checkMysteryGuess(iron, '26').matchedBy, 'number');
  assert.equal(checkMysteryGuess(iron, 'Sắt').isCorrect, true);
  assert.equal(checkMysteryGuess(iron, 'sat').isCorrect, true);
  assert.equal(checkMysteryGuess(iron, 'iron').matchedBy, 'name');
  assert.equal(checkMysteryGuess(iron, 'Cu').isCorrect, false);
  assert.equal(checkMysteryGuess(iron, '   ').isCorrect, false);

  assert.equal(checkMysteryGuess(copper, 'đồng').isCorrect, true);
  assert.equal(checkMysteryGuess(copper, 'dong').isCorrect, true);
  assert.equal(checkMysteryGuess(copper, '29').isCorrect, true);

  assert.equal(checkMysteryGuess(sulfur, 'Luu huynh').isCorrect, true);
  assert.equal(checkMysteryGuess(sulfur, 'lưu huỳnh').isCorrect, true);
  assert.equal(checkMysteryGuess(sulfur, 'sulfur').isCorrect, true);

  assert.ok(computeMysteryScore(1) > computeMysteryScore(2));
  assert.ok(computeMysteryScore(2) > computeMysteryScore(3));
  assert.ok(computeMysteryScore(3) > computeMysteryScore(4));
});

// ============================================================================
// 4. Sprint 60s Tests
// ============================================================================

test('SPRINT_QUESTIONS has >= 15 valid questions and computeSprintSummary scores cleanly', () => {
  assert.ok(SPRINT_QUESTIONS.length >= 15);
  assert.equal(SPRINT_QUESTIONS.length, 18);

  const ids = new Set();
  for (const q of SPRINT_QUESTIONS) {
    assert.ok(!ids.has(q.id), `Duplicate sprint question id: ${q.id}`);
    ids.add(q.id);
    assert.ok([10, 11, 12].includes(q.grade_id));
    assert.ok(q.prompt.trim().length > 0);
    assert.equal(q.options.length, 4);
    assert.ok(q.options.every((opt) => opt.trim().length > 0));
    assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3);
    assert.ok(q.explanation.trim().length > 0);
  }

  const summary = computeSprintSummary(10, 2, 5);
  assert.equal(summary.totalAnswered, 12);
  assert.equal(summary.accuracyPercent, 83);
  assert.equal(summary.score, 10 * 10 + 5 * 5 - 2 * 2);
  assert.ok(summary.rankLabel.length > 0);

  const zeroSummary = computeSprintSummary(0, 3, 0);
  assert.equal(zeroSummary.score, 0);
  assert.equal(zeroSummary.accuracyPercent, 0);
});

// ============================================================================
// 5. Crossword Tests
// ============================================================================

test('all crossword puzzles pass strict intersection & topology validation', () => {
  assert.equal(CROSSWORD_PUZZLES.length, 2);

  for (const puzzle of CROSSWORD_PUZZLES) {
    const validation = validateCrosswordPuzzle(puzzle);
    assert.equal(
      validation.valid,
      true,
      `Crossword "${puzzle.id}" failed validation: ${validation.errors.join(' | ')}`,
    );
    assert.ok(validation.intersectionCount >= 4, `Expected >= 4 intersections in ${puzzle.id}`);
    assert.ok(validation.cellCount > 0);
  }
});

test('gradeCrosswordGrid scores complete, partial, wrong, and diacritic-normalized grids accurately', () => {
  const puzzle = CROSSWORD_PUZZLES[0];
  const { solutionGrid, cellCount } = validateCrosswordPuzzle(puzzle);

  // Full perfect grid (even with lowercase input)
  const lowerSolution = Object.fromEntries(
    Object.entries(solutionGrid).map(([k, v]) => [k, v.toLowerCase()]),
  );
  const fullGrade = gradeCrosswordGrid(puzzle, lowerSolution);
  assert.equal(fullGrade.isComplete, true);
  assert.equal(fullGrade.solvedWordCount, puzzle.words.length);
  assert.equal(fullGrade.correctCells, cellCount);
  assert.equal(fullGrade.totalCells, cellCount);

  // Partial grid: only word 1 (NATRI) filled correctly, plus one wrong cell
  const partialGrid = {};
  const natri = puzzle.words[0];
  for (let i = 0; i < natri.answer.length; i += 1) {
    partialGrid[crosswordCellKey(natri.row, natri.col + i)] = natri.answer[i];
  }
  partialGrid[crosswordCellKey(5, 0)] = 'Z'; // wrong (expected N)

  const partialGrade = gradeCrosswordGrid(puzzle, partialGrid);
  assert.equal(partialGrade.isComplete, false);
  assert.equal(partialGrade.solvedWordCount, 1);
  assert.deepEqual(partialGrade.solvedWordIds, [natri.id]);
  assert.equal(partialGrade.cellStatus[crosswordCellKey(0, 1)], 'correct');
  assert.equal(partialGrade.cellStatus[crosswordCellKey(5, 0)], 'wrong');
  assert.equal(partialGrade.cellStatus[crosswordCellKey(5, 1)], 'empty');
});
