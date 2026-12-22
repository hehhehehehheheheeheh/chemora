import {
  ELEMENTS,
  ELEMENT_FAMILY_MAP,
  normalizeSearchText,
  type ChemicalElement,
} from '../components/chemistry/elements.ts';

export type SoloGameId =
  | 'balance_equation'
  | 'match_formula'
  | 'mystery_element'
  | 'sprint_60s'
  | 'crossword';

export type SoloGradeId = 10 | 11 | 12;

export interface SoloGameMeta {
  id: SoloGameId;
  title: string;
  shortTitle: string;
  subtitle: string;
  badgeLabel: string;
  estimatedTime: string;
}

export const SOLO_GAMES_META: readonly SoloGameMeta[] = [
  {
    id: 'balance_equation',
    title: 'Cân bằng phương trình',
    shortTitle: 'Cân bằng PT',
    subtitle: 'Điền hệ số nguyên dương tối giản và theo dõi bảng nguyên tử hai vế trực tiếp.',
    badgeLabel: '12 phương trình THPT',
    estimatedTime: '3–5 phút',
  },
  {
    id: 'match_formula',
    title: 'Ghép tên chất – công thức',
    shortTitle: 'Ghép công thức',
    subtitle: 'Nối nhanh tên danh pháp GDPT 2018 với công thức hóa học tương ứng.',
    badgeLabel: '16 chất vô cơ & hữu cơ',
    estimatedTime: '2–3 phút',
  },
  {
    id: 'mystery_element',
    title: 'Truy tìm nguyên tố bí ẩn',
    shortTitle: 'Nguyên tố bí ẩn',
    subtitle: 'Suy luận nguyên tố hóa học từ tối đa 4 gợi ý; mở càng ít gợi ý điểm càng cao.',
    badgeLabel: '27 nguyên tố trọng tâm',
    estimatedTime: '3–4 phút',
  },
  {
    id: 'sprint_60s',
    title: 'Thử thách 60 giây',
    shortTitle: 'Tăng tốc 60s',
    subtitle: 'Trả lời nhanh câu hỏi khái niệm Hóa học 10–12 để xây chuỗi đúng liên tiếp.',
    badgeLabel: '18 câu hỏi nhanh',
    estimatedTime: '60 giây',
  },
  {
    id: 'crossword',
    title: 'Ô chữ hóa học',
    shortTitle: 'Ô chữ',
    subtitle: 'Giải mạng ô chữ thuật ngữ Hóa học không dấu với lưới giao điểm chặt chẽ.',
    badgeLabel: '2 bộ ô chữ',
    estimatedTime: '4–6 phút',
  },
] as const;

// ============================================================================
// 1. CÂN BẰNG PHƯƠNG TRÌNH (BALANCE EQUATION)
// ============================================================================

export interface EquationSpecies {
  formulaLatex: string;
  atoms: Readonly<Record<string, number>>;
}

export interface BalanceEquationItem {
  id: string;
  grade_id: SoloGradeId;
  topic: string;
  reactants: readonly EquationSpecies[];
  products: readonly EquationSpecies[];
  expectedCoeffs: readonly number[];
  hint: string;
}

export interface BalanceElementRow {
  element: string;
  lhs: number;
  rhs: number;
  matched: boolean;
}

export interface BalanceEvaluationResult {
  isBalanced: boolean;
  isAtomBalanced: boolean;
  isMinimalRatio: boolean;
  hasValidCoeffs: boolean;
  gcd: number;
  elementRows: BalanceElementRow[];
  feedback: string;
}

export const BALANCE_EQUATIONS: readonly BalanceEquationItem[] = [
  {
    id: 'bal-01',
    grade_id: 10,
    topic: 'Phản ứng hóa hợp cơ bản',
    reactants: [
      { formulaLatex: String.raw`\ce{H2}`, atoms: { H: 2 } },
      { formulaLatex: String.raw`\ce{O2}`, atoms: { O: 2 } },
    ],
    products: [{ formulaLatex: String.raw`\ce{H2O}`, atoms: { H: 2, O: 1 } }],
    expectedCoeffs: [2, 1, 2],
    hint: 'Cân bằng nguyên tử O trước bằng cách đặt hệ số 2 trước H₂O, sau đó điều chỉnh H₂.',
  },
  {
    id: 'bal-02',
    grade_id: 10,
    topic: 'Phản ứng oxi hóa – khử với halogen',
    reactants: [
      { formulaLatex: String.raw`\ce{Fe}`, atoms: { Fe: 1 } },
      { formulaLatex: String.raw`\ce{Cl2}`, atoms: { Cl: 2 } },
    ],
    products: [{ formulaLatex: String.raw`\ce{FeCl3}`, atoms: { Fe: 1, Cl: 3 } }],
    expectedCoeffs: [2, 3, 2],
    hint: 'Bội chung nhỏ nhất của 2 và 3 ở nguyên tố Cl là 6; đặt hệ số 3 cho Cl₂ và 2 cho FeCl₃.',
  },
  {
    id: 'bal-03',
    grade_id: 10,
    topic: 'Kim loại tác dụng dung dịch acid',
    reactants: [
      { formulaLatex: String.raw`\ce{Al}`, atoms: { Al: 1 } },
      { formulaLatex: String.raw`\ce{HCl}`, atoms: { H: 1, Cl: 1 } },
    ],
    products: [
      { formulaLatex: String.raw`\ce{AlCl3}`, atoms: { Al: 1, Cl: 3 } },
      { formulaLatex: String.raw`\ce{H2}`, atoms: { H: 2 } },
    ],
    expectedCoeffs: [2, 6, 2, 3],
    hint: 'Nhôm nhường 3 electron còn 2H⁺ nhận 2 electron nên tỉ lệ Al : H₂ là 2 : 3.',
  },
  {
    id: 'bal-04',
    grade_id: 10,
    topic: 'Phản ứng phân hủy điều chế oxygen',
    reactants: [{ formulaLatex: String.raw`\ce{KClO3}`, atoms: { K: 1, Cl: 1, O: 3 } }],
    products: [
      { formulaLatex: String.raw`\ce{KCl}`, atoms: { K: 1, Cl: 1 } },
      { formulaLatex: String.raw`\ce{O2}`, atoms: { O: 2 } },
    ],
    expectedCoeffs: [2, 2, 3],
    hint: 'Cân bằng nguyên tử O trước: 2 phân tử KClO₃ cung cấp 6 nguyên tử O, tạo ra 3 phân tử O₂.',
  },
  {
    id: 'bal-05',
    grade_id: 10,
    topic: 'Phản ứng trung hòa base – acid',
    reactants: [
      { formulaLatex: String.raw`\ce{Fe(OH)3}`, atoms: { Fe: 1, O: 3, H: 3 } },
      { formulaLatex: String.raw`\ce{H2SO4}`, atoms: { H: 2, S: 1, O: 4 } },
    ],
    products: [
      { formulaLatex: String.raw`\ce{Fe2(SO4)3}`, atoms: { Fe: 2, S: 3, O: 12 } },
      { formulaLatex: String.raw`\ce{H2O}`, atoms: { H: 2, O: 1 } },
    ],
    expectedCoeffs: [2, 3, 1, 6],
    hint: 'Cân bằng Fe và nhóm SO₄ theo công thức Fe₂(SO₄)₃, sau đó đếm tổng nguyên tử H để tìm hệ số H₂O.',
  },
  {
    id: 'bal-06',
    grade_id: 11,
    topic: 'Tổng hợp ammonia (quá trình Haber)',
    reactants: [
      { formulaLatex: String.raw`\ce{N2}`, atoms: { N: 2 } },
      { formulaLatex: String.raw`\ce{H2}`, atoms: { H: 2 } },
    ],
    products: [{ formulaLatex: String.raw`\ce{NH3}`, atoms: { N: 1, H: 3 } }],
    expectedCoeffs: [1, 3, 2],
    hint: 'Giữ hệ số 1 cho N₂ để có 2 phân tử NH₃, từ đó cần 6 nguyên tử H (tức 3 phân tử H₂).',
  },
  {
    id: 'bal-07',
    grade_id: 11,
    topic: 'Oxi hóa ammonia có xúc tác Pt',
    reactants: [
      { formulaLatex: String.raw`\ce{NH3}`, atoms: { N: 1, H: 3 } },
      { formulaLatex: String.raw`\ce{O2}`, atoms: { O: 2 } },
    ],
    products: [
      { formulaLatex: String.raw`\ce{NO}`, atoms: { N: 1, O: 1 } },
      { formulaLatex: String.raw`\ce{H2O}`, atoms: { H: 2, O: 1 } },
    ],
    expectedCoeffs: [4, 5, 4, 6],
    hint: 'N tăng từ -3 lên +2 (nhường 5e), còn O₂ nhận 4e; chọn tỉ lệ NH₃ : O₂ là 4 : 5.',
  },
  {
    id: 'bal-08',
    grade_id: 11,
    topic: 'Đốt cháy hoàn toàn alkane (propane)',
    reactants: [
      { formulaLatex: String.raw`\ce{C3H8}`, atoms: { C: 3, H: 8 } },
      { formulaLatex: String.raw`\ce{O2}`, atoms: { O: 2 } },
    ],
    products: [
      { formulaLatex: String.raw`\ce{CO2}`, atoms: { C: 1, O: 2 } },
      { formulaLatex: String.raw`\ce{H2O}`, atoms: { H: 2, O: 1 } },
    ],
    expectedCoeffs: [1, 5, 3, 4],
    hint: 'Đặt 1 cho C₃H₈ để thu 3 CO₂ và 4 H₂O; tổng 10 nguyên tử O vế phải tương ứng 5 O₂.',
  },
  {
    id: 'bal-09',
    grade_id: 11,
    topic: 'Kim loại tác dụng dung dịch HNO₃ loãng',
    reactants: [
      { formulaLatex: String.raw`\ce{Cu}`, atoms: { Cu: 1 } },
      { formulaLatex: String.raw`\ce{HNO3}`, atoms: { H: 1, N: 1, O: 3 } },
    ],
    products: [
      { formulaLatex: String.raw`\ce{Cu(NO3)2}`, atoms: { Cu: 1, N: 2, O: 6 } },
      { formulaLatex: String.raw`\ce{NO}`, atoms: { N: 1, O: 1 } },
      { formulaLatex: String.raw`\ce{H2O}`, atoms: { H: 2, O: 1 } },
    ],
    expectedCoeffs: [3, 8, 3, 2, 4],
    hint: 'Cu nhường 2e còn N⁺⁵ xuống N⁺² nhận 3e nên tỉ lệ Cu : NO là 3 : 2; cộng thêm N trong muối để ra 8 HNO₃.',
  },
  {
    id: 'bal-10',
    grade_id: 12,
    topic: 'Phương pháp nhiệt luyện gang thép',
    reactants: [
      { formulaLatex: String.raw`\ce{Fe2O3}`, atoms: { Fe: 2, O: 3 } },
      { formulaLatex: String.raw`\ce{CO}`, atoms: { C: 1, O: 1 } },
    ],
    products: [
      { formulaLatex: String.raw`\ce{Fe}`, atoms: { Fe: 1 } },
      { formulaLatex: String.raw`\ce{CO2}`, atoms: { C: 1, O: 2 } },
    ],
    expectedCoeffs: [1, 3, 2, 3],
    hint: 'Mỗi phân tử CO lấy 1 nguyên tử O để thành CO₂; Fe₂O₃ có 3 nguyên tử O nên cần 3 phân tử CO.',
  },
  {
    id: 'bal-11',
    grade_id: 12,
    topic: 'Phản ứng nhiệt nhôm',
    reactants: [
      { formulaLatex: String.raw`\ce{Al}`, atoms: { Al: 1 } },
      { formulaLatex: String.raw`\ce{Fe3O4}`, atoms: { Fe: 3, O: 4 } },
    ],
    products: [
      { formulaLatex: String.raw`\ce{Al2O3}`, atoms: { Al: 2, O: 3 } },
      { formulaLatex: String.raw`\ce{Fe}`, atoms: { Fe: 1 } },
    ],
    expectedCoeffs: [8, 3, 4, 9],
    hint: 'Cân bằng nguyên tử O giữa Fe₃O₄ (4 O) và Al₂O₃ (3 O) với bội chung 12: 3 Fe₃O₄ và 4 Al₂O₃.',
  },
  {
    id: 'bal-12',
    grade_id: 12,
    topic: 'Sắt tác dụng H₂SO₄ đặc, nóng dư',
    reactants: [
      { formulaLatex: String.raw`\ce{Fe}`, atoms: { Fe: 1 } },
      { formulaLatex: String.raw`\ce{H2SO4}`, atoms: { H: 2, S: 1, O: 4 } },
    ],
    products: [
      { formulaLatex: String.raw`\ce{Fe2(SO4)3}`, atoms: { Fe: 2, S: 3, O: 12 } },
      { formulaLatex: String.raw`\ce{SO2}`, atoms: { S: 1, O: 2 } },
      { formulaLatex: String.raw`\ce{H2O}`, atoms: { H: 2, O: 1 } },
    ],
    expectedCoeffs: [2, 6, 1, 3, 6],
    hint: '2 nguyên tử Fe nhường tổng cộng 6e, tạo 3 phân tử SO₂; tổng 6 nguyên tử S vế phải suy ra 6 H₂SO₄.',
  },
];

function gcdTwo(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const temp = x % y;
    x = y;
    y = temp;
  }
  return x;
}

export function computeGcd(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, value) => gcdTwo(acc, value));
}

export function evaluateEquationBalance(
  equation: BalanceEquationItem,
  coeffs: readonly number[],
): BalanceEvaluationResult {
  const totalSpecies = equation.reactants.length + equation.products.length;
  const elementOrder: string[] = [];
  const seenElements = new Set<string>();

  for (const species of [...equation.reactants, ...equation.products]) {
    for (const el of Object.keys(species.atoms)) {
      if (!seenElements.has(el)) {
        seenElements.add(el);
        elementOrder.push(el);
      }
    }
  }

  const hasValidCoeffs =
    coeffs.length === totalSpecies &&
    coeffs.every((c) => Number.isInteger(c) && c >= 1 && c <= 50);

  const safeCoeff = (index: number): number => {
    const val = coeffs[index];
    return Number.isInteger(val) && val >= 1 && val <= 50 ? val : 0;
  };

  const lhsCounts: Record<string, number> = {};
  const rhsCounts: Record<string, number> = {};
  for (const el of elementOrder) {
    lhsCounts[el] = 0;
    rhsCounts[el] = 0;
  }

  equation.reactants.forEach((species, idx) => {
    const c = safeCoeff(idx);
    for (const [el, count] of Object.entries(species.atoms)) {
      lhsCounts[el] += c * count;
    }
  });

  const offset = equation.reactants.length;
  equation.products.forEach((species, idx) => {
    const c = safeCoeff(offset + idx);
    for (const [el, count] of Object.entries(species.atoms)) {
      rhsCounts[el] += c * count;
    }
  });

  const elementRows: BalanceElementRow[] = elementOrder.map((element) => {
    const lhs = lhsCounts[element];
    const rhs = rhsCounts[element];
    return {
      element,
      lhs,
      rhs,
      matched: hasValidCoeffs && lhs === rhs && lhs > 0,
    };
  });

  if (!hasValidCoeffs) {
    return {
      isBalanced: false,
      isAtomBalanced: false,
      isMinimalRatio: false,
      hasValidCoeffs: false,
      gcd: 0,
      elementRows,
      feedback: 'Vui lòng nhập hệ số nguyên dương từ 1 đến 50 cho tất cả các chất.',
    };
  }

  const gcd = computeGcd(coeffs);
  const isAtomBalanced = elementRows.every((row) => row.matched);
  const isMinimalRatio = gcd === 1;
  const isBalanced = isAtomBalanced && isMinimalRatio;

  let feedback: string;
  if (isBalanced) {
    feedback = 'Chính xác! Phương trình đã được cân bằng với bộ hệ số nguyên dương tối giản.';
  } else if (isAtomBalanced && !isMinimalRatio) {
    feedback = `Phương trình đã cân bằng nguyên tử nhưng cần rút gọn hệ số tối giản (chia cho ${gcd}).`;
  } else {
    const unbalancedElements = elementRows
      .filter((row) => !row.matched)
      .map((row) => row.element);
    feedback = `Chưa cân bằng ở nguyên tố: ${unbalancedElements.join(', ')}. Hãy đối chiếu bảng số nguyên tử hai vế.`;
  }

  return {
    isBalanced,
    isAtomBalanced,
    isMinimalRatio,
    hasValidCoeffs: true,
    gcd,
    elementRows,
    feedback,
  };
}

// ============================================================================
// 2. GHÉP TÊN CHẤT VỚI CÔNG THỨC (MATCH FORMULA)
// ============================================================================

export interface FormulaMatchPair {
  id: string;
  nameVi: string;
  formulaLatex: string;
  grade_id: SoloGradeId;
  note: string;
}

export interface MatchLeftItem {
  id: string;
  nameVi: string;
  grade_id: SoloGradeId;
  note: string;
}

export interface MatchRightItem {
  id: string;
  formulaLatex: string;
}

export interface MatchRound {
  pairs: FormulaMatchPair[];
  leftItems: MatchLeftItem[];
  rightItems: MatchRightItem[];
}

export const MATCH_FORMULA_PAIRS: readonly FormulaMatchPair[] = [
  {
    id: 'mf-01',
    nameVi: 'Sulfuric acid',
    formulaLatex: String.raw`\ce{H2SO4}`,
    grade_id: 10,
    note: 'Acid mạnh hai nấc, hóa chất cốt lõi của ngành công nghiệp hóa chất.',
  },
  {
    id: 'mf-02',
    nameVi: 'Calcium carbonate',
    formulaLatex: String.raw`\ce{CaCO3}`,
    grade_id: 10,
    note: 'Thành phần chính của đá vôi, đá phấn và vỏ nhiều loài thân mềm.',
  },
  {
    id: 'mf-03',
    nameVi: 'Ammonia',
    formulaLatex: String.raw`\ce{NH3}`,
    grade_id: 11,
    note: 'Chất khí không màu, mùi khai, có tính base yếu và dễ hóa lỏng.',
  },
  {
    id: 'mf-04',
    nameVi: 'Sodium hydroxide',
    formulaLatex: String.raw`\ce{NaOH}`,
    grade_id: 10,
    note: 'Xút ăn da, base mạnh tan tốt trong nước và hấp thụ khí CO₂.',
  },
  {
    id: 'mf-05',
    nameVi: 'Sodium hydrogencarbonate',
    formulaLatex: String.raw`\ce{NaHCO3}`,
    grade_id: 12,
    note: 'Baking soda, chất lưỡng tính dùng làm bột nở và thuốc giảm đau dạ dày.',
  },
  {
    id: 'mf-06',
    nameVi: 'Nitric acid',
    formulaLatex: String.raw`\ce{HNO3}`,
    grade_id: 11,
    note: 'Acid mạnh đồng thời là chất oxi hóa rất mạnh, nguyên liệu sản xuất phân đạm.',
  },
  {
    id: 'mf-07',
    nameVi: 'Iron(III) oxide',
    formulaLatex: String.raw`\ce{Fe2O3}`,
    grade_id: 12,
    note: 'Chất rắn màu đỏ nâu, thành phần chính của quặng hematit đỏ.',
  },
  {
    id: 'mf-08',
    nameVi: 'Copper(II) sulfate',
    formulaLatex: String.raw`\ce{CuSO4}`,
    grade_id: 12,
    note: 'Muối khan màu trắng, chuyển xanh lam khi ngậm nước hoặc tan trong nước.',
  },
  {
    id: 'mf-09',
    nameVi: 'Ethanol',
    formulaLatex: String.raw`\ce{C2H5OH}`,
    grade_id: 11,
    note: 'Alcohol no đơn chức phổ biến, dùng làm dung môi và pha xăng sinh học.',
  },
  {
    id: 'mf-10',
    nameVi: 'Acetic acid',
    formulaLatex: String.raw`\ce{CH3COOH}`,
    grade_id: 11,
    note: 'Carboxylic acid tạo vị chua đặc trưng của giấm ăn (nồng độ 2%–5%).',
  },
  {
    id: 'mf-11',
    nameVi: 'Ethyl acetate',
    formulaLatex: String.raw`\ce{CH3COOC2H5}`,
    grade_id: 12,
    note: 'Ester no đơn chức có mùi thơm dễ chịu, làm dung môi pha sơn và hương liệu.',
  },
  {
    id: 'mf-12',
    nameVi: 'Glucose',
    formulaLatex: String.raw`\ce{C6H12O6}`,
    grade_id: 12,
    note: 'Monosaccharide giàu năng lượng có nhiều trong quả nho chín và máu người.',
  },
  {
    id: 'mf-13',
    nameVi: 'Saccharose',
    formulaLatex: String.raw`\ce{C12H22O11}`,
    grade_id: 12,
    note: 'Disaccharide phổ biến nhất trong cây mía và củ cải đường.',
  },
  {
    id: 'mf-14',
    nameVi: 'Aniline',
    formulaLatex: String.raw`\ce{C6H5NH2}`,
    grade_id: 12,
    note: 'Amine thơm ít tan trong nước, tạo kết tủa trắng 2,4,6-tribromoaniline với nước Br₂.',
  },
  {
    id: 'mf-15',
    nameVi: 'Phenol',
    formulaLatex: String.raw`\ce{C6H5OH}`,
    grade_id: 11,
    note: 'Có nhóm -OH gắn trực tiếp vòng benzene, tính acid yếu hơn carbonic acid.',
  },
  {
    id: 'mf-16',
    nameVi: 'Glycine',
    formulaLatex: String.raw`\ce{H2N-CH2-COOH}`,
    grade_id: 12,
    note: 'Amino acid đơn giản nhất trong tự nhiên với phân tử khối bằng 75.',
  },
];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildMatchRound(count = 6, seed?: number): MatchRound {
  const safeCount = Math.min(Math.max(1, Math.floor(count)), MATCH_FORMULA_PAIRS.length);
  const rng = seed !== undefined ? createSeededRandom(seed) : Math.random;

  const picked = shuffleArray(MATCH_FORMULA_PAIRS, rng).slice(0, safeCount);
  const leftItems: MatchLeftItem[] = picked.map((p) => ({
    id: p.id,
    nameVi: p.nameVi,
    grade_id: p.grade_id,
    note: p.note,
  }));

  let rightItems: MatchRightItem[] = shuffleArray(picked, rng).map((p) => ({
    id: p.id,
    formulaLatex: p.formulaLatex,
  }));

  // Ensure right column is not identical order to left column when possible
  if (safeCount > 1 && rightItems.every((item, idx) => item.id === leftItems[idx].id)) {
    const [first, ...rest] = rightItems;
    rightItems = [...rest, first];
  }

  return {
    pairs: picked,
    leftItems,
    rightItems,
  };
}

// ============================================================================
// 3. TRUY TÌM NGUYÊN TỐ BÍ ẨN (MYSTERY ELEMENT)
// ============================================================================

export const MYSTERY_ELEMENT_NUMBERS: readonly number[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  26, 29, 30, 35, 47, 53, 56,
] as const;

const ELEMENTS_BY_NUMBER = new Map<number, ChemicalElement>(
  ELEMENTS.map((el) => [el.number, el]),
);

export const MYSTERY_ELEMENTS: readonly ChemicalElement[] = MYSTERY_ELEMENT_NUMBERS.map((z) => {
  const found = ELEMENTS_BY_NUMBER.get(z);
  if (!found) {
    throw new Error(`Missing element Z=${z} in ELEMENTS dataset`);
  }
  return found;
});

export interface MysteryClue {
  level: 1 | 2 | 3 | 4;
  label: string;
  text: string;
}

export interface MysteryGuessResult {
  isCorrect: boolean;
  normalizedGuess: string;
  matchedBy: 'number' | 'symbol' | 'name' | null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractNameTokens(element: ChemicalElement): string[] {
  const rawTokens = new Set<string>();
  for (const part of element.nameVi.split(/[()]/)) {
    const trimmed = part.trim();
    if (trimmed.length >= 2) {
      rawTokens.add(trimmed);
    }
  }
  for (const alias of element.aliases) {
    const trimmed = alias.trim();
    if (trimmed.length >= 2) {
      rawTokens.add(trimmed);
    }
  }
  // Additional chemical root forms appearing in Vietnamese THPT notes (e.g. borosilicate, silicate, sulfuric/sulfide)
  if (element.number === 5) rawTokens.add('boro');
  if (element.number === 14) rawTokens.add('silicate');
  if (element.number === 16) {
    rawTokens.add('sulfuric');
    rawTokens.add('sulfide');
  }

  return [...rawTokens].sort((a, b) => b.length - a.length);
}

export function maskElementSummary(element: ChemicalElement): string {
  let masked = element.summaryVi;

  // 1. Mask names, aliases, and obvious root derivatives (case-insensitive)
  const nameTokens = extractNameTokens(element);
  for (const token of nameTokens) {
    // Avoid masking short 2-letter tokens like "Bo" inside unrelated Vietnamese words (e.g. "bóng", "bốn")
    const isShortWord = token.length <= 2;
    const escaped = escapeRegExp(token);
    const pattern = isShortWord
      ? new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, 'giu')
      : new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}]|(?=-[\\p{L}]))`, 'giu');

    if (token === 'boro') {
      masked = masked.replace(/\bboro(?=\p{L}+)/giu, '[?]');
    } else if (token.toLowerCase() === 'lithium') {
      masked = masked.replace(/\blithium\b/giu, '[?]');
    } else {
      masked = masked.replace(pattern, '[?]');
    }
  }

  // 2. Mask chemical symbol in chemical formulas or standalone mentions
  const sym = escapeRegExp(element.symbol);
  if (element.symbol.length === 2) {
    // Case-sensitive 2-letter symbol (e.g. NaOH -> [?]OH, BaSO₄ -> [?]SO₄, Cu(OH)₂ -> [?](OH)₂)
    const twoLetterRe = new RegExp(`(?<![a-zà-ỹ])${sym}(?![a-zà-ỹ])`, 'g');
    masked = masked.replace(twoLetterRe, '[?]');
  } else {
    // Case-sensitive 1-letter symbol inside chemical formula tokens (containing subscripts/superscripts)
    // Avoids masking Vietnamese acronyms (THPT, DNA, ATP, PVC) or Roman numerals (IA, IIA, VA, VIIA)
    const formulaTokenRe = /[A-Za-z()[\]?]*[₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻][A-Za-z()[\]?₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]*/g;
    const singleSymInFormulaRe = new RegExp(`${sym}(?![a-zà-ỹ])`, 'g');
    masked = masked.replace(formulaTokenRe, (token) => token.replace(singleSymInFormulaRe, '[?]'));
  }

  // Clean up redundant adjacent placeholders
  masked = masked.replace(/(\[\?\])+/g, '[?]');
  return masked;
}

export function buildMysteryClues(element: ChemicalElement): MysteryClue[] {
  const familyLabel = ELEMENT_FAMILY_MAP[element.family]?.labelVi ?? element.family;

  return [
    {
      level: 1,
      label: 'Vị trí & Họ nguyên tố',
      text: `Thuộc chu kì ${element.period}, ${element.groupLabelVi.toLowerCase()}, thuộc họ ${familyLabel.toLowerCase()}.`,
    },
    {
      level: 2,
      label: 'Nguyên tử khối & Trạng thái',
      text: `Nguyên tử khối trung bình khoảng ${element.atomicMass} amu; ở điều kiện thường tồn tại ở thể ${element.stateVi.toLowerCase()}.`,
    },
    {
      level: 3,
      label: 'Cấu hình electron & Số oxi hóa',
      text: `Cấu hình electron: ${element.electronConfig}. Số oxi hóa phổ biến: ${element.oxidationStates}.`,
    },
    {
      level: 4,
      label: 'Ghi chú ứng dụng THPT',
      text: maskElementSummary(element),
    },
  ];
}

export function checkMysteryGuess(
  targetElement: ChemicalElement,
  rawGuess: string,
): MysteryGuessResult {
  const trimmed = rawGuess.trim();
  const normalizedGuess = normalizeSearchText(trimmed);

  if (!normalizedGuess) {
    return { isCorrect: false, normalizedGuess: '', matchedBy: null };
  }

  if (/^\d+$/.test(trimmed) && Number(trimmed) === targetElement.number) {
    return { isCorrect: true, normalizedGuess, matchedBy: 'number' };
  }

  if (normalizedGuess === normalizeSearchText(targetElement.symbol)) {
    return { isCorrect: true, normalizedGuess, matchedBy: 'symbol' };
  }

  const nameCandidates = new Set<string>([normalizeSearchText(targetElement.nameVi)]);
  for (const part of targetElement.nameVi.split(/[()]/)) {
    const normPart = normalizeSearchText(part);
    if (normPart) nameCandidates.add(normPart);
  }
  for (const alias of targetElement.aliases) {
    const normAlias = normalizeSearchText(alias);
    if (normAlias) nameCandidates.add(normAlias);
  }

  if (nameCandidates.has(normalizedGuess)) {
    return { isCorrect: true, normalizedGuess, matchedBy: 'name' };
  }

  return { isCorrect: false, normalizedGuess, matchedBy: null };
}

export function computeMysteryScore(cluesRevealed: number): number {
  if (cluesRevealed <= 1) return 100;
  if (cluesRevealed === 2) return 75;
  if (cluesRevealed === 3) return 50;
  return 30;
}

// ============================================================================
// 4. THỬ THÁCH 60 GIÂY (SPRINT 60S)
// ============================================================================

export interface SprintQuestion {
  id: string;
  grade_id: SoloGradeId;
  topic: string;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface SprintSummary {
  correct: number;
  wrong: number;
  totalAnswered: number;
  accuracyPercent: number;
  bestStreak: number;
  score: number;
  rankLabel: string;
}

export const SPRINT_QUESTIONS: readonly SprintQuestion[] = [
  {
    id: 'sp-01',
    grade_id: 10,
    topic: 'Cấu tạo nguyên tử',
    prompt: 'Loại hạt nào nằm trong hạt nhân nguyên tử và mang điện tích dương?',
    options: ['Electron', 'Proton', 'Neutron', 'Photon'],
    correctIndex: 1,
    explanation: 'Hạt nhân gồm proton mang điện tích dương (+1) và neutron không mang điện.',
  },
  {
    id: 'sp-02',
    grade_id: 10,
    topic: 'Bảng tuần hoàn',
    prompt: 'Nguyên tố nào có độ âm điện lớn nhất trong bảng tuần hoàn các nguyên tố hóa học?',
    options: ['Oxygen (O)', 'Chlorine (Cl)', 'Fluorine (F)', 'Nitrogen (N)'],
    correctIndex: 2,
    explanation: 'Fluorine (F) đứng đầu nhóm VIIA với độ âm điện 3,98 — lớn nhất trong bảng tuần hoàn.',
  },
  {
    id: 'sp-03',
    grade_id: 10,
    topic: 'Liên kết hóa học',
    prompt: 'Liên kết hóa học hình thành giữa ion Na⁺ và ion Cl⁻ trong tinh thể NaCl thuộc loại nào?',
    options: [
      'Liên kết cộng hóa trị không phân cực',
      'Liên kết ion',
      'Liên kết hydrogen',
      'Liên kết kim loại',
    ],
    correctIndex: 1,
    explanation: 'NaCl được tạo bởi lực hút tĩnh điện giữa cation kim loại Na⁺ và anion phi kim Cl⁻.',
  },
  {
    id: 'sp-04',
    grade_id: 10,
    topic: 'Phản ứng oxi hóa – khử',
    prompt: 'Theo quy tắc xác định số oxi hóa, số oxi hóa của nguyên tử nguyên tố trong đơn chất bằng bao nhiêu?',
    options: ['-1', '+1', '0', '+2'],
    correctIndex: 2,
    explanation: 'Mọi đơn chất như Fe, O₂, N₂, Cl₂ đều có số oxi hóa bằng 0.',
  },
  {
    id: 'sp-05',
    grade_id: 10,
    topic: 'Nhóm Halogen',
    prompt: 'Trong các đơn chất halogen sau, chất nào tồn tại ở thể lỏng màu nâu đỏ ở điều kiện thường?',
    options: ['Fluorine (F₂)', 'Chlorine (Cl₂)', 'Bromine (Br₂)', 'Iodine (I₂)'],
    correctIndex: 2,
    explanation: 'Ở điều kiện thường, F₂ và Cl₂ ở thể khí, Br₂ ở thể lỏng nâu đỏ còn I₂ ở thể rắn tím đen.',
  },
  {
    id: 'sp-06',
    grade_id: 10,
    topic: 'Năng lượng hóa học',
    prompt: 'Phản ứng tỏa nhiệt có giá trị biến thiên enthalpy chuẩn ΔrH°₂₉₈ như thế nào?',
    options: ['Nhỏ hơn 0 (giá trị âm)', 'Lớn hơn 0 (giá trị dương)', 'Luôn bằng 0', 'Không phụ thuộc nhiệt'],
    correctIndex: 0,
    explanation: 'Phản ứng giải phóng nhiệt ra môi trường có tổng enthalpy sản phẩm nhỏ hơn chất đầu nên ΔrH°₂₉₈ < 0.',
  },
  {
    id: 'sp-07',
    grade_id: 11,
    topic: 'Cân bằng trong dung dịch nước',
    prompt: 'Một dung dịch ở 25 °C có giá trị pH = 3 thuộc môi trường nào sau đây?',
    options: ['Môi trường trung tính', 'Môi trường acid', 'Môi trường base', 'Không xác định được'],
    correctIndex: 1,
    explanation: 'Ở 25 °C, dung dịch có pH < 7 là môi trường acid, pH = 7 trung tính và pH > 7 là môi trường base.',
  },
  {
    id: 'sp-08',
    grade_id: 11,
    topic: 'Cân bằng hóa học',
    prompt: 'Khi thêm chất xúc tác vào một hệ phản ứng thuận nghịch đang ở trạng thái cân bằng, điều gì xảy ra?',
    options: [
      'Cân bằng chuyển dịch theo chiều thuận',
      'Cân bằng chuyển dịch theo chiều nghịch',
      'Cân bằng không chuyển dịch, chỉ rút ngắn thời gian đạt cân bằng',
      'Hằng số cân bằng Kc tăng gấp đôi',
    ],
    correctIndex: 2,
    explanation: 'Chất xúc tác làm tăng tốc độ phản ứng thuận và nghịch như nhau nên không làm chuyển dịch cân bằng.',
  },
  {
    id: 'sp-09',
    grade_id: 11,
    topic: 'Nitrogen và hợp chất',
    prompt: 'Vì sao đơn chất khí nitrogen (N₂) khá trơ về mặt hóa học ở nhiệt độ thường?',
    options: [
      'Nguyên tử N có bán kính rất lớn',
      'Phân tử N₂ chứa liên kết ba (N≡N) có năng lượng liên kết rất lớn',
      'Nitrogen là khí hiếm thuộc nhóm VIIIA',
      'Phân tử N₂ không có electron hóa trị',
    ],
    correctIndex: 1,
    explanation: 'Liên kết ba bền vững với năng lượng 945 kJ/mol khiến N₂ khó tham gia phản ứng ở điều kiện thường.',
  },
  {
    id: 'sp-10',
    grade_id: 11,
    topic: 'Hydrocarbon không no',
    prompt: 'Chất nào sau đây thuộc dãy đồng đẳng alkene (công thức tổng quát CₙH₂ₙ, n ≥ 2)?',
    options: ['Methane (CH₄)', 'Ethylene (C₂H₄)', 'Acetylene (C₂H₂)', 'Benzene (C₆H₆)'],
    correctIndex: 1,
    explanation: 'Ethylene (ethene, CH₂=CH₂) là alkene đơn giản nhất với một liên kết đôi C=C.',
  },
  {
    id: 'sp-11',
    grade_id: 11,
    topic: 'Dẫn xuất hydrocarbon',
    prompt: 'Nhóm chức đặc trưng của hợp chất carboxylic acid là nhóm nào?',
    options: ['-OH', '-CHO', '-COOH', '-NH₂'],
    correctIndex: 2,
    explanation: 'Carboxylic acid chứa nhóm carboxyl (-COOH), ví dụ acetic acid CH₃COOH.',
  },
  {
    id: 'sp-12',
    grade_id: 11,
    topic: 'Nhận biết hydrocarbon',
    prompt: 'Chất khí nào làm mất màu dung dịch nước bromine ngay ở điều kiện thường?',
    options: ['Propane', 'Methane', 'Propene', 'Ethane'],
    correctIndex: 2,
    explanation: 'Propene (CH₂=CH-CH₃) có liên kết đôi C=C nên tham gia phản ứng cộng dễ dàng với Br₂.',
  },
  {
    id: 'sp-13',
    grade_id: 12,
    topic: 'Ester – Lipid',
    prompt: 'Phản ứng thủy phân ester trong dung dịch kiềm (NaOH hoặc KOH, đun nóng) được gọi là phản ứng gì?',
    options: ['Phản ứng este hóa', 'Phản ứng xà phòng hóa', 'Phản ứng trùng hợp', 'Phản ứng cracking'],
    correctIndex: 1,
    explanation: 'Thủy phân ester trong môi trường kiềm là phản ứng một chiều, còn gọi là phản ứng xà phòng hóa.',
  },
  {
    id: 'sp-14',
    grade_id: 12,
    topic: 'Carbohydrate',
    prompt: 'Carbohydrate nào sau đây thuộc loại monosaccharide và tham gia phản ứng tráng bạc với thuốc thử Tollens?',
    options: ['Saccharose', 'Tinh bột', 'Glucose', 'Cellulose'],
    correctIndex: 2,
    explanation: 'Glucose (C₆H₁₂O₆) là monosaccharide có nhóm aldehyde ở dạng mạch hở nên tráng bạc tốt.',
  },
  {
    id: 'sp-15',
    grade_id: 12,
    topic: 'Amine – Amino acid',
    prompt: 'Dung dịch methylamine (CH₃NH₂) trong nước làm giấy quỳ tím ẩm chuyển sang màu gì?',
    options: ['Màu đỏ', 'Màu xanh', 'Mất màu hoàn toàn', 'Không đổi màu'],
    correctIndex: 1,
    explanation: 'Methylamine là amine no có tính base mạnh hơn ammonia nên làm quỳ tím hóa xanh.',
  },
  {
    id: 'sp-16',
    grade_id: 12,
    topic: 'Đại cương về kim loại',
    prompt: 'Kim loại nào dẫn điện tốt nhất trong tất cả các kim loại?',
    options: ['Đồng (Cu)', 'Vàng (Au)', 'Bạc (Ag)', 'Nhôm (Al)'],
    correctIndex: 2,
    explanation: 'Thứ tự dẫn điện giảm dần quen thuộc ở THPT là Ag > Cu > Au > Al > Fe.',
  },
  {
    id: 'sp-17',
    grade_id: 12,
    topic: 'Kim loại chuyển tiếp & Nhôm',
    prompt: 'Hai kim loại Fe và Al cùng bị thụ động hóa trong dung dịch nào sau đây?',
    options: ['HCl loãng', 'H₂SO₄ loãng', 'HNO₃ đặc, nguội', 'NaOH loãng'],
    correctIndex: 2,
    explanation: 'Fe, Al và Cr bị thụ động hóa trong HNO₃ đặc nguội và H₂SO₄ đặc nguội.',
  },
  {
    id: 'sp-18',
    grade_id: 12,
    topic: 'Nước cứng',
    prompt: 'Nước cứng vĩnh cửu chứa ion Ca²⁺, Mg²⁺ cùng với các anion nào sau đây?',
    options: ['HCO₃⁻', 'Cl⁻ và SO₄²⁻', 'OH⁻ và CO₃²⁻', 'PO₄³⁻'],
    correctIndex: 1,
    explanation: 'Nước cứng tạm thời chứa HCO₃⁻, còn nước cứng vĩnh cửu chứa các anion Cl⁻ và SO₄²⁻.',
  },
];

export function computeSprintSummary(
  correct: number,
  wrong: number,
  bestStreak: number,
): SprintSummary {
  const safeCorrect = Math.max(0, Math.floor(correct));
  const safeWrong = Math.max(0, Math.floor(wrong));
  const safeStreak = Math.max(0, Math.floor(bestStreak));
  const totalAnswered = safeCorrect + safeWrong;
  const accuracyPercent =
    totalAnswered > 0 ? Math.round((safeCorrect / totalAnswered) * 100) : 0;
  const score = Math.max(0, safeCorrect * 10 + safeStreak * 5 - safeWrong * 2);

  let rankLabel: string;
  if (score >= 120) {
    rankLabel = 'Chuyên gia phản xạ Hóa học';
  } else if (score >= 70) {
    rankLabel = 'Kỹ thuật viên phòng thí nghiệm';
  } else if (score >= 30) {
    rankLabel = 'Học viên triển vọng';
  } else {
    rankLabel = 'Khởi động phòng thí nghiệm';
  }

  return {
    correct: safeCorrect,
    wrong: safeWrong,
    totalAnswered,
    accuracyPercent,
    bestStreak: safeStreak,
    score,
    rankLabel,
  };
}

// ============================================================================
// 5. Ô CHỮ HÓA HỌC (CROSSWORD)
// ============================================================================

export type CrosswordDirection = 'across' | 'down';

export interface CrosswordWord {
  id: string;
  number: number;
  direction: CrosswordDirection;
  row: number;
  col: number;
  answer: string;
  clue: string;
}

export interface CrosswordPuzzle {
  id: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  words: readonly CrosswordWord[];
}

export interface CrosswordValidationResult {
  valid: boolean;
  errors: string[];
  cellCount: number;
  intersectionCount: number;
  solutionGrid: Record<string, string>;
}

export type CrosswordCellStatus = 'correct' | 'wrong' | 'empty';

export interface CrosswordGradeResult {
  solvedWordCount: number;
  totalWords: number;
  solvedWordIds: string[];
  correctCells: number;
  filledCells: number;
  totalCells: number;
  cellStatus: Record<string, CrosswordCellStatus>;
  isComplete: boolean;
}

export const CROSSWORD_PUZZLES: readonly CrosswordPuzzle[] = [
  {
    id: 'cw-inorganic',
    title: 'Ô chữ 1 · Hóa học vô cơ cơ bản',
    subtitle: '6 từ khóa kinh điển về nguyên tố, acid, ion và khí quyển (viết không dấu).',
    rows: 6,
    cols: 6,
    words: [
      {
        id: 'cw1-1a',
        number: 1,
        direction: 'across',
        row: 0,
        col: 1,
        answer: 'NATRI',
        clue: 'Kim loại kiềm nhóm IA, ký hiệu Na, phản ứng mãnh liệt với nước tạo dung dịch kiềm.',
      },
      {
        id: 'cw1-2d',
        number: 2,
        direction: 'down',
        row: 0,
        col: 2,
        answer: 'AXIT',
        clue: 'Hợp chất phân li ra ion H⁺ trong dung dịch nước, làm giấy quỳ tím hóa đỏ.',
      },
      {
        id: 'cw1-3d',
        number: 3,
        direction: 'down',
        row: 0,
        col: 5,
        answer: 'ION',
        clue: 'Hạt mang điện tích dương hoặc âm hình thành khi nguyên tử nhường hoặc nhận electron.',
      },
      {
        id: 'cw1-4a',
        number: 4,
        direction: 'across',
        row: 2,
        col: 0,
        answer: 'OXI',
        clue: 'Phi kim chiếm khoảng 21% thể tích không khí, duy trì sự cháy và sự hô hấp.',
      },
      {
        id: 'cw1-4d',
        number: 4,
        direction: 'down',
        row: 2,
        col: 0,
        answer: 'OZON',
        clue: 'Dạng thù hình O₃ có vai trò hấp thụ tia cực tím bảo vệ sinh vật trên Trái Đất.',
      },
      {
        id: 'cw1-5a',
        number: 5,
        direction: 'across',
        row: 5,
        col: 0,
        answer: 'NITO',
        clue: 'Chất khí chiếm khoảng 78% thể tích không khí, phân tử chứa liên kết ba rất bền.',
      },
    ],
  },
  {
    id: 'cw-organic',
    title: 'Ô chữ 2 · Hóa học hữu cơ THPT',
    subtitle: '5 từ khóa trọng tâm về nhóm chức và hợp chất hữu cơ lớp 11–12 (viết không dấu).',
    rows: 6,
    cols: 8,
    words: [
      {
        id: 'cw2-1a',
        number: 1,
        direction: 'across',
        row: 0,
        col: 0,
        answer: 'PEPTIT',
        clue: 'Hợp chất hình thành từ các đơn vị alpha-amino acid nối với nhau qua liên kết -CO-NH-.',
      },
      {
        id: 'cw2-1d',
        number: 1,
        direction: 'down',
        row: 0,
        col: 0,
        answer: 'PHENOL',
        clue: 'Hợp chất thơm có nhóm -OH gắn trực tiếp vào vòng benzene, tạo kết tủa trắng với nước Br₂.',
      },
      {
        id: 'cw2-2a',
        number: 2,
        direction: 'across',
        row: 2,
        col: 0,
        answer: 'ESTER',
        clue: 'Sản phẩm của phản ứng giữa carboxylic acid và alcohol, thường có mùi thơm hoa quả.',
      },
      {
        id: 'cw2-3d',
        number: 3,
        direction: 'down',
        row: 2,
        col: 3,
        answer: 'ETAN',
        clue: 'Alkane có công thức phân tử C₂H₆, chỉ chứa liên kết đơn trong phân tử.',
      },
      {
        id: 'cw2-4a',
        number: 4,
        direction: 'across',
        row: 4,
        col: 3,
        answer: 'ANCOL',
        clue: 'Tên gọi quen thuộc của hợp chất hữu cơ có nhóm -OH gắn với nguyên tử carbon no.',
      },
    ],
  },
];

export function crosswordCellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function getWordCells(word: CrosswordWord): Array<{ row: number; col: number; letter: string }> {
  const cells: Array<{ row: number; col: number; letter: string }> = [];
  for (let i = 0; i < word.answer.length; i += 1) {
    const row = word.direction === 'down' ? word.row + i : word.row;
    const col = word.direction === 'across' ? word.col + i : word.col;
    cells.push({ row, col, letter: word.answer[i] });
  }
  return cells;
}

export function validateCrosswordPuzzle(puzzle: CrosswordPuzzle): CrosswordValidationResult {
  const errors: string[] = [];
  const solutionGrid: Record<string, string> = {};
  const cellOwners = new Map<string, CrosswordWord[]>();

  if (puzzle.rows <= 0 || puzzle.cols <= 0) {
    errors.push(`Kích thước lưới không hợp lệ (${puzzle.rows}x${puzzle.cols}).`);
  }
  if (puzzle.words.length < 5) {
    errors.push(`Ô chữ cần ít nhất 5 từ, hiện có ${puzzle.words.length}.`);
  }

  for (const word of puzzle.words) {
    if (!/^[A-Z]{2,}$/.test(word.answer)) {
      errors.push(`Từ "${word.id}" có đáp án không hợp lệ: "${word.answer}".`);
    }
    if (word.clue.trim().length === 0) {
      errors.push(`Từ "${word.id}" thiếu gợi ý.`);
    }

    const cells = getWordCells(word);
    for (const { row, col, letter } of cells) {
      if (row < 0 || row >= puzzle.rows || col < 0 || col >= puzzle.cols) {
        errors.push(`Từ "${word.id}" vượt ra ngoài biên lưới tại (${row}, ${col}).`);
        continue;
      }

      const key = crosswordCellKey(row, col);
      const existing = solutionGrid[key];
      if (existing !== undefined && existing !== letter) {
        errors.push(
          `Xung đột giao điểm tại (${row}, ${col}): "${existing}" vs "${letter}" (từ "${word.id}").`,
        );
      } else {
        solutionGrid[key] = letter;
      }

      const owners = cellOwners.get(key) ?? [];
      if (owners.some((owner) => owner.direction === word.direction)) {
        errors.push(`Hai từ cùng hướng đè lên nhau tại (${row}, ${col}) với từ "${word.id}".`);
      }
      owners.push(word);
      cellOwners.set(key, owners);
    }
  }

  // Verify every contiguous horizontal/vertical run of length >= 2 matches a declared word
  const acrossSet = new Set(
    puzzle.words
      .filter((w) => w.direction === 'across')
      .map((w) => `${w.row},${w.col}:${w.answer.length}`),
  );
  const downSet = new Set(
    puzzle.words
      .filter((w) => w.direction === 'down')
      .map((w) => `${w.row},${w.col}:${w.answer.length}`),
  );

  for (let r = 0; r < puzzle.rows; r += 1) {
    let c = 0;
    while (c < puzzle.cols) {
      if (solutionGrid[crosswordCellKey(r, c)] === undefined) {
        c += 1;
        continue;
      }
      const start = c;
      while (c < puzzle.cols && solutionGrid[crosswordCellKey(r, c)] !== undefined) {
        c += 1;
      }
      const len = c - start;
      if (len >= 2 && !acrossSet.has(`${r},${start}:${len}`)) {
        errors.push(`Phát hiện chuỗi ngang không khai báo tại hàng ${r}, cột ${start} (độ dài ${len}).`);
      }
    }
  }

  for (let c = 0; c < puzzle.cols; c += 1) {
    let r = 0;
    while (r < puzzle.rows) {
      if (solutionGrid[crosswordCellKey(r, c)] === undefined) {
        r += 1;
        continue;
      }
      const start = r;
      while (r < puzzle.rows && solutionGrid[crosswordCellKey(r, c)] !== undefined) {
        r += 1;
      }
      const len = r - start;
      if (len >= 2 && !downSet.has(`${start},${c}:${len}`)) {
        errors.push(`Phát hiện chuỗi dọc không khai báo tại hàng ${start}, cột ${c} (độ dài ${len}).`);
      }
    }
  }

  let intersectionCount = 0;
  for (const owners of cellOwners.values()) {
    if (owners.length >= 2) {
      intersectionCount += 1;
    }
  }
  if (intersectionCount === 0) {
    errors.push('Ô chữ phải có ít nhất một giao điểm giữa các từ.');
  }

  return {
    valid: errors.length === 0,
    errors,
    cellCount: Object.keys(solutionGrid).length,
    intersectionCount,
    solutionGrid,
  };
}

export function normalizeCrosswordChar(raw: string): string {
  const normalized = normalizeSearchText(raw).toUpperCase().replace(/[^A-Z]/g, '');
  return normalized.slice(-1);
}

export function gradeCrosswordGrid(
  puzzle: CrosswordPuzzle,
  userGrid: Readonly<Record<string, string>>,
): CrosswordGradeResult {
  const { solutionGrid } = validateCrosswordPuzzle(puzzle);
  const cellStatus: Record<string, CrosswordCellStatus> = {};
  let correctCells = 0;
  let filledCells = 0;
  const totalCells = Object.keys(solutionGrid).length;

  for (const [key, expected] of Object.entries(solutionGrid)) {
    const actual = normalizeCrosswordChar(userGrid[key] ?? '');
    if (!actual) {
      cellStatus[key] = 'empty';
    } else if (actual === expected) {
      cellStatus[key] = 'correct';
      correctCells += 1;
      filledCells += 1;
    } else {
      cellStatus[key] = 'wrong';
      filledCells += 1;
    }
  }

  const solvedWordIds: string[] = [];
  for (const word of puzzle.words) {
    const cells = getWordCells(word);
    if (cells.every(({ row, col }) => cellStatus[crosswordCellKey(row, col)] === 'correct')) {
      solvedWordIds.push(word.id);
    }
  }

  return {
    solvedWordCount: solvedWordIds.length,
    totalWords: puzzle.words.length,
    solvedWordIds,
    correctCells,
    filledCells,
    totalCells,
    cellStatus,
    isComplete: totalCells > 0 && correctCells === totalCells,
  };
}
