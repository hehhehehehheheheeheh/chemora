import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHEMISTRY_FORMULAS,
  FORMULA_ID_REGEX,
  filterFormulas,
  getTopicsForGrade,
  normalizeVietnameseSearch,
} from '../src/data/formulas.ts';

test('dataset contains at least 5 curated GDPT 2018 formulas per THPT grade (10, 11, 12)', () => {
  assert.ok(CHEMISTRY_FORMULAS.length >= 15, `Expected at least 15 formulas, got ${CHEMISTRY_FORMULAS.length}`);

  for (const grade of [10, 11, 12]) {
    const count = CHEMISTRY_FORMULAS.filter((f) => f.grade_id === grade).length;
    assert.ok(count >= 5, `Expected at least 5 formulas for grade ${grade}, got ${count}`);
  }
});

test('all formulas have unique valid slug IDs and complete non-empty metadata', () => {
  const seenIds = new Set();

  for (const formula of CHEMISTRY_FORMULAS) {
    assert.match(formula.id, FORMULA_ID_REGEX, `Invalid formula slug ID: ${formula.id}`);
    assert.ok(!seenIds.has(formula.id), `Duplicate formula ID: ${formula.id}`);
    seenIds.add(formula.id);

    assert.ok(formula.title.trim().length > 0, `Empty title for ${formula.id}`);
    assert.ok(formula.topic.trim().length > 0, `Empty topic for ${formula.id}`);
    assert.ok(formula.formula_latex.trim().length > 0, `Empty formula_latex for ${formula.id}`);
    assert.ok(formula.conditions.trim().length > 0, `Empty conditions for ${formula.id}`);
    assert.ok(formula.example_md.trim().length > 0, `Empty example_md for ${formula.id}`);
    assert.ok(Array.isArray(formula.search_keywords) && formula.search_keywords.length > 0);

    assert.ok(formula.symbols.length > 0, `Missing symbols for ${formula.id}`);
    for (const sym of formula.symbols) {
      assert.ok(sym.symbol.trim().length > 0, `Empty symbol in ${formula.id}`);
      assert.ok(sym.meaning.trim().length > 0, `Empty symbol meaning in ${formula.id}`);
      assert.ok(sym.unit.trim().length > 0, `Empty symbol unit in ${formula.id}`);
    }
  }
});

test('normalizeVietnameseSearch strips diacritics, converts đ/Đ to d, and lowercases', () => {
  assert.equal(normalizeVietnameseSearch('Nồng độ mol ĐKC'), 'nong do mol dkc');
  assert.equal(normalizeVietnameseSearch('  Định   luật   Faraday  '), 'dinh luat faraday');
  assert.equal(normalizeVietnameseSearch('Biến thiên enthalpy chuẩn'), 'bien thien enthalpy chuan');
});

test('accent-insensitive Vietnamese search matches titles, topics, keywords, and symbols', () => {
  const nongDoResults = filterFormulas(CHEMISTRY_FORMULAS, { query: 'nong do mol' });
  assert.ok(
    nongDoResults.some((f) => f.id === 'nong-do-mol'),
    'Expected "nong do mol" to match Nồng độ mol của dung dịch',
  );

  const faradayResults = filterFormulas(CHEMISTRY_FORMULAS, { query: 'dien phan' });
  assert.ok(
    faradayResults.some((f) => f.id === 'dinh-luat-faraday-dien-phan'),
    'Expected "dien phan" to match Định luật Faraday về điện phân',
  );

  const enthalpyResults = filterFormulas(CHEMISTRY_FORMULAS, { query: 'nhiet tao thanh' });
  assert.ok(
    enthalpyResults.some((f) => f.id === 'bien-thien-enthalpy-chuan'),
    'Expected "nhiet tao thanh" to match Biến thiên enthalpy chuẩn',
  );

  const dkcResults = filterFormulas(CHEMISTRY_FORMULAS, { query: 'đkc' });
  assert.ok(
    dkcResults.some((f) => f.id === 'the-tich-khi-dkc'),
    'Expected "đkc" to match Thể tích khí ở điều kiện chuẩn',
  );
});

test('filterFormulas accurately filters by grade, topic, and onlySaved', () => {
  const grade11 = filterFormulas(CHEMISTRY_FORMULAS, { grade: 11 });
  assert.ok(grade11.length >= 5);
  assert.ok(grade11.every((f) => f.grade_id === 11));

  const grade12Topics = getTopicsForGrade(CHEMISTRY_FORMULAS, 12);
  assert.ok(grade12Topics.includes('Pin điện và điện phân'));

  const pinTopic = filterFormulas(CHEMISTRY_FORMULAS, {
    grade: 12,
    topic: 'Pin điện và điện phân',
  });
  assert.equal(pinTopic.length, 2);
  assert.ok(pinTopic.some((f) => f.id === 'suc-dien-dong-pin-dien-hoa'));
  assert.ok(pinTopic.some((f) => f.id === 'dinh-luat-faraday-dien-phan'));

  const savedIds = new Set(['nong-do-mol', 'dinh-luat-faraday-dien-phan']);
  const savedOnly = filterFormulas(CHEMISTRY_FORMULAS, {
    savedIds,
    onlySaved: true,
  });
  assert.equal(savedOnly.length, 2);
  assert.deepEqual(
    savedOnly.map((f) => f.id),
    ['nong-do-mol', 'dinh-luat-faraday-dien-phan'],
  );

  const savedGrade12 = filterFormulas(CHEMISTRY_FORMULAS, {
    grade: 12,
    savedIds,
    onlySaved: true,
  });
  assert.deepEqual(
    savedGrade12.map((f) => f.id),
    ['dinh-luat-faraday-dien-phan'],
  );
});
