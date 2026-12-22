import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ELEMENTS,
  ELEMENT_FAMILIES,
  normalizeSearchText,
  searchElements,
} from '../src/components/chemistry/elements.ts';

test('ELEMENTS dataset contains exactly 118 elements with unique atomic numbers 1..118', () => {
  assert.equal(ELEMENTS.length, 118);

  const numbers = ELEMENTS.map((el) => el.number);
  const uniqueNumbers = new Set(numbers);
  assert.equal(uniqueNumbers.size, 118);

  for (let z = 1; z <= 118; z += 1) {
    assert.equal(ELEMENTS[z - 1].number, z, `Element at index ${z - 1} must have atomic number ${z}`);
  }
});

test('All element symbols are unique non-empty strings with key IUPAC symbols accurate', () => {
  const symbols = new Set();
  for (const el of ELEMENTS) {
    assert.equal(typeof el.symbol, 'string');
    assert.ok(el.symbol.trim().length > 0, `Symbol missing for Z=${el.number}`);
    assert.ok(!symbols.has(el.symbol), `Duplicate symbol found: ${el.symbol}`);
    symbols.add(el.symbol);
  }

  const byNumber = new Map(ELEMENTS.map((el) => [el.number, el]));
  assert.equal(byNumber.get(1)?.symbol, 'H');
  assert.equal(byNumber.get(2)?.symbol, 'He');
  assert.equal(byNumber.get(6)?.symbol, 'C');
  assert.equal(byNumber.get(7)?.symbol, 'N');
  assert.equal(byNumber.get(8)?.symbol, 'O');
  assert.equal(byNumber.get(11)?.symbol, 'Na');
  assert.equal(byNumber.get(17)?.symbol, 'Cl');
  assert.equal(byNumber.get(19)?.symbol, 'K');
  assert.equal(byNumber.get(26)?.symbol, 'Fe');
  assert.equal(byNumber.get(29)?.symbol, 'Cu');
  assert.equal(byNumber.get(47)?.symbol, 'Ag');
  assert.equal(byNumber.get(57)?.symbol, 'La');
  assert.equal(byNumber.get(71)?.symbol, 'Lu');
  assert.equal(byNumber.get(79)?.symbol, 'Au');
  assert.equal(byNumber.get(80)?.symbol, 'Hg');
  assert.equal(byNumber.get(82)?.symbol, 'Pb');
  assert.equal(byNumber.get(89)?.symbol, 'Ac');
  assert.equal(byNumber.get(103)?.symbol, 'Lr');
  assert.equal(byNumber.get(118)?.symbol, 'Og');
});

test('Grid coordinates are collision-free and leave placeholder cells (6,3) and (7,3) unoccupied', () => {
  const occupied = new Map();

  for (const el of ELEMENTS) {
    const key = `${el.gridRow},${el.gridCol}`;
    assert.ok(
      !occupied.has(key),
      `Grid collision at (${key}) between ${occupied.get(key)} and ${el.symbol} (${el.number})`,
    );
    occupied.set(key, `${el.symbol} (${el.number})`);

    assert.notEqual(key, '6,3', 'Slot (6, 3) must remain reserved for 57–71 placeholder');
    assert.notEqual(key, '7,3', 'Slot (7, 3) must remain reserved for 89–103 placeholder');
  }
});

test('Lanthanides (57..71) and Actinides (89..103) occupy rows 9 and 10 cols 4..18 with group === null', () => {
  const byNumber = new Map(ELEMENTS.map((el) => [el.number, el]));

  for (let z = 57; z <= 71; z += 1) {
    const el = byNumber.get(z);
    assert.ok(el, `Missing Lanthanide Z=${z}`);
    assert.equal(el.family, 'lanthanide', `Z=${z} must have family 'lanthanide'`);
    assert.equal(el.group, null, `Lanthanide Z=${z} must have group === null`);
    assert.equal(el.period, 6, `Lanthanide Z=${z} must be in period 6`);
    assert.equal(el.gridRow, 9, `Lanthanide Z=${z} must be at gridRow 9`);
    assert.equal(el.gridCol, 4 + (z - 57), `Lanthanide Z=${z} must be at gridCol ${4 + (z - 57)}`);
  }

  for (let z = 89; z <= 103; z += 1) {
    const el = byNumber.get(z);
    assert.ok(el, `Missing Actinide Z=${z}`);
    assert.equal(el.family, 'actinide', `Z=${z} must have family 'actinide'`);
    assert.equal(el.group, null, `Actinide Z=${z} must have group === null`);
    assert.equal(el.period, 7, `Actinide Z=${z} must be in period 7`);
    assert.equal(el.gridRow, 10, `Actinide Z=${z} must be at gridRow 10`);
    assert.equal(el.gridCol, 4 + (z - 89), `Actinide Z=${z} must be at gridCol ${4 + (z - 89)}`);
  }

  // Verify non-f-block elements have valid main-table group and period alignment
  for (const el of ELEMENTS) {
    if (el.family !== 'lanthanide' && el.family !== 'actinide') {
      assert.ok(el.group !== null && el.group >= 1 && el.group <= 18, `Z=${el.number} needs valid group 1..18`);
      assert.equal(el.gridRow, el.period, `Main element Z=${el.number} gridRow should match period`);
      assert.equal(el.gridCol, el.group, `Main element Z=${el.number} gridCol should match group`);
    }
  }
});

test('ELEMENT_FAMILIES covers all 10 families with valid metadata and matches all elements', () => {
  assert.equal(ELEMENT_FAMILIES.length, 10);
  const familyIds = new Set(ELEMENT_FAMILIES.map((f) => f.id));
  assert.equal(familyIds.size, 10);

  for (const fam of ELEMENT_FAMILIES) {
    assert.ok(fam.labelVi.length > 0);
    assert.ok(fam.bgVar.startsWith('--elem-'));
    assert.ok(fam.borderVar.startsWith('--elem-'));
    assert.ok(fam.textHex.startsWith('#'));
  }

  for (const el of ELEMENTS) {
    assert.ok(familyIds.has(el.family), `Unknown family "${el.family}" on Z=${el.number}`);
    assert.ok(el.nameVi.length > 0);
    assert.ok(el.atomicMass.length > 0);
    assert.ok(el.electronConfig.length > 0);
    assert.ok(el.groupLabelVi.length > 0);
    assert.ok(el.summaryVi.length > 0);
  }
});

test('normalizeSearchText strips Vietnamese diacritics and converts đ/Đ to d', () => {
  assert.equal(normalizeSearchText('Đồng'), 'dong');
  assert.equal(normalizeSearchText('Lưu huỳnh'), 'luu huynh');
  assert.equal(normalizeSearchText('  Hiđro  '), 'hidro');
  assert.equal(normalizeSearchText('SẮT'), 'sat');
  assert.equal(normalizeSearchText('ĐỒNG'), 'dong');
});

test('searchElements ranks exact symbol, exact atomic number, Vietnamese names, and filters families', () => {
  // Empty query returns all 118 elements in order
  const all = searchElements(ELEMENTS, '', 'all');
  assert.equal(all.length, 118);
  assert.equal(all[0].number, 1);
  assert.equal(all[117].number, 118);

  // Exact symbol 'O' puts Oxygen first
  const bySymbolO = searchElements(ELEMENTS, 'O');
  assert.ok(bySymbolO.length > 0);
  assert.equal(bySymbolO[0].symbol, 'O');
  assert.equal(bySymbolO[0].number, 8);

  // Exact atomic number '26' puts Iron first
  const byNumber26 = searchElements(ELEMENTS, '26');
  assert.ok(byNumber26.length > 0);
  assert.equal(byNumber26[0].number, 26);
  assert.equal(byNumber26[0].symbol, 'Fe');

  // Accent-insensitive Vietnamese searches
  const satResults = searchElements(ELEMENTS, 'sat');
  assert.ok(satResults.some((el) => el.symbol === 'Fe'), 'Expected "sat" to find Fe');

  const oxiResults = searchElements(ELEMENTS, 'oxi');
  assert.ok(oxiResults.some((el) => el.symbol === 'O'), 'Expected "oxi" to find O');
  assert.equal(oxiResults[0].symbol, 'O');

  const luuHuynhResults = searchElements(ELEMENTS, 'luu huynh');
  assert.ok(luuHuynhResults.some((el) => el.symbol === 'S'), 'Expected "luu huynh" to find S');
  assert.equal(luuHuynhResults[0].symbol, 'S');

  const dongResults = searchElements(ELEMENTS, 'dong');
  assert.ok(dongResults.some((el) => el.symbol === 'Cu'), 'Expected "dong" to find Cu');
  assert.equal(dongResults[0].symbol, 'Cu');

  // Halogen family filter
  const halogens = searchElements(ELEMENTS, '', 'halogen');
  assert.deepEqual(
    halogens.map((el) => el.symbol),
    ['F', 'Cl', 'Br', 'I', 'At', 'Ts'],
  );

  // Combined family + query filter
  const nonmetalO = searchElements(ELEMENTS, 'o', 'nonmetal');
  assert.equal(nonmetalO[0].symbol, 'O');
  assert.ok(!nonmetalO.some((el) => el.symbol === 'Os'));

  // Nonsense query returns empty array
  const none = searchElements(ELEMENTS, 'xyzqwerty12345');
  assert.deepEqual(none, []);
});
