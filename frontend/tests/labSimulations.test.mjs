import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BONDING_PAIR_IDS,
  FIRST_20_ELEMENTS,
  INDICATOR_OPTIONS,
  LAB_SIMULATIONS,
  LAB_SIMULATION_IDS,
  PH_SOLUTION_PRESETS,
  computeAtomicStructure,
  computeChemicalBonding,
  computeIndicatorColor,
  computeNeutralization,
  computePhScale,
  computeReactionRate,
  generateTitrationCurve,
} from '../src/data/labSimulations.ts';

test('LAB_SIMULATIONS metadata matches all 6 simulation IDs with complete Vietnamese pedagogy', () => {
  assert.deepEqual([...LAB_SIMULATION_IDS], [
    'ph_scale',
    'indicator_colors',
    'neutralization',
    'atomic_structure',
    'chemical_bonding',
    'reaction_rate',
  ]);
  assert.equal(LAB_SIMULATIONS.length, 6);

  LAB_SIMULATIONS.forEach((sim, idx) => {
    assert.equal(sim.id, LAB_SIMULATION_IDS[idx]);
    assert.equal(sim.number, String(idx + 1).padStart(2, '0'));
    assert.ok(sim.title.trim().length > 0);
    assert.ok([10, 11, 12].includes(sim.grade_id));
    assert.ok(sim.short_desc.trim().length > 0);
    assert.ok(sim.approximation_note.trim().length > 0);
    assert.ok(sim.prediction_prompt.trim().length > 0);
    assert.equal(sim.check_questions.length, 2, `${sim.id} must have 2 check questions`);

    for (const q of sim.check_questions) {
      assert.ok(q.prompt.trim().length > 0);
      assert.equal(q.options.length, 4);
      assert.ok(q.options.some((opt) => opt.id === q.correctOptionId));
      assert.ok(q.explanation.trim().length > 0);
    }
  });
});

test('computePhScale clamps 0..14, preserves pH+pOH=14 and Kw=1e-14, and labels environments accurately', () => {
  const lowClamped = computePhScale(-5);
  assert.equal(lowClamped.ph, 0);
  assert.equal(lowClamped.poh, 14);
  assert.equal(lowClamped.environment, 'Acid mạnh');
  assert.ok(Math.abs(lowClamped.hPlus - 1) < 1e-12);

  const highClamped = computePhScale(20);
  assert.equal(highClamped.ph, 14);
  assert.equal(highClamped.poh, 0);
  assert.equal(highClamped.environment, 'Base mạnh');
  assert.ok(Math.abs(highClamped.ohMinus - 1) < 1e-12);

  for (const ph of [0, 1, 2.9, 5.5, 7, 8.3, 11, 13, 14]) {
    const res = computePhScale(ph);
    assert.ok(Math.abs(res.ph + res.poh - 14) < 1e-9, `pH+pOH != 14 for pH=${ph}`);
    assert.ok(
      Math.abs(Math.log10(res.hPlus * res.ohMinus) - -14) < 1e-9,
      `[H+][OH-] != 1e-14 for pH=${ph}`,
    );
    assert.match(res.indicatorHex, /^#[0-9A-Fa-f]{6}$/);
    assert.ok(res.indicatorColorNameVi.length > 0);
  }

  assert.equal(computePhScale(1.0).environment, 'Acid mạnh');
  assert.equal(computePhScale(4.5).environment, 'Acid yếu');
  assert.equal(computePhScale(7.0).environment, 'Trung tính');
  assert.equal(computePhScale(8.3).environment, 'Base yếu');
  assert.equal(computePhScale(13.0).environment, 'Base mạnh');
  assert.equal(PH_SOLUTION_PRESETS.length, 5);
});

test('computeIndicatorColor obeys exact THPT transition ranges for all 4 indicators', () => {
  assert.equal(INDICATOR_OPTIONS.length, 4);

  // Litmus: <5 red, 5..8 violet, >8 blue
  assert.equal(computeIndicatorColor(4.9, 'litmus').colorNameVi, 'Đỏ');
  assert.equal(computeIndicatorColor(5.0, 'litmus').colorNameVi, 'Tím');
  assert.equal(computeIndicatorColor(7.0, 'litmus').colorNameVi, 'Tím');
  assert.equal(computeIndicatorColor(8.0, 'litmus').colorNameVi, 'Tím');
  assert.equal(computeIndicatorColor(8.1, 'litmus').colorNameVi, 'Xanh dương');

  // Phenolphthalein: <8.2 colorless, 8.2..10 pale pink, >10 magenta/pink
  const phPhthAcid = computeIndicatorColor(8.1, 'phenolphthalein');
  assert.equal(phPhthAcid.colorNameVi, 'Không màu');
  assert.equal(phPhthAcid.isColorless, true);
  assert.equal(computeIndicatorColor(8.2, 'phenolphthalein').colorNameVi, 'Hồng nhạt');
  assert.equal(computeIndicatorColor(10.0, 'phenolphthalein').colorNameVi, 'Hồng nhạt');
  assert.equal(computeIndicatorColor(10.1, 'phenolphthalein').colorNameVi, 'Hồng cánh sen đậm');

  // Methyl orange: <3.1 red, 3.1..4.4 orange, >4.4 yellow
  assert.equal(computeIndicatorColor(3.0, 'methyl_orange').colorNameVi, 'Đỏ');
  assert.equal(computeIndicatorColor(3.1, 'methyl_orange').colorNameVi, 'Da cam');
  assert.equal(computeIndicatorColor(4.4, 'methyl_orange').colorNameVi, 'Da cam');
  assert.equal(computeIndicatorColor(4.5, 'methyl_orange').colorNameVi, 'Vàng');

  // Universal indicator full 0..14 spectrum
  assert.equal(computeIndicatorColor(1.0, 'universal').colorNameVi, 'Đỏ đậm');
  assert.equal(computeIndicatorColor(7.0, 'universal').colorNameVi, 'Xanh lục');
  assert.equal(computeIndicatorColor(13.0, 'universal').colorNameVi, 'Tím đậm');
});

test('computeNeutralization handles equivalence (pH=7, zero NaN), excess acid/base, and dilute edge', () => {
  // Exact equivalence: 25 mL HCl 0.1 M + 25 mL NaOH 0.1 M
  const eq = computeNeutralization({
    acidConcM: 0.1,
    acidVolMl: 25,
    baseConcM: 0.1,
    baseVolMl: 25,
  });
  assert.equal(eq.excessSpecies, 'equivalence');
  assert.equal(eq.vEqMl, 25);
  assert.equal(eq.nAcidMmol, 2.5);
  assert.equal(eq.nBaseMmol, 2.5);
  assert.equal(eq.ph, 7.0);
  assert.ok(Number.isFinite(eq.ph));
  assert.equal(eq.phenolphthalein.colorNameVi, 'Không màu');

  // Excess acid: 25 mL HCl 0.1 M + 0 mL NaOH -> [H+] = 0.1 -> pH = 1.0
  const acidOnly = computeNeutralization({
    acidConcM: 0.1,
    acidVolMl: 25,
    baseConcM: 0.1,
    baseVolMl: 0,
  });
  assert.equal(acidOnly.excessSpecies, 'acid');
  assert.ok(Math.abs(acidOnly.ph - 1.0) < 1e-3, `Expected pH ~1.0, got ${acidOnly.ph}`);

  // Excess base: 25 mL HCl 0.1 M + 50 mL NaOH 0.1 M -> excess OH- = 2.5 mmol / 75 mL = 1/30 M
  const excessBase = computeNeutralization({
    acidConcM: 0.1,
    acidVolMl: 25,
    baseConcM: 0.1,
    baseVolMl: 50,
  });
  assert.equal(excessBase.excessSpecies, 'base');
  const expectedBasePh = 14 + Math.log10(2.5 / 75);
  assert.ok(
    Math.abs(excessBase.ph - expectedBasePh) < 1e-3,
    `Expected pH ~${expectedBasePh}, got ${excessBase.ph}`,
  );
  assert.equal(excessBase.phenolphthalein.colorNameVi, 'Hồng cánh sen đậm');

  // Ultra-dilute near-equivalence must stay finite and smoothly approach 7 without NaN
  const ultraNear = computeNeutralization({
    acidConcM: 0.001,
    acidVolMl: 25,
    baseConcM: 0.001,
    baseVolMl: 24.999999,
  });
  assert.ok(Number.isFinite(ultraNear.ph));
  assert.ok(ultraNear.ph > 6.5 && ultraNear.ph <= 7.0);
});

test('generateTitrationCurve returns >= 41 strictly monotonic points passing through equivalence pH=7', () => {
  const curve = generateTitrationCurve(0.1, 25, 0.1, 50);
  assert.ok(curve.length >= 41, `Expected >= 41 points, got ${curve.length}`);
  assert.equal(curve[0].vBaseMl, 0);
  assert.equal(curve[curve.length - 1].vBaseMl, 50);

  for (let i = 1; i < curve.length; i += 1) {
    assert.ok(
      curve[i].vBaseMl > curve[i - 1].vBaseMl,
      `Volumes not strictly increasing at index ${i}`,
    );
    assert.ok(
      curve[i].ph >= curve[i - 1].ph,
      `pH decreased at index ${i}: ${curve[i - 1].ph} -> ${curve[i].ph}`,
    );
    assert.ok(Number.isFinite(curve[i].ph));
  }

  const eqPoint = curve.find((pt) => Math.abs(pt.vBaseMl - 25) < 1e-3);
  assert.ok(eqPoint, 'Expected equivalence point V=25 mL on titration curve');
  assert.equal(eqPoint.ph, 7.0);
});

test('computeAtomicStructure accurately resolves Z=1..20 symbols, mass numbers, ion formulas, and K/L/M/N shells', () => {
  assert.equal(FIRST_20_ELEMENTS.length, 20);

  // Neutral Hydrogen
  const h = computeAtomicStructure({ protons: 1, neutrons: 0, electrons: 1 });
  assert.equal(h.symbol, 'H');
  assert.equal(h.massNumber, 1);
  assert.equal(h.charge, 0);
  assert.equal(h.ionFormula, 'H');
  assert.deepEqual(h.shells, [1]);
  assert.equal(h.classification, 'Nguyên tử trung hòa');

  // Neutral Carbon-12
  const c = computeAtomicStructure({ protons: 6, neutrons: 6, electrons: 6 });
  assert.equal(c.symbol, 'C');
  assert.equal(c.massNumber, 12);
  assert.equal(c.ionFormula, 'C');
  assert.deepEqual(c.shells, [2, 4]);
  assert.equal(c.isotopeNotation, '^{12}_{6}C');

  // Na+ cation
  const naPlus = computeAtomicStructure({ protons: 11, neutrons: 12, electrons: 10 });
  assert.equal(naPlus.symbol, 'Na');
  assert.equal(naPlus.massNumber, 23);
  assert.equal(naPlus.charge, 1);
  assert.equal(naPlus.ionFormula, 'Na+');
  assert.deepEqual(naPlus.shells, [2, 8]);
  assert.equal(naPlus.classification, 'Cation (+)');

  // Mg2+ cation
  const mg2Plus = computeAtomicStructure({ protons: 12, neutrons: 12, electrons: 10 });
  assert.equal(mg2Plus.ionFormula, 'Mg2+');
  assert.equal(mg2Plus.classification, 'Cation (+)');

  // O2- anion
  const o2Minus = computeAtomicStructure({ protons: 8, neutrons: 8, electrons: 10 });
  assert.equal(o2Minus.ionFormula, 'O2-');
  assert.equal(o2Minus.charge, -2);
  assert.equal(o2Minus.classification, 'Anion (-)');

  // Cl- anion
  const clMinus = computeAtomicStructure({ protons: 17, neutrons: 18, electrons: 18 });
  assert.equal(clMinus.ionFormula, 'Cl-');
  assert.deepEqual(clMinus.shells, [2, 8, 8]);

  // Neutral Calcium (Z=20)
  const ca = computeAtomicStructure({ protons: 20, neutrons: 20, electrons: 20 });
  assert.equal(ca.symbol, 'Ca');
  assert.equal(ca.massNumber, 40);
  assert.deepEqual(ca.shells, [2, 8, 8, 2]);
});

test('computeChemicalBonding classifies all 7 curated compounds accurately by Pauling deltaEn', () => {
  assert.deepEqual([...BONDING_PAIR_IDS], ['nacl', 'mgo', 'hcl', 'h2o', 'co2', 'nh3', 'ch4']);

  const nacl = computeChemicalBonding('nacl');
  assert.equal(nacl.deltaEn, 2.23);
  assert.equal(nacl.bondType, 'Liên kết ion');

  const mgo = computeChemicalBonding('mgo');
  assert.equal(mgo.deltaEn, 2.13);
  assert.equal(mgo.bondType, 'Liên kết ion');

  const hcl = computeChemicalBonding('hcl');
  assert.equal(hcl.deltaEn, 0.96);
  assert.equal(hcl.bondType, 'Cộng hóa trị phân cực');

  const h2o = computeChemicalBonding('h2o');
  assert.equal(h2o.deltaEn, 1.24);
  assert.equal(h2o.bondType, 'Cộng hóa trị phân cực');
  assert.equal(h2o.isMolecularPolar, true);

  const co2 = computeChemicalBonding('co2');
  assert.equal(co2.deltaEn, 0.89);
  assert.equal(co2.bondType, 'Cộng hóa trị phân cực');
  assert.equal(co2.isMolecularPolar, false);

  const nh3 = computeChemicalBonding('nh3');
  assert.equal(nh3.deltaEn, 0.84);
  assert.equal(nh3.bondType, 'Cộng hóa trị phân cực');

  const ch4 = computeChemicalBonding('ch4');
  assert.equal(ch4.deltaEn, 0.35);
  assert.equal(ch4.bondType, 'Cộng hóa trị không cực');
  assert.equal(ch4.isMolecularPolar, false);
});

test('computeReactionRate increases monotonically with concentration, temperature (Q10=2), surface area, and catalyst', () => {
  const base = computeReactionRate({
    concM: 1.0,
    tempC: 20,
    surfaceArea: 'chunk',
    hasCatalyst: false,
  });
  assert.equal(base.vRel, 1);
  assert.equal(base.concFactor, 1);
  assert.equal(base.tempFactor, 1);
  assert.equal(base.surfaceFactor, 1);
  assert.equal(base.catalystFactor, 1);
  assert.equal(base.curvePoints[0].timeSec, 0);
  assert.equal(base.curvePoints[0].volumeMl, 0);
  assert.ok(base.curvePoints.length >= 41);

  // Higher concentration
  const highConc = computeReactionRate({
    concM: 2.0,
    tempC: 20,
    surfaceArea: 'chunk',
    hasCatalyst: false,
  });
  assert.equal(highConc.vRel, 2);
  assert.ok(highConc.tHalfSec < base.tHalfSec);

  // Higher temperature: +20°C -> Q10^2 = 4x
  const hot = computeReactionRate({
    concM: 1.0,
    tempC: 40,
    surfaceArea: 'chunk',
    hasCatalyst: false,
  });
  assert.equal(hot.tempFactor, 4);
  assert.equal(hot.vRel, 4);

  // Surface area: chunk < granule < powder
  const granule = computeReactionRate({
    concM: 1.0,
    tempC: 20,
    surfaceArea: 'granule',
    hasCatalyst: false,
  });
  const powder = computeReactionRate({
    concM: 1.0,
    tempC: 20,
    surfaceArea: 'powder',
    hasCatalyst: false,
  });
  assert.ok(base.vRel < granule.vRel && granule.vRel < powder.vRel);

  // Catalyst: 2.5x faster
  const catalyzed = computeReactionRate({
    concM: 1.0,
    tempC: 20,
    surfaceArea: 'chunk',
    hasCatalyst: true,
  });
  assert.equal(catalyzed.catalystFactor, 2.5);
  assert.equal(catalyzed.vRel, 2.5);

  // Gas volume curve is non-decreasing and bounded by vMaxMl
  for (let i = 1; i < powder.curvePoints.length; i += 1) {
    assert.ok(powder.curvePoints[i].volumeMl >= powder.curvePoints[i - 1].volumeMl);
    assert.ok(powder.curvePoints[i].volumeMl <= powder.vMaxMl);
  }
});
