import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MOLECULES,
  MOLECULE_ORDER,
  rotatePoint3D,
  projectPoint3D,
} from '../src/components/chemistry/molecules.ts';

function vecSub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function vecLen(v) {
  return Math.hypot(v.x, v.y, v.z);
}

function angleDeg(a, vertex, b) {
  const va = vecSub(a, vertex);
  const vb = vecSub(b, vertex);
  const dot = va.x * vb.x + va.y * vb.y + va.z * vb.z;
  const cos = Math.max(-1, Math.min(1, dot / (vecLen(va) * vecLen(vb))));
  return (Math.acos(cos) * 180) / Math.PI;
}

test('MOLECULE_ORDER lists ethanol, water, methane, co2, nh3, ethene in order', () => {
  assert.deepEqual([...MOLECULE_ORDER], [
    'ethanol',
    'water',
    'methane',
    'co2',
    'nh3',
    'ethene',
  ]);
  for (const id of MOLECULE_ORDER) {
    assert.ok(MOLECULES[id], `Missing molecule spec for ${id}`);
    assert.equal(MOLECULES[id].id, id);
  }
});

test('all molecules have expected atom counts, element compositions, and bond counts', () => {
  const expected = {
    ethanol: { atoms: 9, bonds: 8, counts: { C: 2, O: 1, H: 6 }, formulaTex: '\\ce{C2H5OH}' },
    water: { atoms: 3, bonds: 2, counts: { O: 1, H: 2 }, formulaTex: '\\ce{H2O}' },
    methane: { atoms: 5, bonds: 4, counts: { C: 1, H: 4 }, formulaTex: '\\ce{CH4}' },
    co2: { atoms: 3, bonds: 2, counts: { C: 1, O: 2 }, formulaTex: '\\ce{CO2}' },
    nh3: { atoms: 4, bonds: 3, counts: { N: 1, H: 3 }, formulaTex: '\\ce{NH3}' },
    ethene: { atoms: 6, bonds: 5, counts: { C: 2, H: 4 }, formulaTex: '\\ce{C2H4}' },
  };

  for (const [id, spec] of Object.entries(expected)) {
    const mol = MOLECULES[id];
    assert.equal(mol.atoms.length, spec.atoms, `${id} atom count`);
    assert.equal(mol.bonds.length, spec.bonds, `${id} bond count`);
    assert.equal(mol.formulaTex, spec.formulaTex, `${id} formulaTex`);

    const elementCounts = {};
    for (const atom of mol.atoms) {
      elementCounts[atom.element] = (elementCounts[atom.element] ?? 0) + 1;
      assert.ok(atom.radius > 0, `${id}.${atom.id} radius must be positive`);
    }
    assert.deepEqual(elementCounts, spec.counts, `${id} element counts`);
  }
});

test('all molecules have unique IDs, valid bond endpoints, non-zero bond lengths, and balanced centroids', () => {
  for (const id of MOLECULE_ORDER) {
    const mol = MOLECULES[id];
    const atomMap = new Map();

    for (const atom of mol.atoms) {
      assert.ok(!atomMap.has(atom.id), `Duplicate atom id ${atom.id} in ${id}`);
      atomMap.set(atom.id, atom);
    }

    const bondIds = new Set();
    for (const bond of mol.bonds) {
      assert.ok(!bondIds.has(bond.id), `Duplicate bond id ${bond.id} in ${id}`);
      bondIds.add(bond.id);
      assert.notEqual(bond.from, bond.to, `Self-bond in ${id}`);
      const fromAtom = atomMap.get(bond.from);
      const toAtom = atomMap.get(bond.to);
      assert.ok(fromAtom, `Missing bond.from ${bond.from} in ${id}`);
      assert.ok(toAtom, `Missing bond.to ${bond.to} in ${id}`);
      const dist = vecLen(vecSub(fromAtom.position, toAtom.position));
      assert.ok(dist > 0.5, `Zero or tiny bond length (${dist}) for ${bond.id} in ${id}`);
    }

    const centroid = mol.atoms.reduce(
      (acc, atom) => ({
        x: acc.x + atom.position.x / mol.atoms.length,
        y: acc.y + atom.position.y / mol.atoms.length,
        z: acc.z + atom.position.z / mol.atoms.length,
      }),
      { x: 0, y: 0, z: 0 },
    );
    assert.ok(
      vecLen(centroid) < 0.05,
      `${id} centroid should be near origin, got (${centroid.x}, ${centroid.y}, ${centroid.z})`,
    );
  }
});

test('water has realistic H-O-H bent angle (~104.5° ± 2°)', () => {
  const water = MOLECULES.water;
  const o = water.atoms.find((a) => a.element === 'O');
  const hydrogens = water.atoms.filter((a) => a.element === 'H');
  assert.ok(o);
  assert.equal(hydrogens.length, 2);

  const deg = angleDeg(hydrogens[0].position, o.position, hydrogens[1].position);
  assert.ok(Math.abs(deg - 104.5) <= 2, `Expected water H-O-H ~104.5°, got ${deg.toFixed(2)}°`);
});

test('methane has regular tetrahedral H-C-H angles (~109.5° ± 2°)', () => {
  const methane = MOLECULES.methane;
  const c = methane.atoms.find((a) => a.element === 'C');
  const hydrogens = methane.atoms.filter((a) => a.element === 'H');
  assert.ok(c);
  assert.equal(hydrogens.length, 4);

  for (let i = 0; i < hydrogens.length; i += 1) {
    for (let j = i + 1; j < hydrogens.length; j += 1) {
      const deg = angleDeg(hydrogens[i].position, c.position, hydrogens[j].position);
      assert.ok(
        Math.abs(deg - 109.5) <= 2,
        `Expected methane H-C-H ~109.5°, got ${deg.toFixed(2)}°`,
      );
    }
  }
});

test('ethanol has realistic tetrahedral carbon angles (~109.5° ± 2°) and C-O-H angle (~104.5° ± 2°)', () => {
  const ethanol = MOLECULES.ethanol;
  const atomById = new Map(ethanol.atoms.map((a) => [a.id, a]));
  const neighbors = new Map(ethanol.atoms.map((a) => [a.id, []]));
  for (const bond of ethanol.bonds) {
    neighbors.get(bond.from).push(bond.to);
    neighbors.get(bond.to).push(bond.from);
  }

  const oxygen = ethanol.atoms.find((a) => a.element === 'O');
  assert.ok(oxygen);
  const oNeighbors = neighbors.get(oxygen.id).map((id) => atomById.get(id));
  assert.equal(oNeighbors.length, 2);
  const cohAngle = angleDeg(oNeighbors[0].position, oxygen.position, oNeighbors[1].position);
  assert.ok(
    Math.abs(cohAngle - 104.5) <= 2,
    `Expected ethanol C-O-H ~104.5°, got ${cohAngle.toFixed(2)}°`,
  );

  const carbons = ethanol.atoms.filter((a) => a.element === 'C');
  assert.equal(carbons.length, 2);
  for (const carbon of carbons) {
    const cNeighbors = neighbors.get(carbon.id).map((id) => atomById.get(id));
    assert.equal(cNeighbors.length, 4, `Carbon ${carbon.id} should have valence 4`);
    for (let i = 0; i < cNeighbors.length; i += 1) {
      for (let j = i + 1; j < cNeighbors.length; j += 1) {
        const deg = angleDeg(cNeighbors[i].position, carbon.position, cNeighbors[j].position);
        assert.ok(
          Math.abs(deg - 109.5) <= 2,
          `Expected tetrahedral angle around ${carbon.id} ~109.5°, got ${deg.toFixed(2)}°`,
        );
      }
    }
  }
});

test('co2 has linear O=C=O geometry (~180°), C at origin, and double bonds', () => {
  const co2 = MOLECULES.co2;
  const c = co2.atoms.find((a) => a.element === 'C');
  const oxygens = co2.atoms.filter((a) => a.element === 'O');
  assert.ok(c);
  assert.equal(oxygens.length, 2);
  assert.ok(vecLen(c.position) < 1e-4, `Expected CO2 carbon at origin, got (${c.position.x}, ${c.position.y}, ${c.position.z})`);

  const deg = angleDeg(oxygens[0].position, c.position, oxygens[1].position);
  assert.ok(Math.abs(deg - 180) <= 0.5, `Expected CO2 O=C=O ~180°, got ${deg.toFixed(2)}°`);

  assert.equal(co2.bonds.length, 2);
  for (const bond of co2.bonds) {
    assert.equal(bond.order, 2, `Expected CO2 bond ${bond.id} to have order 2`);
  }
});

test('nh3 has trigonal pyramidal H-N-H angles (~107° ± 2°)', () => {
  const nh3 = MOLECULES.nh3;
  const n = nh3.atoms.find((a) => a.element === 'N');
  const hydrogens = nh3.atoms.filter((a) => a.element === 'H');
  assert.ok(n);
  assert.equal(hydrogens.length, 3);

  for (let i = 0; i < hydrogens.length; i += 1) {
    for (let j = i + 1; j < hydrogens.length; j += 1) {
      const deg = angleDeg(hydrogens[i].position, n.position, hydrogens[j].position);
      assert.ok(
        Math.abs(deg - 107) <= 2,
        `Expected NH3 H-N-H ~107°, got ${deg.toFixed(2)}°`,
      );
    }
  }

  // Verify non-planar pyramidal height (N not in the plane of the three H atoms)
  const hPlaneY = (hydrogens[0].position.y + hydrogens[1].position.y + hydrogens[2].position.y) / 3;
  assert.ok(
    Math.abs(n.position.y - hPlaneY) > 0.25,
    `Expected NH3 to be trigonal pyramidal (non-planar), height diff=${Math.abs(n.position.y - hPlaneY)}`,
  );
});

test('ethene is planar with C=C double bond and trigonal ~120° ± 2° angles', () => {
  const ethene = MOLECULES.ethene;
  const atomById = new Map(ethene.atoms.map((a) => [a.id, a]));
  const neighbors = new Map(ethene.atoms.map((a) => [a.id, []]));

  for (const atom of ethene.atoms) {
    assert.ok(Math.abs(atom.position.z) < 1e-4, `Expected ethene ${atom.id} to be planar (z=0), got z=${atom.position.z}`);
  }

  let doubleBondCount = 0;
  let singleBondCount = 0;
  for (const bond of ethene.bonds) {
    neighbors.get(bond.from).push(bond.to);
    neighbors.get(bond.to).push(bond.from);
    if (bond.order === 2) doubleBondCount += 1;
    else singleBondCount += 1;
  }
  assert.equal(doubleBondCount, 1, 'Expected 1 C=C double bond in ethene');
  assert.equal(singleBondCount, 4, 'Expected 4 C-H single bonds in ethene');

  const carbons = ethene.atoms.filter((a) => a.element === 'C');
  assert.equal(carbons.length, 2);
  for (const carbon of carbons) {
    const cNeighbors = neighbors.get(carbon.id).map((id) => atomById.get(id));
    assert.equal(cNeighbors.length, 3, `Carbon ${carbon.id} in ethene should have 3 neighbors`);
    for (let i = 0; i < cNeighbors.length; i += 1) {
      for (let j = i + 1; j < cNeighbors.length; j += 1) {
        const deg = angleDeg(cNeighbors[i].position, carbon.position, cNeighbors[j].position);
        assert.ok(
          Math.abs(deg - 120) <= 2,
          `Expected trigonal planar angle around ${carbon.id} ~120°, got ${deg.toFixed(2)}°`,
        );
      }
    }
  }
});

test('rotatePoint3D preserves vector length and handles zero rotation', () => {
  const samples = [
    { x: 1.5, y: -0.75, z: 0.9 },
    { x: -2.1, y: 1.3, z: -0.4 },
    { x: 0, y: 0, z: 3.2 },
  ];

  for (const pt of samples) {
    const identity = rotatePoint3D(pt, 0, 0);
    assert.ok(Math.abs(identity.x - pt.x) < 1e-10);
    assert.ok(Math.abs(identity.y - pt.y) < 1e-10);
    assert.ok(Math.abs(identity.z - pt.z) < 1e-10);

    const originalLen = vecLen(pt);
    for (const [rx, ry] of [
      [0.45, 0.8],
      [-1.2, 2.35],
      [Math.PI / 2, Math.PI / 3],
      [Math.PI, -Math.PI / 4],
    ]) {
      const rotated = rotatePoint3D(pt, rx, ry);
      const rotatedLen = vecLen(rotated);
      assert.ok(
        Math.abs(rotatedLen - originalLen) < 1e-10,
        `Length changed from ${originalLen} to ${rotatedLen}`,
      );
    }
  }
});

test('projectPoint3D centers origin and scales closer points larger than farther points', () => {
  const opts = { fov: 7.2, cameraZ: 8, scale: 52, cx: 280, cy: 186 };
  const origin = projectPoint3D({ x: 0, y: 0, z: 0 }, opts);
  assert.equal(origin.x, 280);
  assert.equal(origin.y, 186);
  assert.equal(origin.z, 0);
  assert.ok(origin.depthScale > 0);

  const near = projectPoint3D({ x: 1, y: 0, z: 1.5 }, opts);
  const far = projectPoint3D({ x: 1, y: 0, z: -1.5 }, opts);
  assert.ok(near.depthScale > origin.depthScale);
  assert.ok(origin.depthScale > far.depthScale);
  assert.ok(near.x > far.x);
});

test('all molecules remain strictly inside 560x400 viewBox across full 360-degree rotations', () => {
  const scales = { ethanol: 49, water: 104, methane: 80, co2: 84, nh3: 92, ethene: 70 };
  const viewBox = { w: 560, h: 400, cx: 280, cy: 178, fov: 7.4, cameraZ: 8.4 };

  for (const id of MOLECULE_ORDER) {
    const mol = MOLECULES[id];
    for (let ix = -6; ix <= 6; ix += 1) {
      const rotX = (ix / 6) * (Math.PI / 2 - 0.14);
      for (let iy = 0; iy < 24; iy += 1) {
        const rotY = (iy / 24) * Math.PI * 2;
        for (const atom of mol.atoms) {
          const rot = rotatePoint3D(atom.position, rotX, rotY);
          const proj = projectPoint3D(rot, {
            fov: viewBox.fov,
            cameraZ: viewBox.cameraZ,
            scale: scales[id],
            cx: viewBox.cx,
            cy: viewBox.cy,
          });
          const r = atom.radius * proj.depthScale;
          assert.ok(proj.x - r >= 10, `${id}.${atom.id} clipped left: ${proj.x - r}`);
          assert.ok(proj.x + r <= viewBox.w - 10, `${id}.${atom.id} clipped right: ${proj.x + r}`);
          assert.ok(proj.y - r >= 10, `${id}.${atom.id} clipped top: ${proj.y - r}`);
          assert.ok(proj.y + r <= viewBox.h - 20, `${id}.${atom.id} clipped bottom: ${proj.y + r}`);
        }
      }
    }
  }
});
