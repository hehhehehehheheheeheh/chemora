export type MoleculeId = 'ethanol' | 'water' | 'methane' | 'co2' | 'nh3' | 'ethene';

export type ElementKind = 'C' | 'O' | 'H' | 'N';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AtomSpec {
  id: string;
  element: ElementKind;
  position: Vec3;
  radius: number;
}

export interface BondSpec {
  id: string;
  from: string;
  to: string;
  order?: 1 | 2;
}

export interface MoleculeSpec {
  id: MoleculeId;
  nameVi: string;
  shortLabel: string;
  formulaTex: string;
  formulaPlain: string;
  molarMass: string;
  bondAngleLabel: string;
  geometryVi: string;
  descriptionVi: string;
  defaultRotation: { x: number; y: number };
  atoms: AtomSpec[];
  bonds: BondSpec[];
}

export interface ProjectionOptions {
  fov: number;
  cameraZ: number;
  scale: number;
  cx: number;
  cy: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  depthScale: number;
}

export const MOLECULE_ORDER: readonly MoleculeId[] = [
  'ethanol',
  'water',
  'methane',
  'co2',
  'nh3',
  'ethene',
] as const;

const ATOM_RADIUS: Record<ElementKind, number> = {
  C: 24,
  O: 22,
  N: 23,
  H: 15,
};

function roundCoord(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function centerAndOrientAtoms(
  rawAtoms: Array<{ id: string; element: ElementKind; position: Vec3 }>,
  zAngleRad = 0,
  flipYZ = false,
): AtomSpec[] {
  const cosZ = Math.cos(zAngleRad);
  const sinZ = Math.sin(zAngleRad);

  const oriented = rawAtoms.map((atom) => {
    const rx = atom.position.x * cosZ - atom.position.y * sinZ;
    const ry = atom.position.x * sinZ + atom.position.y * cosZ;
    const rz = atom.position.z;
    return {
      ...atom,
      position: flipYZ ? { x: rx, y: -ry, z: -rz } : { x: rx, y: ry, z: rz },
    };
  });

  const count = oriented.length;
  const centroid = oriented.reduce(
    (acc, atom) => ({
      x: acc.x + atom.position.x / count,
      y: acc.y + atom.position.y / count,
      z: acc.z + atom.position.z / count,
    }),
    { x: 0, y: 0, z: 0 },
  );

  return oriented.map((atom) => ({
    id: atom.id,
    element: atom.element,
    radius: ATOM_RADIUS[atom.element],
    position: {
      x: roundCoord(atom.position.x - centroid.x),
      y: roundCoord(atom.position.y - centroid.y),
      z: roundCoord(atom.position.z - centroid.z),
    },
  }));
}

function buildEthanolAtoms(): AtomSpec[] {
  const dCC = 1.54;
  const dCO = 1.43;
  const dCH = 1.09;
  const dOH = 0.96;

  const s2 = Math.SQRT2;
  const s6 = Math.sqrt(6);

  // Tetrahedral geometry around C2=(0,0,0) with C1 along -x and O1 in xy-plane
  const c1: Vec3 = { x: -dCC, y: 0, z: 0 };
  const c2: Vec3 = { x: 0, y: 0, z: 0 };
  const o1: Vec3 = {
    x: (dCO * 1) / 3,
    y: (-dCO * 2 * s2) / 3,
    z: 0,
  };

  // Methylene hydrogens on C2 (exact 109.47° tetrahedral directions)
  const h4: Vec3 = {
    x: (dCH * 1) / 3,
    y: (dCH * s2) / 3,
    z: (dCH * s6) / 3,
  };
  const h5: Vec3 = {
    x: (dCH * 1) / 3,
    y: (dCH * s2) / 3,
    z: (-dCH * s6) / 3,
  };

  // Methyl hydrogens on C1 in staggered (anti) conformation
  const h1: Vec3 = {
    x: c1.x - (dCH * 1) / 3,
    y: (dCH * 2 * s2) / 3,
    z: 0,
  };
  const h2: Vec3 = {
    x: c1.x - (dCH * 1) / 3,
    y: (-dCH * s2) / 3,
    z: (dCH * s6) / 3,
  };
  const h3: Vec3 = {
    x: c1.x - (dCH * 1) / 3,
    y: (-dCH * s2) / 3,
    z: (-dCH * s6) / 3,
  };

  // Hydroxyl hydrogen H6 with exact 104.5° C2-O1-H6 bent angle in trans plane
  const cohRad = (104.5 * Math.PI) / 180;
  // Unit vector from O1 toward C2
  const e1x = -1 / 3;
  const e1y = (2 * s2) / 3;
  // Unit perpendicular in xy-plane pointing toward +x (trans to C1)
  const e2x = (2 * s2) / 3;
  const e2y = 1 / 3;
  const uOHx = Math.cos(cohRad) * e1x + Math.sin(cohRad) * e2x;
  const uOHy = Math.cos(cohRad) * e1y + Math.sin(cohRad) * e2y;
  const h6: Vec3 = {
    x: o1.x + dOH * uOHx,
    y: o1.y + dOH * uOHy,
    z: 0,
  };

  // Orient backbone into balanced horizontal zig-zag and center at origin
  const zigZagTilt = Math.asin(1 / Math.sqrt(3)); // ~35.264°
  return centerAndOrientAtoms(
    [
      { id: 'c1', element: 'C', position: c1 },
      { id: 'c2', element: 'C', position: c2 },
      { id: 'o1', element: 'O', position: o1 },
      { id: 'h1', element: 'H', position: h1 },
      { id: 'h2', element: 'H', position: h2 },
      { id: 'h3', element: 'H', position: h3 },
      { id: 'h4', element: 'H', position: h4 },
      { id: 'h5', element: 'H', position: h5 },
      { id: 'h6', element: 'H', position: h6 },
    ],
    zigZagTilt,
    true,
  );
}

function buildWaterAtoms(): AtomSpec[] {
  const dOH = 0.96;
  const halfAngleRad = ((104.5 / 2) * Math.PI) / 180;
  const dx = dOH * Math.sin(halfAngleRad);
  const dy = dOH * Math.cos(halfAngleRad);

  return centerAndOrientAtoms([
    { id: 'o1', element: 'O', position: { x: 0, y: 0, z: 0 } },
    { id: 'h1', element: 'H', position: { x: -dx, y: dy, z: 0 } },
    { id: 'h2', element: 'H', position: { x: dx, y: dy, z: 0 } },
  ]);
}

function buildMethaneAtoms(): AtomSpec[] {
  const dCH = 1.09;
  const k = dCH / Math.sqrt(3);

  return centerAndOrientAtoms([
    { id: 'c1', element: 'C', position: { x: 0, y: 0, z: 0 } },
    { id: 'h1', element: 'H', position: { x: k, y: -k, z: k } },
    { id: 'h2', element: 'H', position: { x: k, y: k, z: -k } },
    { id: 'h3', element: 'H', position: { x: -k, y: -k, z: -k } },
    { id: 'h4', element: 'H', position: { x: -k, y: k, z: k } },
  ]);
}

function buildCo2Atoms(): AtomSpec[] {
  const dCO = 1.16;

  return centerAndOrientAtoms([
    { id: 'c1', element: 'C', position: { x: 0, y: 0, z: 0 } },
    { id: 'o1', element: 'O', position: { x: -dCO, y: 0, z: 0 } },
    { id: 'o2', element: 'O', position: { x: dCO, y: 0, z: 0 } },
  ]);
}

function buildNh3Atoms(): AtomSpec[] {
  const dNH = 1.01;
  const hnhRad = (107 * Math.PI) / 180;
  // Symmetric trigonal pyramid around +y axis: cos(H-N-H) = (3*cos^2(theta) - 1) / 2
  const cosTheta = Math.sqrt((2 * Math.cos(hnhRad) + 1) / 3);
  const sinTheta = Math.sqrt(1 - cosTheta * cosTheta);
  const r = dNH * sinTheta;
  const y = dNH * cosTheta;

  return centerAndOrientAtoms([
    { id: 'n1', element: 'N', position: { x: 0, y: 0, z: 0 } },
    { id: 'h1', element: 'H', position: { x: r, y, z: 0 } },
    {
      id: 'h2',
      element: 'H',
      position: {
        x: r * Math.cos((2 * Math.PI) / 3),
        y,
        z: r * Math.sin((2 * Math.PI) / 3),
      },
    },
    {
      id: 'h3',
      element: 'H',
      position: {
        x: r * Math.cos((4 * Math.PI) / 3),
        y,
        z: r * Math.sin((4 * Math.PI) / 3),
      },
    },
  ]);
}

function buildEtheneAtoms(): AtomSpec[] {
  const dCC = 1.34;
  const dCH = 1.09;
  const halfCC = dCC / 2;
  const cos60 = Math.cos(Math.PI / 3);
  const sin60 = Math.sin(Math.PI / 3);

  return centerAndOrientAtoms([
    { id: 'c1', element: 'C', position: { x: -halfCC, y: 0, z: 0 } },
    { id: 'c2', element: 'C', position: { x: halfCC, y: 0, z: 0 } },
    { id: 'h1', element: 'H', position: { x: -halfCC - dCH * cos60, y: -dCH * sin60, z: 0 } },
    { id: 'h2', element: 'H', position: { x: -halfCC - dCH * cos60, y: dCH * sin60, z: 0 } },
    { id: 'h3', element: 'H', position: { x: halfCC + dCH * cos60, y: -dCH * sin60, z: 0 } },
    { id: 'h4', element: 'H', position: { x: halfCC + dCH * cos60, y: dCH * sin60, z: 0 } },
  ]);
}

export const MOLECULES: Record<MoleculeId, MoleculeSpec> = {
  ethanol: {
    id: 'ethanol',
    nameVi: 'Ethanol',
    shortLabel: 'Ethanol',
    formulaTex: '\\ce{C2H5OH}',
    formulaPlain: 'C2H5OH',
    molarMass: '46,07 g/mol',
    bondAngleLabel: 'Góc C–O–H 104,5°',
    geometryVi: 'Tứ diện quanh C, gấp khúc quanh O',
    descriptionVi:
      'Ancol đơn chức tiêu biểu với nhóm hydroxyl phân cực tạo liên kết hiđro bền vững.',
    defaultRotation: { x: -0.22, y: 0.38 },
    atoms: buildEthanolAtoms(),
    bonds: [
      { id: 'b-c1-c2', from: 'c1', to: 'c2', order: 1 },
      { id: 'b-c2-o1', from: 'c2', to: 'o1', order: 1 },
      { id: 'b-o1-h6', from: 'o1', to: 'h6', order: 1 },
      { id: 'b-c1-h1', from: 'c1', to: 'h1', order: 1 },
      { id: 'b-c1-h2', from: 'c1', to: 'h2', order: 1 },
      { id: 'b-c1-h3', from: 'c1', to: 'h3', order: 1 },
      { id: 'b-c2-h4', from: 'c2', to: 'h4', order: 1 },
      { id: 'b-c2-h5', from: 'c2', to: 'h5', order: 1 },
    ],
  },
  water: {
    id: 'water',
    nameVi: 'Nước',
    shortLabel: 'Nước',
    formulaTex: '\\ce{H2O}',
    formulaPlain: 'H2O',
    molarMass: '18,02 g/mol',
    bondAngleLabel: 'Góc H–O–H 104,5°',
    geometryVi: 'Cấu trúc gấp khúc (chữ V)',
    descriptionVi:
      'Hai cặp electron không liên kết trên nguyên tử O đẩy hai liên kết O–H tạo góc 104,5°.',
    defaultRotation: { x: -0.16, y: 0.32 },
    atoms: buildWaterAtoms(),
    bonds: [
      { id: 'b-o1-h1', from: 'o1', to: 'h1', order: 1 },
      { id: 'b-o1-h2', from: 'o1', to: 'h2', order: 1 },
    ],
  },
  methane: {
    id: 'methane',
    nameVi: 'Methane',
    shortLabel: 'Methane',
    formulaTex: '\\ce{CH4}',
    formulaPlain: 'CH4',
    molarMass: '16,04 g/mol',
    bondAngleLabel: 'Góc H–C–H 109,5°',
    geometryVi: 'Tứ diện đều (sp³)',
    descriptionVi:
      'Nguyên tử C lai hóa sp³ nằm ở tâm tứ diện đều với bốn liên kết C–H đối xứng hoàn toàn.',
    defaultRotation: { x: -0.24, y: 0.46 },
    atoms: buildMethaneAtoms(),
    bonds: [
      { id: 'b-c1-h1', from: 'c1', to: 'h1', order: 1 },
      { id: 'b-c1-h2', from: 'c1', to: 'h2', order: 1 },
      { id: 'b-c1-h3', from: 'c1', to: 'h3', order: 1 },
      { id: 'b-c1-h4', from: 'c1', to: 'h4', order: 1 },
    ],
  },
  co2: {
    id: 'co2',
    nameVi: 'Carbon dioxide',
    shortLabel: 'Carbon dioxide',
    formulaTex: '\\ce{CO2}',
    formulaPlain: 'CO2',
    molarMass: '44,01 g/mol',
    bondAngleLabel: 'Góc O=C=O 180°',
    geometryVi: 'Đường thẳng (sp)',
    descriptionVi:
      'Nguyên tử C lai hóa sp liên kết đôi với hai nguyên tử O đối xứng thẳng hàng, phân tử không phân cực.',
    defaultRotation: { x: -0.18, y: 0.42 },
    atoms: buildCo2Atoms(),
    bonds: [
      { id: 'b-c1-o1', from: 'c1', to: 'o1', order: 2 },
      { id: 'b-c1-o2', from: 'c1', to: 'o2', order: 2 },
    ],
  },
  nh3: {
    id: 'nh3',
    nameVi: 'Ammonia',
    shortLabel: 'Ammonia',
    formulaTex: '\\ce{NH3}',
    formulaPlain: 'NH3',
    molarMass: '17,03 g/mol',
    bondAngleLabel: 'Góc H–N–H 107°',
    geometryVi: 'Chóp tam giác (sp³)',
    descriptionVi:
      'Một cặp electron chưa liên kết trên nguyên tử N đẩy ba liên kết N–H tạo hình chóp tam giác góc 107°.',
    defaultRotation: { x: -0.24, y: 0.42 },
    atoms: buildNh3Atoms(),
    bonds: [
      { id: 'b-n1-h1', from: 'n1', to: 'h1', order: 1 },
      { id: 'b-n1-h2', from: 'n1', to: 'h2', order: 1 },
      { id: 'b-n1-h3', from: 'n1', to: 'h3', order: 1 },
    ],
  },
  ethene: {
    id: 'ethene',
    nameVi: 'Ethylene',
    shortLabel: 'Ethene',
    formulaTex: '\\ce{C2H4}',
    formulaPlain: 'C2H4',
    molarMass: '28,05 g/mol',
    bondAngleLabel: 'Góc H–C–H 120°',
    geometryVi: 'Phẳng tam giác (sp²)',
    descriptionVi:
      'Hai nguyên tử C lai hóa sp² nối nhau bằng liên kết đôi C=C; cả 6 nguyên tử cùng nằm trên một mặt phẳng.',
    defaultRotation: { x: -0.22, y: 0.44 },
    atoms: buildEtheneAtoms(),
    bonds: [
      { id: 'b-c1-c2', from: 'c1', to: 'c2', order: 2 },
      { id: 'b-c1-h1', from: 'c1', to: 'h1', order: 1 },
      { id: 'b-c1-h2', from: 'c1', to: 'h2', order: 1 },
      { id: 'b-c2-h3', from: 'c2', to: 'h3', order: 1 },
      { id: 'b-c2-h4', from: 'c2', to: 'h4', order: 1 },
    ],
  },
};

export function rotatePoint3D(point: Vec3, rotX: number, rotY: number): Vec3 {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = point.x * cosY + point.z * sinY;
  const z1 = -point.x * sinY + point.z * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = point.y * cosX - z1 * sinX;
  const z2 = point.y * sinX + z1 * cosX;

  return { x: x1, y: y2, z: z2 };
}

export function projectPoint3D(point: Vec3, options: ProjectionOptions): ProjectedPoint {
  const distance = Math.max(0.5, options.cameraZ - point.z);
  const depthScale = options.fov / distance;

  return {
    x: options.cx + point.x * options.scale * depthScale,
    y: options.cy + point.y * options.scale * depthScale,
    z: point.z,
    depthScale,
  };
}
