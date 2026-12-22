import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EVERYDAY_CASE_ID_REGEX,
  EVERYDAY_CHEMISTRY_CASES,
  filterEverydayChemistryCases,
  normalizeEverydaySearch,
} from '../src/data/everydayChemistry.ts';

test('curated everyday chemistry dataset has at least 6 case studies covering THPT grades 10, 11, and 12', () => {
  assert.ok(
    EVERYDAY_CHEMISTRY_CASES.length >= 6,
    `Expected at least 6 curated case studies, got ${EVERYDAY_CHEMISTRY_CASES.length}`,
  );

  for (const grade of [10, 11, 12]) {
    const count = EVERYDAY_CHEMISTRY_CASES.filter((item) => item.grade_id === grade).length;
    assert.ok(count >= 2, `Expected at least 2 case studies for grade ${grade}, got ${count}`);
  }
});

test('all everyday chemistry cases have unique valid IDs, complete metadata, and safe internal links', () => {
  const seenIds = new Set();
  const allowedRoutePrefixes = ['/app/learn', '/app/lab', '/app/library/formulas'];

  for (const item of EVERYDAY_CHEMISTRY_CASES) {
    assert.match(item.id, EVERYDAY_CASE_ID_REGEX, `Invalid case ID: ${item.id}`);
    assert.ok(!seenIds.has(item.id), `Duplicate case ID: ${item.id}`);
    seenIds.add(item.id);

    assert.ok(item.title.trim().length > 0, `Empty title for ${item.id}`);
    assert.ok(item.category.trim().length > 0, `Empty category for ${item.id}`);
    assert.ok(item.phenomenon.trim().length > 0, `Empty phenomenon for ${item.id}`);
    assert.ok(item.formula_latex.trim().length > 0, `Empty formula_latex for ${item.id}`);
    assert.ok(item.chemistry_explanation.trim().length > 0, `Empty chemistry_explanation for ${item.id}`);
    assert.ok(item.discovery_question.trim().length > 0, `Empty discovery_question for ${item.id}`);
    assert.ok(item.discovery_answer.trim().length > 0, `Empty discovery_answer for ${item.id}`);
    assert.ok(item.safety_note.trim().length > 0, `Empty safety_note for ${item.id}`);
    assert.ok(Array.isArray(item.search_keywords) && item.search_keywords.length > 0);
    assert.ok(Array.isArray(item.related_links) && item.related_links.length > 0);

    for (const link of item.related_links) {
      assert.ok(link.label.trim().length > 0, `Empty link label in ${item.id}`);
      assert.ok(
        allowedRoutePrefixes.some((prefix) => link.to.startsWith(prefix)),
        `Unexpected internal route "${link.to}" in ${item.id}`,
      );
    }
  }
});

test('normalizeEverydaySearch handles Vietnamese diacritics and đ/Đ cleanly', () => {
  assert.equal(normalizeEverydaySearch('Hóa học đời sống'), 'hoa hoc doi song');
  assert.equal(normalizeEverydaySearch('Đinh Sắt Bị Gỉ'), 'dinh sat bi gi');
  assert.equal(normalizeEverydaySearch('  Diệp   lục  &  Quang hợp '), 'diep luc & quang hop');
});

test('filterEverydayChemistryCases filters accurately by grade and accent-insensitive query', () => {
  const grade12 = filterEverydayChemistryCases(EVERYDAY_CHEMISTRY_CASES, { grade: 12 });
  assert.equal(grade12.length, 2);
  assert.ok(grade12.every((item) => item.grade_id === 12));

  const rustResults = filterEverydayChemistryCases(EVERYDAY_CHEMISTRY_CASES, {
    query: 'sat bi gi',
  });
  assert.ok(
    rustResults.some((item) => item.id === 'sat-bi-gi-an-mon-dien-hoa'),
    'Expected "sat bi gi" to match iron rusting case study',
  );

  const soapResults = filterEverydayChemistryCases(EVERYDAY_CHEMISTRY_CASES, {
    query: 'xa phong',
  });
  assert.ok(
    soapResults.some((item) => item.id === 'co-che-lam-sach-cua-xa-phong'),
    'Expected "xa phong" to match soap micelle case study',
  );

  const cabbageResults = filterEverydayChemistryCases(EVERYDAY_CHEMISTRY_CASES, {
    grade: 11,
    query: 'bap cai tim',
  });
  assert.equal(cabbageResults.length, 1);
  assert.equal(cabbageResults[0].id, 'bap-cai-tim-chat-chi-thi-ph');

  const noMatch = filterEverydayChemistryCases(EVERYDAY_CHEMISTRY_CASES, {
    grade: 10,
    query: 'xa phong',
  });
  assert.equal(noMatch.length, 0);
});
