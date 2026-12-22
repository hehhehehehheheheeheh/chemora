// Pure Chemistry Simulation Engine for CHEMORA LAB
// Zero React/DOM imports so Node can execute unit tests directly.

export const LAB_SIMULATION_IDS = [
  'ph_scale',
  'indicator_colors',
  'neutralization',
  'atomic_structure',
  'chemical_bonding',
  'reaction_rate',
] as const;

export type LabSimulationId = (typeof LAB_SIMULATION_IDS)[number];

export interface LabCheckQuestion {
  id: string;
  prompt: string;
  options: readonly { id: 'A' | 'B' | 'C' | 'D'; label: string }[];
  correctOptionId: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface LabSimulationMeta {
  id: LabSimulationId;
  number: '01' | '02' | '03' | '04' | '05' | '06';
  title: string;
  grade_id: 10 | 11 | 12;
  topic: string;
  short_desc: string;
  approximation_note: string;
  prediction_prompt: string;
  equation_tex: string;
  scientific_points: readonly string[];
  check_questions: readonly [LabCheckQuestion, LabCheckQuestion];
}

export const LAB_SIMULATIONS: readonly LabSimulationMeta[] = [
  {
    id: 'ph_scale',
    number: '01',
    title: 'Thang đo pH và nồng độ ion',
    grade_id: 11,
    topic: 'Cân bằng trong dung dịch nước',
    short_desc:
      'Khám phá mối liên hệ logarit giữa pH, pOH, nồng độ [H+] và [OH-] của các dung dịch quen thuộc ở 25 °C.',
    approximation_note:
      'Mô hình áp dụng cho dung dịch nước loãng ở 25 °C với tích số ion của nước Kw = [H+][OH-] = 1,0 × 10⁻¹⁴ và bỏ qua hiệu ứng lực ion (hệ số hoạt độ ≈ 1).',
    prediction_prompt:
      'Nếu giảm pH của dung dịch từ 4 xuống 2, bạn dự đoán nồng độ [H+] sẽ tăng gấp bao nhiêu lần và màu chất chỉ thị vạn năng chuyển theo hướng nào?',
    equation_tex: '\\text{pH} = -\\log_{10}[\\ce{H+}], \\quad \\text{pH} + \\text{pOH} = 14',
    scientific_points: [
      'Mỗi khi pH giảm 1 đơn vị, nồng độ ion $\\ce{H+}$ tăng gấp 10 lần và nồng độ $\\ce{OH-}$ giảm 10 lần.',
      'Ở 25 °C, dung dịch trung tính có $\\text{pH} = 7$ ($[\\ce{H+}] = [\\ce{OH-}] = 10^{-7}\\text{ M}$).',
      'Dung dịch có $\\text{pH} < 7$ mang tính acid; $\\text{pH} > 7$ mang tính base.',
    ],
    check_questions: [
      {
        id: 'ph_q1',
        prompt: 'Ở 25 °C, khi pH của một dung dịch giảm từ 5 xuống 3 thì nồng độ [H+] thay đổi như thế nào?',
        options: [
          { id: 'A', label: 'Tăng gấp 2 lần' },
          { id: 'B', label: 'Tăng gấp 100 lần' },
          { id: 'C', label: 'Giảm 100 lần' },
          { id: 'D', label: 'Tăng gấp 20 lần' },
        ],
        correctOptionId: 'B',
        explanation:
          'Vì pH = -log10[H+], giảm 2 đơn vị pH tương ứng [H+] tăng từ 10⁻⁵ M lên 10⁻³ M, tức tăng gấp 10² = 100 lần.',
      },
      {
        id: 'ph_q2',
        prompt: 'Một dung dịch ở 25 °C có [OH-] = 10⁻³ M. Giá trị pH của dung dịch này là bao nhiêu?',
        options: [
          { id: 'A', label: 'pH = 3' },
          { id: 'B', label: 'pH = 7' },
          { id: 'C', label: 'pH = 11' },
          { id: 'D', label: 'pH = 13' },
        ],
        correctOptionId: 'C',
        explanation:
          'Ta có pOH = -log10(10⁻³) = 3. Ở 25 °C, pH = 14 - pOH = 14 - 3 = 11 (môi trường base).',
      },
    ],
  },
  {
    id: 'indicator_colors',
    number: '02',
    title: 'Chất chỉ thị màu theo khoảng pH',
    grade_id: 11,
    topic: 'Nhận biết môi trường acid – base',
    short_desc:
      'So sánh sự đổi màu của quỳ tím, phenolphthalein, methyl da cam và chỉ thị vạn năng trên cùng một giá trị pH.',
    approximation_note:
      'Khoảng đổi màu dùng giá trị chuẩn ở 25 °C trong dung dịch nước loãng; thực tế sắc độ còn phụ thuộc nồng độ chỉ thị và độ trong của mẫu.',
    prediction_prompt:
      'Tại pH = 7,5 (base rất yếu), bạn dự đoán phenolphthalein đã chuyển hồng hay vẫn không màu? Quỳ tím lúc này có màu gì?',
    equation_tex: '\\ce{HIn(aq) <=> H+(aq) + In-(aq)}',
    scientific_points: [
      'Chất chỉ thị acid–base là acid hoặc base hữu cơ yếu mà dạng phân tử ($\\ce{HIn}$) và dạng ion ($\\ce{In-}$) có màu sắc khác nhau.',
      'Phenolphthalein chỉ bắt đầu hóa hồng từ $\\text{pH} \\ge 8{,}2$, nên không dùng để phân biệt dung dịch acid với nước trung tính.',
      'Methyl da cam chuyển màu trong vùng acid ($3{,}1 \\le \\text{pH} \\le 4{,}4$), phù hợp khi chuẩn độ có bước nhảy về phía acid.',
    ],
    check_questions: [
      {
        id: 'ind_q1',
        prompt: 'Dung dịch X có pH = 9,0. Khi nhỏ vài giọt phenolphthalein vào dung dịch X, hiện tượng quan sát được là gì?',
        options: [
          { id: 'A', label: 'Không màu' },
          { id: 'B', label: 'Hồng nhạt (vùng chuyển màu 8,2 – 10,0)' },
          { id: 'C', label: 'Đỏ đậm' },
          { id: 'D', label: 'Vàng tươi' },
        ],
        correctOptionId: 'B',
        explanation:
          'Phenolphthalein có khoảng chuyển màu từ pH 8,2 đến 10,0 (không màu sang hồng nhạt), trên 10,0 chuyển hồng cánh sen đậm.',
      },
      {
        id: 'ind_q2',
        prompt: 'Tại pH = 4,0, methyl da cam cho màu sắc nào sau đây?',
        options: [
          { id: 'A', label: 'Xanh dương' },
          { id: 'B', label: 'Tím' },
          { id: 'C', label: 'Da cam' },
          { id: 'D', label: 'Không màu' },
        ],
        correctOptionId: 'C',
        explanation:
          'Methyl da cam có màu đỏ khi pH < 3,1; màu da cam trong khoảng 3,1 ≤ pH ≤ 4,4; và màu vàng khi pH > 4,4.',
      },
    ],
  },
  {
    id: 'neutralization',
    number: '03',
    title: 'Chuẩn độ trung hòa acid mạnh – base mạnh',
    grade_id: 11,
    topic: 'Chuẩn độ acid – base (HCl + NaOH)',
    short_desc:
      'Nhỏ từ từ dung dịch NaOH vào bình tam giác chứa HCl, theo dõi đường cong chuẩn độ pH, điểm tương đương và sự đổi màu phenolphthalein.',
    approximation_note:
      'Tính theo phản ứng trung hòa hoàn toàn HCl + NaOH ở 25 °C có tính cân bằng tự điện li của nước (Kw = 10⁻¹⁴), bỏ qua sự hấp thụ CO₂ từ không khí.',
    prediction_prompt:
      'Với 25 mL dung dịch HCl 0,10 M được chuẩn độ bằng NaOH 0,10 M, tại thể tích NaOH nào thì đạt điểm tương đương và pH thay đổi nhanh nhất ở vùng nào?',
    equation_tex: '\\ce{HCl(aq) + NaOH(aq) -> NaCl(aq) + H2O(l)}',
    scientific_points: [
      'Tại điểm tương đương ($n_{\\ce{HCl}} = n_{\\ce{NaOH}}$), dung dịch chỉ chứa $\\ce{NaCl}$ trung tính nên $\\text{pH} = 7{,}00$ ở 25 °C.',
      'Ngay sát điểm tương đương xuất hiện bước nhảy pH rất dốc (từ khoảng pH 3–4 vọt lên pH 10–11 chỉ với vài giọt $\\ce{NaOH}$).',
      'Vì khoảng đổi màu của phenolphthalein ($8{,}2 - 10{,}0$) nằm gọn trong bước nhảy pH nên sắc hồng nhạt bền báo hiệu điểm kết thúc chuẩn độ chính xác.',
    ],
    check_questions: [
      {
        id: 'neut_q1',
        prompt: 'Cần bao nhiêu mL dung dịch NaOH 0,20 M để trung hòa hoàn toàn 20 mL dung dịch HCl 0,10 M?',
        options: [
          { id: 'A', label: '10 mL' },
          { id: 'B', label: '20 mL' },
          { id: 'C', label: '40 mL' },
          { id: 'D', label: '5 mL' },
        ],
        correctOptionId: 'A',
        explanation:
          'Tại điểm tương đương: C_a · V_a = C_b · V_b ⇒ V_b = (0,10 × 20) / 0,20 = 10 mL.',
      },
      {
        id: 'neut_q2',
        prompt: 'Khi chuẩn độ HCl bằng NaOH ở 25 °C, giá trị pH đúng tại điểm tương đương bằng bao nhiêu?',
        options: [
          { id: 'A', label: 'pH = 5,50' },
          { id: 'B', label: 'pH = 7,00' },
          { id: 'C', label: 'pH = 8,20' },
          { id: 'D', label: 'pH = 9,00' },
        ],
        correctOptionId: 'B',
        explanation:
          'Muối NaCl tạo thành từ acid mạnh và base mạnh không bị thủy phân, nên tại điểm tương đương ở 25 °C có pH = 7,00.',
      },
    ],
  },
  {
    id: 'atomic_structure',
    number: '04',
    title: 'Cấu tạo nguyên tử và mô hình lớp vỏ Bohr',
    grade_id: 10,
    topic: 'Cấu tạo nguyên tử (Z = 1 đến 20)',
    short_desc:
      'Thay đổi số proton (Z), neutron (N) và electron (e) để quan sát sự hình thành đồng vị, cation, anion và phân bố electron trên các lớp K, L, M, N.',
    approximation_note:
      'Mô hình lớp vỏ Bohr phẳng (phân bố tối đa [2, 8, 8, 2] cho Z, e ≤ 20) là biểu diễn trực quan cho chương trình Hóa 10, không thay thế phân bố xác suất orbital (AO).',
    prediction_prompt:
      'Khi nguyên tử Sodium (Z = 11, e = 11) mất đi 1 electron lớp ngoài cùng, số khối A và điện tích hạt nhân có đổi không? Lớp vỏ còn lại giống khí hiếm nào?',
    equation_tex: 'A = Z + N, \\quad q = Z - e',
    scientific_points: [
      'Số proton $Z$ quyết định tên nguyên tố hóa học; thay đổi số neutron $N$ tạo thành các đồng vị khác nhau của cùng nguyên tố.',
      'Khi $e < Z$ ta thu được ion dương (cation); khi $e > Z$ ta thu được ion âm (anion); khi $e = Z$ nguyên tử trung hòa điện.',
      'Với 20 nguyên tố đầu tiên ($Z \\le 20$), các electron phân bố lần lượt vào lớp K (2), L (8), M (8) và N (2).',
    ],
    check_questions: [
      {
        id: 'atom_q1',
        prompt: 'Một hạt có 12 proton, 12 neutron và 10 electron. Ký hiệu hóa học đúng của hạt này là gì?',
        options: [
          { id: 'A', label: 'Mg (nguyên tử trung hòa)' },
          { id: 'B', label: 'Mg²⁺ (cation)' },
          { id: 'C', label: 'Ne (nguyên tử trung hòa)' },
          { id: 'D', label: 'Mg²⁻ (anion)' },
        ],
        correctOptionId: 'B',
        explanation:
          'Z = 12 là Magnesium (Mg). Điện tích q = Z - e = 12 - 10 = +2, nên hạt là cation Mg²⁺.',
      },
      {
        id: 'atom_q2',
        prompt: 'Nguyên tử Chlorine (Z = 17, trung hòa điện) có phân bố electron trên các lớp K, L, M là:',
        options: [
          { id: 'A', label: '2 / 8 / 7' },
          { id: 'B', label: '2 / 7 / 8' },
          { id: 'C', label: '2 / 8 / 8' },
          { id: 'D', label: '2 / 6 / 9' },
        ],
        correctOptionId: 'A',
        explanation:
          '17 electron điền lần lượt: lớp K chứa tối đa 2e, lớp L chứa tối đa 8e, còn lại 7e ở lớp M ngoài cùng (2 / 8 / 7).',
      },
    ],
  },
  {
    id: 'chemical_bonding',
    number: '05',
    title: 'Liên kết hóa học và hiệu độ âm điện',
    grade_id: 10,
    topic: 'Liên kết ion và liên kết cộng hóa trị',
    short_desc:
      'So sánh hiệu độ âm điện Pauling (Δχ) để phân loại liên kết ion, cộng hóa trị phân cực và cộng hóa trị không cực ở 7 hợp chất tiêu biểu THPT.',
    approximation_note:
      'Phân loại theo thang hiệu độ âm điện Pauling (Δχ < 0,4: không cực; 0,4 ≤ Δχ < 1,7: phân cực; Δχ ≥ 1,7: ion) là quy ước gần đúng hữu ích cho THPT; độ phân cực toàn phân tử còn phụ thuộc hình học không gian.',
    prediction_prompt:
      'Trong phân tử CO₂, mỗi liên kết C=O đều phân cực mạnh (Δχ = 0,89). Bạn dự đoán cả phân tử CO₂ có phân cực hay không phân cực?',
    equation_tex: '\\Delta\\chi = |\\chi_A - \\chi_B|',
    scientific_points: [
      'Liên kết ion ($\\Delta\\chi \\ge 1{,}7$) hình thành nhờ lực hút tĩnh điện giữa cation và anion sau khi chuyển hẳn electron (như $\\ce{NaCl}$, $\\ce{MgO}$).',
      'Liên kết cộng hóa trị phân cực ($0{,}4 \\le \\Delta\\chi < 1{,}7$) có cặp electron dùng chung lệch về nguyên tử có độ âm điện lớn hơn.',
      'Phân tử có liên kết phân cực vẫn có thể **không phân cực** nếu cấu trúc đối xứng làm triệt tiêu tổng vector lưỡng cực (ví dụ $\\ce{CO2}$ dạng thẳng $180^\\circ$).',
    ],
    check_questions: [
      {
        id: 'bond_q1',
        prompt: 'Cho độ âm điện của C = 2,55 và H = 2,20. Liên kết C–H trong phân tử CH₄ thuộc loại nào theo quy ước THPT?',
        options: [
          { id: 'A', label: 'Liên kết ion' },
          { id: 'B', label: 'Liên kết cộng hóa trị phân cực' },
          { id: 'C', label: 'Liên kết cộng hóa trị không cực' },
          { id: 'D', label: 'Liên kết kim loại' },
        ],
        correctOptionId: 'C',
        explanation:
          'Δχ = |2,55 - 2,20| = 0,35 < 0,4 nên liên kết C–H được xếp vào loại cộng hóa trị không cực.',
      },
      {
        id: 'bond_q2',
        prompt: 'Vì sao phân tử CO₂ không phân cực mặc dù liên kết C=O là liên kết cộng hóa trị phân cực?',
        options: [
          { id: 'A', label: 'Vì Δχ của C và O bằng 0' },
          { id: 'B', label: 'Vì phân tử có dạng thẳng đối xứng (180°), hai lưỡng cực trái chiều triệt tiêu nhau' },
          { id: 'C', label: 'Vì CO₂ là hợp chất ion' },
          { id: 'D', label: 'Vì nguyên tử O không hút electron' },
        ],
        correctOptionId: 'B',
        explanation:
          'Phân tử CO₂ có cấu trúc thẳng O=C=O (góc 180°), hai vector lưỡng cực của hai liên kết C=O bằng nhau về độ lớn và ngược chiều nên triệt tiêu nhau.',
      },
    ],
  },
  {
    id: 'reaction_rate',
    number: '06',
    title: 'Các yếu tố ảnh hưởng đến tốc độ phản ứng',
    grade_id: 10,
    topic: 'Động hóa học (CaCO₃ + HCl)',
    short_desc:
      'Điều chỉnh nồng độ HCl, nhiệt độ, diện tích tiếp xúc của CaCO₃ và chất xúc tác để quan sát sự thay đổi tốc độ thoát khí CO₂ theo thời gian.',
    approximation_note:
      'Đây là mô hình minh họa giáo dục THPT (giả định hệ số nhiệt độ van ’t Hoff Q₁₀ = 2, động học bậc 1 đơn giản hóa và hệ số xúc tác minh họa tác dụng hạ năng lượng hoạt hóa Ea); không thay thế số liệu thực nghiệm cụ thể.',
    prediction_prompt:
      'Khi nghiền nhỏ đá vôi CaCO₃ từ dạng cục sang dạng bột mịn và tăng nhiệt độ thêm 10 °C, tổng thể tích khí CO₂ cực đại cuối cùng có tăng thêm hay chỉ đạt được nhanh hơn?',
    equation_tex: '\\ce{CaCO3(s) + 2HCl(aq) -> CaCl2(aq) + CO2(g) ^ + H2O(l)}',
    scientific_points: [
      'Tăng nồng độ chất phản ứng hoặc tăng diện tích tiếp xúc bề mặt (nghiền nhỏ chất rắn) làm tăng tần số va chạm hiệu quả giữa các hạt.',
      'Theo quy tắc gần đúng van ’t Hoff ($Q_{10} = 2$), mỗi khi tăng nhiệt độ thêm $10\\ ^\\circ\\text{C}$, tốc độ phản ứng tăng khoảng 2 lần.',
      'Chất xúc tác giúp hạ năng lượng hoạt hóa $E_a$ để phản ứng đạt lượng sản phẩm cực đại nhanh hơn nhưng **không** làm thay đổi tổng lượng sản phẩm $\\ce{CO2}$ tạo thành nếu lượng chất ban đầu không đổi.',
    ],
    check_questions: [
      {
        id: 'rate_q1',
        prompt: 'Trong mô hình Q₁₀ = 2, nếu giữ nguyên các yếu tố khác và tăng nhiệt độ từ 20 °C lên 40 °C thì tốc độ phản ứng tăng gấp bao nhiêu lần?',
        options: [
          { id: 'A', label: '2 lần' },
          { id: 'B', label: '4 lần' },
          { id: 'C', label: '8 lần' },
          { id: 'D', label: '20 lần' },
        ],
        correctOptionId: 'B',
        explanation:
          'Hệ số nhiệt độ = 2^((40 - 20)/10) = 2² = 4 lần.',
      },
      {
        id: 'rate_q2',
        prompt: 'Khi nghiền nhỏ cùng một khối lượng CaCO₃ từ dạng cục thành dạng bột rồi cho tác dụng với HCl dư, nhận xét nào đúng?',
        options: [
          { id: 'A', label: 'Tốc độ thoát khí CO₂ nhanh hơn nhưng tổng thể tích CO₂ cuối cùng không đổi' },
          { id: 'B', label: 'Tổng thể tích CO₂ cuối cùng tăng gấp 4,5 lần' },
          { id: 'C', label: 'Tốc độ phản ứng giảm do bột khó tiếp xúc hơn' },
          { id: 'D', label: 'Thời gian bán phản ứng tăng lên' },
        ],
        correctOptionId: 'A',
        explanation:
          'Tăng diện tích bề mặt chỉ làm tăng tốc độ phản ứng (giảm thời gian đạt cân bằng/kết thúc), không làm thay đổi số mol CaCO₃ ban đầu nên tổng thể tích CO₂ cuối cùng vẫn như nhau.',
      },
    ],
  },
] as const;

export const LAB_SIMULATION_MAP: Readonly<Record<LabSimulationId, LabSimulationMeta>> =
  Object.fromEntries(LAB_SIMULATIONS.map((sim) => [sim.id, sim])) as Record<
    LabSimulationId,
    LabSimulationMeta
  >;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

// -----------------------------------------------------------------------------
// Shared scientifically accurate Universal Indicator color spectrum (pH 0..14)
// -----------------------------------------------------------------------------

interface UniversalBand {
  maxPh: number;
  hex: string;
  colorNameVi: string;
}

const UNIVERSAL_SPECTRUM: readonly UniversalBand[] = [
  { maxPh: 1.5, hex: '#D92626', colorNameVi: 'Đỏ đậm' },
  { maxPh: 2.5, hex: '#EA4335', colorNameVi: 'Đỏ cam' },
  { maxPh: 3.5, hex: '#F97316', colorNameVi: 'Cam' },
  { maxPh: 4.5, hex: '#F59E0B', colorNameVi: 'Cam vàng' },
  { maxPh: 5.5, hex: '#EAB308', colorNameVi: 'Vàng' },
  { maxPh: 6.5, hex: '#84CC16', colorNameVi: 'Vàng lục' },
  { maxPh: 7.5, hex: '#22C55E', colorNameVi: 'Xanh lục' },
  { maxPh: 8.5, hex: '#10B981', colorNameVi: 'Xanh lục lam' },
  { maxPh: 9.5, hex: '#06B6D4', colorNameVi: 'Xanh lam nhạt' },
  { maxPh: 10.5, hex: '#2563EB', colorNameVi: 'Xanh dương' },
  { maxPh: 11.5, hex: '#4F46E5', colorNameVi: 'Xanh chàm' },
  { maxPh: 12.5, hex: '#7C3AED', colorNameVi: 'Tím lam' },
  { maxPh: 14.01, hex: '#6B21A8', colorNameVi: 'Tím đậm' },
];

export function getUniversalIndicatorColor(ph: number): { hex: string; colorNameVi: string } {
  const clamped = clamp(ph, 0, 14);
  for (const band of UNIVERSAL_SPECTRUM) {
    if (clamped < band.maxPh) {
      return { hex: band.hex, colorNameVi: band.colorNameVi };
    }
  }
  const last = UNIVERSAL_SPECTRUM[UNIVERSAL_SPECTRUM.length - 1]!;
  return { hex: last.hex, colorNameVi: last.colorNameVi };
}

// -----------------------------------------------------------------------------
// Simulation 01: pH Scale
// -----------------------------------------------------------------------------

export type PhEnvironmentLabel =
  | 'Acid mạnh'
  | 'Acid yếu'
  | 'Trung tính'
  | 'Base yếu'
  | 'Base mạnh';

export interface PhSolutionPreset {
  id: string;
  label: string;
  ph: number;
  formulaTex: string;
  note: string;
}

export const PH_SOLUTION_PRESETS: readonly PhSolutionPreset[] = [
  {
    id: 'hcl_01m',
    label: 'HCl 0,1 M',
    ph: 1.0,
    formulaTex: '\\ce{HCl}',
    note: 'Acid mạnh phân li hoàn toàn trong nước',
  },
  {
    id: 'vinegar',
    label: 'Giấm ăn',
    ph: 2.9,
    formulaTex: '\\ce{CH3COOH}',
    note: 'Dung dịch acetic acid loãng (~4–5%)',
  },
  {
    id: 'pure_water',
    label: 'Nước tinh khiết',
    ph: 7.0,
    formulaTex: '\\ce{H2O}',
    note: 'Trung tính tại 25 °C ([H+] = [OH-] = 10⁻⁷ M)',
  },
  {
    id: 'baking_soda',
    label: 'Baking soda',
    ph: 8.3,
    formulaTex: '\\ce{NaHCO3}',
    note: 'Dung dịch muối có tính base yếu',
  },
  {
    id: 'naoh_01m',
    label: 'NaOH 0,1 M',
    ph: 13.0,
    formulaTex: '\\ce{NaOH}',
    note: 'Base mạnh phân li hoàn toàn trong nước',
  },
] as const;

export interface PhScaleResult {
  ph: number;
  poh: number;
  hPlus: number;
  ohMinus: number;
  environment: PhEnvironmentLabel;
  indicatorHex: string;
  indicatorColorNameVi: string;
  presets: readonly PhSolutionPreset[];
  approximationNote: string;
}

export function computePhScale(ph: number): PhScaleResult {
  const safePh = Number.isFinite(ph) ? clamp(ph, 0, 14) : 7;
  const normalizedPh = roundTo(safePh, 4);
  const poh = roundTo(14 - normalizedPh, 4);
  const hPlus = 10 ** -normalizedPh;
  const ohMinus = 10 ** -(14 - normalizedPh);

  let environment: PhEnvironmentLabel;
  if (Math.abs(normalizedPh - 7) < 0.05) {
    environment = 'Trung tính';
  } else if (normalizedPh < 3) {
    environment = 'Acid mạnh';
  } else if (normalizedPh < 7) {
    environment = 'Acid yếu';
  } else if (normalizedPh <= 11) {
    environment = 'Base yếu';
  } else {
    environment = 'Base mạnh';
  }

  const { hex, colorNameVi } = getUniversalIndicatorColor(normalizedPh);

  return {
    ph: normalizedPh,
    poh,
    hPlus,
    ohMinus,
    environment,
    indicatorHex: hex,
    indicatorColorNameVi: colorNameVi,
    presets: PH_SOLUTION_PRESETS,
    approximationNote:
      'Tính theo dung dịch nước loãng ở 25 °C (Kw = 1,0 × 10⁻¹⁴, pH + pOH = 14).',
  };
}

// -----------------------------------------------------------------------------
// Simulation 02: Indicator Colors
// -----------------------------------------------------------------------------

export type IndicatorId = 'litmus' | 'phenolphthalein' | 'methyl_orange' | 'universal';

export interface IndicatorInfo {
  id: IndicatorId;
  nameVi: string;
  rangeLabel: string;
}

export const INDICATOR_OPTIONS: readonly IndicatorInfo[] = [
  { id: 'litmus', nameVi: 'Quỳ tím', rangeLabel: 'Đỏ (< 5,0) · Tím (5,0–8,0) · Xanh (> 8,0)' },
  {
    id: 'phenolphthalein',
    nameVi: 'Phenolphthalein',
    rangeLabel: 'Không màu (< 8,2) · Hồng nhạt (8,2–10,0) · Hồng đậm (> 10,0)',
  },
  {
    id: 'methyl_orange',
    nameVi: 'Methyl da cam',
    rangeLabel: 'Đỏ (< 3,1) · Da cam (3,1–4,4) · Vàng (> 4,4)',
  },
  {
    id: 'universal',
    nameVi: 'Chỉ thị vạn năng',
    rangeLabel: 'Toàn dải quang phổ pH 0 – 14',
  },
] as const;

export interface IndicatorColorResult {
  ph: number;
  indicator: IndicatorId;
  indicatorNameVi: string;
  hex: string;
  colorNameVi: string;
  isColorless: boolean;
  transitionNote: string;
}

export function computeIndicatorColor(ph: number, indicator: IndicatorId): IndicatorColorResult {
  const safePh = Number.isFinite(ph) ? roundTo(clamp(ph, 0, 14), 2) : 7;

  if (indicator === 'litmus') {
    if (safePh < 5) {
      return {
        ph: safePh,
        indicator,
        indicatorNameVi: 'Quỳ tím',
        hex: '#DC2626',
        colorNameVi: 'Đỏ',
        isColorless: false,
        transitionNote: 'pH < 5,0: Quỳ tím chuyển sang màu đỏ (môi trường acid).',
      };
    }
    if (safePh <= 8) {
      return {
        ph: safePh,
        indicator,
        indicatorNameVi: 'Quỳ tím',
        hex: '#7E22CE',
        colorNameVi: 'Tím',
        isColorless: false,
        transitionNote: '5,0 ≤ pH ≤ 8,0: Quỳ tím giữ màu tím trung gian.',
      };
    }
    return {
      ph: safePh,
      indicator,
      indicatorNameVi: 'Quỳ tím',
      hex: '#2563EB',
      colorNameVi: 'Xanh dương',
      isColorless: false,
      transitionNote: 'pH > 8,0: Quỳ tím chuyển sang màu xanh dương (môi trường base).',
    };
  }

  if (indicator === 'phenolphthalein') {
    if (safePh < 8.2) {
      return {
        ph: safePh,
        indicator,
        indicatorNameVi: 'Phenolphthalein',
        hex: '#F1F5F9',
        colorNameVi: 'Không màu',
        isColorless: true,
        transitionNote: 'pH < 8,2: Phenolphthalein không màu (acid, trung tính hoặc base rất yếu).',
      };
    }
    if (safePh <= 10.0) {
      return {
        ph: safePh,
        indicator,
        indicatorNameVi: 'Phenolphthalein',
        hex: '#F472B6',
        colorNameVi: 'Hồng nhạt',
        isColorless: false,
        transitionNote: '8,2 ≤ pH ≤ 10,0: Khoảng chuyển màu sang hồng nhạt.',
      };
    }
    return {
      ph: safePh,
      indicator,
      indicatorNameVi: 'Phenolphthalein',
      hex: '#DB2777',
      colorNameVi: 'Hồng cánh sen đậm',
      isColorless: false,
      transitionNote: 'pH > 10,0: Phenolphthalein chuyển màu hồng cánh sen đậm (môi trường base).',
    };
  }

  if (indicator === 'methyl_orange') {
    if (safePh < 3.1) {
      return {
        ph: safePh,
        indicator,
        indicatorNameVi: 'Methyl da cam',
        hex: '#DC2626',
        colorNameVi: 'Đỏ',
        isColorless: false,
        transitionNote: 'pH < 3,1: Methyl da cam chuyển màu đỏ (môi trường acid mạnh).',
      };
    }
    if (safePh <= 4.4) {
      return {
        ph: safePh,
        indicator,
        indicatorNameVi: 'Methyl da cam',
        hex: '#F97316',
        colorNameVi: 'Da cam',
        isColorless: false,
        transitionNote: '3,1 ≤ pH ≤ 4,4: Khoảng chuyển màu da cam của methyl da cam.',
      };
    }
    return {
      ph: safePh,
      indicator,
      indicatorNameVi: 'Methyl da cam',
      hex: '#EAB308',
      colorNameVi: 'Vàng',
      isColorless: false,
      transitionNote: 'pH > 4,4: Methyl da cam chuyển sang màu vàng.',
    };
  }

  const universal = getUniversalIndicatorColor(safePh);
  return {
    ph: safePh,
    indicator: 'universal',
    indicatorNameVi: 'Chỉ thị vạn năng',
    hex: universal.hex,
    colorNameVi: universal.colorNameVi,
    isColorless: false,
    transitionNote: `pH = ${safePh.toFixed(1)}: Chỉ thị vạn năng hiển thị màu ${universal.colorNameVi.toLowerCase()} trên thang 0–14.`,
  };
}

// -----------------------------------------------------------------------------
// Simulation 03: Strong Acid (HCl) + Strong Base (NaOH) Neutralization
// -----------------------------------------------------------------------------

export interface NeutralizationInput {
  acidConcM: number;
  acidVolMl: number;
  baseConcM: number;
  baseVolMl: number;
}

export type ExcessSpecies = 'acid' | 'base' | 'equivalence';

export interface NeutralizationResult {
  acidConcM: number;
  acidVolMl: number;
  baseConcM: number;
  baseVolMl: number;
  totalVolMl: number;
  nAcidMmol: number;
  nBaseMmol: number;
  vEqMl: number;
  excessSpecies: ExcessSpecies;
  excessSpeciesLabelVi: string;
  excessMmol: number;
  ph: number;
  hPlus: number;
  ohMinus: number;
  phenolphthalein: IndicatorColorResult;
  equationTex: string;
}

export interface TitrationCurvePoint {
  vBaseMl: number;
  ph: number;
}

const KW_25C = 1e-14;

export function computeNeutralization(input: NeutralizationInput): NeutralizationResult {
  const acidConcM = clamp(input.acidConcM, 0.001, 2.0);
  const acidVolMl = clamp(input.acidVolMl, 1, 200);
  const baseConcM = clamp(input.baseConcM, 0.001, 2.0);
  const baseVolMl = clamp(input.baseVolMl, 0, 300);

  const nAcidMmol = acidConcM * acidVolMl;
  const nBaseMmol = baseConcM * baseVolMl;
  const totalVolMl = acidVolMl + baseVolMl;
  const vEqMl = nAcidMmol / baseConcM;

  const diffMmol = nAcidMmol - nBaseMmol;
  const eqTolerance = 1e-12 * Math.max(nAcidMmol, nBaseMmol, 1);

  let excessSpecies: ExcessSpecies;
  let excessSpeciesLabelVi: string;
  let excessMmol: number;
  let hPlus: number;
  let ohMinus: number;
  let ph: number;

  if (Math.abs(diffMmol) <= eqTolerance) {
    excessSpecies = 'equivalence';
    excessSpeciesLabelVi = 'Điểm tương đương (trung hòa hoàn toàn)';
    excessMmol = 0;
    hPlus = 1e-7;
    ohMinus = 1e-7;
    ph = 7.0;
  } else if (diffMmol > 0) {
    excessSpecies = 'acid';
    excessSpeciesLabelVi = 'Dư acid HCl';
    excessMmol = diffMmol;
    const delta = diffMmol / totalVolMl; // mmol / mL === mol / L
    hPlus = (delta + Math.sqrt(delta * delta + 4 * KW_25C)) / 2;
    ohMinus = KW_25C / hPlus;
    ph = -Math.log10(hPlus);
  } else {
    excessSpecies = 'base';
    excessSpeciesLabelVi = 'Dư base NaOH';
    excessMmol = -diffMmol;
    const delta = (-diffMmol) / totalVolMl;
    ohMinus = (delta + Math.sqrt(delta * delta + 4 * KW_25C)) / 2;
    hPlus = KW_25C / ohMinus;
    ph = 14 + Math.log10(ohMinus);
  }

  const roundedPh = roundTo(ph, 4);
  const phenolphthalein = computeIndicatorColor(roundedPh, 'phenolphthalein');

  return {
    acidConcM,
    acidVolMl,
    baseConcM,
    baseVolMl,
    totalVolMl: roundTo(totalVolMl, 3),
    nAcidMmol: roundTo(nAcidMmol, 4),
    nBaseMmol: roundTo(nBaseMmol, 4),
    vEqMl: roundTo(vEqMl, 4),
    excessSpecies,
    excessSpeciesLabelVi,
    excessMmol: roundTo(excessMmol, 4),
    ph: roundedPh,
    hPlus,
    ohMinus,
    phenolphthalein,
    equationTex: '\\ce{HCl + NaOH -> NaCl + H2O}',
  };
}

export function generateTitrationCurve(
  acidConcM: number,
  acidVolMl: number,
  baseConcM: number,
  maxBaseVolMl: number,
): TitrationCurvePoint[] {
  const safeMax = clamp(maxBaseVolMl, 5, 300);
  const safeAcidConc = clamp(acidConcM, 0.001, 2.0);
  const safeAcidVol = clamp(acidVolMl, 1, 200);
  const safeBaseConc = clamp(baseConcM, 0.001, 2.0);
  const vEqMl = (safeAcidConc * safeAcidVol) / safeBaseConc;

  const volumes: number[] = [];
  const baseSteps = 44; // 45 uniform points >= 41
  for (let i = 0; i <= baseSteps; i += 1) {
    volumes.push((safeMax * i) / baseSteps);
  }

  // Add dense sampling around equivalence point so the vertical jump renders sharply
  const offsets = [-2, -1, -0.5, -0.2, -0.05, 0, 0.05, 0.2, 0.5, 1, 2];
  for (const offset of offsets) {
    const candidate = vEqMl + offset;
    if (candidate > 0 && candidate < safeMax) {
      volumes.push(candidate);
    }
  }

  volumes.sort((a, b) => a - b);

  // Deduplicate points within 1e-4 mL
  const deduped: number[] = [];
  for (const v of volumes) {
    if (deduped.length === 0 || Math.abs(v - deduped[deduped.length - 1]!) > 1e-4) {
      deduped.push(v);
    }
  }

  return deduped.map((vBaseMl) => {
    const res = computeNeutralization({
      acidConcM: safeAcidConc,
      acidVolMl: safeAcidVol,
      baseConcM: safeBaseConc,
      baseVolMl: vBaseMl,
    });
    return {
      vBaseMl: roundTo(vBaseMl, 3),
      ph: res.ph,
    };
  });
}

// -----------------------------------------------------------------------------
// Simulation 04: Atomic Structure (Z = 1..20)
// -----------------------------------------------------------------------------

interface First20Element {
  z: number;
  symbol: string;
  nameVi: string;
  commonNeutrons: number;
}

export const FIRST_20_ELEMENTS: readonly First20Element[] = [
  { z: 1, symbol: 'H', nameVi: 'Hydrogen (Hiđro)', commonNeutrons: 0 },
  { z: 2, symbol: 'He', nameVi: 'Helium (Heli)', commonNeutrons: 2 },
  { z: 3, symbol: 'Li', nameVi: 'Lithium (Liti)', commonNeutrons: 4 },
  { z: 4, symbol: 'Be', nameVi: 'Beryllium (Beri)', commonNeutrons: 5 },
  { z: 5, symbol: 'B', nameVi: 'Boron (Bo)', commonNeutrons: 6 },
  { z: 6, symbol: 'C', nameVi: 'Carbon (Cacbon)', commonNeutrons: 6 },
  { z: 7, symbol: 'N', nameVi: 'Nitrogen (Nitơ)', commonNeutrons: 7 },
  { z: 8, symbol: 'O', nameVi: 'Oxygen (Oxi)', commonNeutrons: 8 },
  { z: 9, symbol: 'F', nameVi: 'Fluorine (Flo)', commonNeutrons: 10 },
  { z: 10, symbol: 'Ne', nameVi: 'Neon', commonNeutrons: 10 },
  { z: 11, symbol: 'Na', nameVi: 'Sodium (Natri)', commonNeutrons: 12 },
  { z: 12, symbol: 'Mg', nameVi: 'Magnesium (Magie)', commonNeutrons: 12 },
  { z: 13, symbol: 'Al', nameVi: 'Aluminium (Nhôm)', commonNeutrons: 14 },
  { z: 14, symbol: 'Si', nameVi: 'Silicon (Silic)', commonNeutrons: 14 },
  { z: 15, symbol: 'P', nameVi: 'Phosphorus (Photpho)', commonNeutrons: 16 },
  { z: 16, symbol: 'S', nameVi: 'Sulfur (Lưu huỳnh)', commonNeutrons: 16 },
  { z: 17, symbol: 'Cl', nameVi: 'Chlorine (Clo)', commonNeutrons: 18 },
  { z: 18, symbol: 'Ar', nameVi: 'Argon', commonNeutrons: 22 },
  { z: 19, symbol: 'K', nameVi: 'Potassium (Kali)', commonNeutrons: 20 },
  { z: 20, symbol: 'Ca', nameVi: 'Calcium (Canxi)', commonNeutrons: 20 },
] as const;

export interface AtomicStructureInput {
  protons: number;
  neutrons: number;
  electrons: number;
}

export type ParticleClassification = 'Nguyên tử trung hòa' | 'Cation (+)' | 'Anion (-)';

export interface ShellDetail {
  name: 'K' | 'L' | 'M' | 'N';
  count: number;
  capacity: number;
}

export interface AtomicStructureResult {
  protons: number;
  neutrons: number;
  electrons: number;
  symbol: string;
  nameVi: string;
  massNumber: number;
  charge: number;
  ionFormula: string;
  ionFormulaTex: string;
  shells: number[];
  shellDetails: ShellDetail[];
  classification: ParticleClassification;
  isotopeNotation: string;
  isotopeTex: string;
}

const SHELL_NAMES = ['K', 'L', 'M', 'N'] as const;
const SHELL_CAPACITIES_Z20 = [2, 8, 8, 4] as const;

export function computeAtomicStructure(input: AtomicStructureInput): AtomicStructureResult {
  const protons = Math.round(clamp(input.protons, 1, 20));
  const neutrons = Math.round(clamp(input.neutrons, 0, 24));
  const electrons = Math.round(clamp(input.electrons, 0, 22));

  const element = FIRST_20_ELEMENTS[protons - 1]!;
  const massNumber = protons + neutrons;
  const charge = protons - electrons;

  let ionFormula = element.symbol;
  let ionFormulaTex = `\\ce{${element.symbol}}`;
  let classification: ParticleClassification = 'Nguyên tử trung hòa';

  if (charge > 0) {
    classification = 'Cation (+)';
    ionFormula = charge === 1 ? `${element.symbol}+` : `${element.symbol}${charge}+`;
    ionFormulaTex =
      charge === 1 ? `\\ce{${element.symbol}+}` : `\\ce{${element.symbol}^${charge}+}`;
  } else if (charge < 0) {
    classification = 'Anion (-)';
    const absCharge = Math.abs(charge);
    ionFormula = absCharge === 1 ? `${element.symbol}-` : `${element.symbol}${absCharge}-`;
    ionFormulaTex =
      absCharge === 1 ? `\\ce{${element.symbol}-}` : `\\ce{${element.symbol}^${absCharge}-}`;
  }

  let remaining = electrons;
  const shells: number[] = [];
  const shellDetails: ShellDetail[] = [];

  for (let i = 0; i < SHELL_CAPACITIES_Z20.length; i += 1) {
    const cap = SHELL_CAPACITIES_Z20[i]!;
    const count = Math.min(remaining, cap);
    if (count > 0) {
      shells.push(count);
      shellDetails.push({
        name: SHELL_NAMES[i]!,
        count,
        capacity: i === 3 ? 2 : cap,
      });
    }
    remaining -= count;
    if (remaining <= 0) break;
  }

  const isotopeNotation = `^{${massNumber}}_{${protons}}${element.symbol}`;
  const isotopeTex = `\\ce{^{${massNumber}}_{${protons}}${element.symbol}}`;

  return {
    protons,
    neutrons,
    electrons,
    symbol: element.symbol,
    nameVi: element.nameVi,
    massNumber,
    charge,
    ionFormula,
    ionFormulaTex,
    shells,
    shellDetails,
    classification,
    isotopeNotation,
    isotopeTex,
  };
}

// -----------------------------------------------------------------------------
// Simulation 05: Chemical Bonding & Electronegativity Difference
// -----------------------------------------------------------------------------

export const BONDING_PAIR_IDS = ['nacl', 'mgo', 'hcl', 'h2o', 'co2', 'nh3', 'ch4'] as const;
export type BondingPairId = (typeof BONDING_PAIR_IDS)[number];

export type BondTypeVi =
  | 'Cộng hóa trị không cực'
  | 'Cộng hóa trị phân cực'
  | 'Liên kết ion';

export type BondCategory = 'nonpolar_covalent' | 'polar_covalent' | 'ionic';

export interface BondingAtomSpec {
  symbol: string;
  nameVi: string;
  en: number;
  valenceElectrons: number;
}

export interface ChemicalBondingResult {
  id: BondingPairId;
  nameVi: string;
  formula: string;
  formulaTex: string;
  atomA: BondingAtomSpec;
  atomB: BondingAtomSpec;
  deltaEn: number;
  bondType: BondTypeVi;
  bondCategory: BondCategory;
  electronSummary: string;
  polarityNote: string;
  propertyNote: string;
  geometryLabel: string;
  bondNotation: string;
  isMolecularPolar: boolean;
}

interface CuratedBondingEntry {
  id: BondingPairId;
  nameVi: string;
  formula: string;
  formulaTex: string;
  atomA: BondingAtomSpec;
  atomB: BondingAtomSpec;
  electronSummary: string;
  polarityNote: string;
  propertyNote: string;
  geometryLabel: string;
  bondNotation: string;
  isMolecularPolar: boolean;
}

const CURATED_BONDING_PAIRS: Readonly<Record<BondingPairId, CuratedBondingEntry>> = {
  nacl: {
    id: 'nacl',
    nameVi: 'Sodium chloride (Muối ăn)',
    formula: 'NaCl',
    formulaTex: '\\ce{NaCl}',
    atomA: { symbol: 'Na', nameVi: 'Sodium', en: 0.93, valenceElectrons: 1 },
    atomB: { symbol: 'Cl', nameVi: 'Chlorine', en: 3.16, valenceElectrons: 7 },
    electronSummary:
      'Nguyên tử Na nhường hẳn 1 electron hóa trị cho Cl để tạo cation Na⁺ (2, 8) và anion Cl⁻ (2, 8, 8) đạt cấu hình bền vững khí hiếm.',
    polarityNote:
      'Hợp chất ion tồn tại ở dạng mạng tinh thể ion bền vững (không tạo phân tử rời rạc ở điều kiện thường).',
    propertyNote:
      'Chất rắn kết tinh nhiệt độ nóng chảy cao (801 °C), tan tốt trong nước và dẫn điện khi nóng chảy hoặc tan trong nước.',
    geometryLabel: 'Mạng tinh thể ion lập phương',
    bondNotation: 'Na⁺ ··· Cl⁻',
    isMolecularPolar: true,
  },
  mgo: {
    id: 'mgo',
    nameVi: 'Magnesium oxide',
    formula: 'MgO',
    formulaTex: '\\ce{MgO}',
    atomA: { symbol: 'Mg', nameVi: 'Magnesium', en: 1.31, valenceElectrons: 2 },
    atomB: { symbol: 'O', nameVi: 'Oxygen', en: 3.44, valenceElectrons: 6 },
    electronSummary:
      'Nguyên tử Mg nhường 2 electron hóa trị cho O tạo cation Mg²⁺ và anion O²⁻ hút nhau bằng lực tĩnh điện rất mạnh.',
    polarityNote:
      'Hợp chất ion có điện tích ion lớn (+2 / -2) nên lực hút tĩnh điện trong mạng tinh thể mạnh hơn nhiều so với NaCl.',
    propertyNote:
      'Chất rắn chịu lửa có nhiệt độ nóng chảy rất cao (~2852 °C), được dùng làm vật liệu chịu nhiệt trong công nghiệp.',
    geometryLabel: 'Mạng tinh thể ion bền vững',
    bondNotation: 'Mg²⁺ ··· O²⁻',
    isMolecularPolar: true,
  },
  hcl: {
    id: 'hcl',
    nameVi: 'Hydrogen chloride',
    formula: 'HCl',
    formulaTex: '\\ce{HCl}',
    atomA: { symbol: 'H', nameVi: 'Hydrogen', en: 2.2, valenceElectrons: 1 },
    atomB: { symbol: 'Cl', nameVi: 'Chlorine', en: 3.16, valenceElectrons: 7 },
    electronSummary:
      'H và Cl góp chung 1 cặp electron tạo liên kết đơn H–Cl; cặp electron dùng chung bị lệch mạnh về phía Cl (χ = 3,16).',
    polarityNote:
      'Phân tử phân cực rõ rệt với đầu δ+ ở nguyên tử H và đầu δ- ở nguyên tử Cl.',
    propertyNote:
      'Khí không màu, tan rất mạnh trong nước tạo dung dịch hydrochloric acid dẫn điện tốt.',
    geometryLabel: 'Đường thẳng (2 nguyên tử)',
    bondNotation: 'H(δ⁺) — Cl(δ⁻)',
    isMolecularPolar: true,
  },
  h2o: {
    id: 'h2o',
    nameVi: 'Nước',
    formula: 'H₂O',
    formulaTex: '\\ce{H2O}',
    atomA: { symbol: 'H', nameVi: 'Hydrogen', en: 2.2, valenceElectrons: 1 },
    atomB: { symbol: 'O', nameVi: 'Oxygen', en: 3.44, valenceElectrons: 6 },
    electronSummary:
      'Nguyên tử O góp chung với mỗi nguyên tử H một cặp electron (còn 2 cặp electron chưa liên kết trên O đẩy hai liên kết O–H khép góc 104,5°).',
    polarityNote:
      'Phân tử phân cực mạnh vì hai liên kết O–H phân cực và tạo góc 104,5° nên không triệt tiêu nhau.',
    propertyNote:
      'Tạo liên kết hydrogen giữa các phân tử, dẫn đến nhiệt độ sôi cao bất thường (100 °C) và khả năng hòa tan tốt các chất phân cực/ion.',
    geometryLabel: 'Dạng góc (104,5°)',
    bondNotation: 'H(δ⁺) — O(δ⁻) — H(δ⁺)',
    isMolecularPolar: true,
  },
  co2: {
    id: 'co2',
    nameVi: 'Carbon dioxide',
    formula: 'CO₂',
    formulaTex: '\\ce{CO2}',
    atomA: { symbol: 'C', nameVi: 'Carbon', en: 2.55, valenceElectrons: 4 },
    atomB: { symbol: 'O', nameVi: 'Oxygen', en: 3.44, valenceElectrons: 6 },
    electronSummary:
      'Nguyên tử C trung tâm góp chung với mỗi nguyên tử O hai cặp electron tạo hai liên kết đôi O=C=O; mỗi liên kết C=O đều phân cực về phía O.',
    polarityNote:
      'Phân tử không phân cực! Do cấu trúc thẳng đối xứng (góc 180°), hai vector lưỡng cực ngược chiều triệt tiêu hoàn toàn.',
    propertyNote:
      'Chất khí ở điều kiện thường, ít tan trong nước hơn các khí phân cực mạnh như HCl hay NH₃.',
    geometryLabel: 'Dạng thẳng đối xứng (180°)',
    bondNotation: 'O(δ⁻) = C(δ⁺) = O(δ⁻)',
    isMolecularPolar: false,
  },
  nh3: {
    id: 'nh3',
    nameVi: 'Ammonia',
    formula: 'NH₃',
    formulaTex: '\\ce{NH3}',
    atomA: { symbol: 'N', nameVi: 'Nitrogen', en: 3.04, valenceElectrons: 5 },
    atomB: { symbol: 'H', nameVi: 'Hydrogen', en: 2.2, valenceElectrons: 1 },
    electronSummary:
      'Nguyên tử N góp chung 3 cặp electron với 3 nguyên tử H và còn 1 cặp electron tự do, đẩy phân tử thành hình chóp tam giác (~107°).',
    polarityNote:
      'Phân tử phân cực về phía nguyên tử N do cấu trúc chóp không đối xứng phẳng.',
    propertyNote:
      'Khí mùi khai, tan rất tốt trong nước nhờ tạo được liên kết hydrogen với nước và thể hiện tính base yếu.',
    geometryLabel: 'Chóp tam giác (~107°)',
    bondNotation: 'N(δ⁻) — 3 H(δ⁺)',
    isMolecularPolar: true,
  },
  ch4: {
    id: 'ch4',
    nameVi: 'Methane',
    formula: 'CH₄',
    formulaTex: '\\ce{CH4}',
    atomA: { symbol: 'C', nameVi: 'Carbon', en: 2.55, valenceElectrons: 4 },
    atomB: { symbol: 'H', nameVi: 'Hydrogen', en: 2.2, valenceElectrons: 1 },
    electronSummary:
      'Nguyên tử C góp chung 4 cặp electron với 4 nguyên tử H tạo 4 liên kết đơn C–H phân bố đối xứng theo hình tứ diện đều.',
    polarityNote:
      'Phân tử không phân cực cả về độ chênh lệch độ âm điện nhỏ (Δχ = 0,35) lẫn tính đối xứng tứ diện đều (109,5°).',
    propertyNote:
      'Khí không màu, hầu như không tan trong nước nhưng tan tốt trong dung môi hữu cơ không phân cực.',
    geometryLabel: 'Tứ diện đều (109,5°)',
    bondNotation: 'C — 4 H (đối xứng)',
    isMolecularPolar: false,
  },
};

export function classifyBondByDeltaEn(deltaEn: number): {
  bondType: BondTypeVi;
  bondCategory: BondCategory;
} {
  if (deltaEn >= 1.7) {
    return { bondType: 'Liên kết ion', bondCategory: 'ionic' };
  }
  if (deltaEn >= 0.4) {
    return { bondType: 'Cộng hóa trị phân cực', bondCategory: 'polar_covalent' };
  }
  return { bondType: 'Cộng hóa trị không cực', bondCategory: 'nonpolar_covalent' };
}

export function computeChemicalBonding(pairId: BondingPairId): ChemicalBondingResult {
  const entry = CURATED_BONDING_PAIRS[pairId];
  const deltaEn = roundTo(Math.abs(entry.atomA.en - entry.atomB.en), 2);
  const { bondType, bondCategory } = classifyBondByDeltaEn(deltaEn);

  return {
    ...entry,
    deltaEn,
    bondType,
    bondCategory,
  };
}

// -----------------------------------------------------------------------------
// Simulation 06: Reaction Rate (Illustrative THPT model for CaCO3 + 2HCl)
// -----------------------------------------------------------------------------

export type SurfaceAreaKind = 'chunk' | 'granule' | 'powder';

export interface ReactionRateInput {
  concM: number;
  tempC: number;
  surfaceArea: SurfaceAreaKind;
  hasCatalyst: boolean;
}

export interface ReactionRatePoint {
  timeSec: number;
  volumeMl: number;
}

export interface ReactionRateResult {
  concM: number;
  tempC: number;
  surfaceArea: SurfaceAreaKind;
  surfaceAreaLabelVi: string;
  hasCatalyst: boolean;
  concFactor: number;
  tempFactor: number;
  surfaceFactor: number;
  catalystFactor: number;
  vRel: number;
  rateConstantK: number;
  tHalfSec: number;
  vMaxMl: number;
  curvePoints: ReactionRatePoint[];
  equationTex: string;
  modelNote: string;
}

const SURFACE_FACTORS: Record<SurfaceAreaKind, { factor: number; labelVi: string }> = {
  chunk: { factor: 1.0, labelVi: 'Đá vôi dạng cục (diện tích nhỏ)' },
  granule: { factor: 2.2, labelVi: 'Đá vôi dạng hạt nhỏ (diện tích trung bình)' },
  powder: { factor: 4.5, labelVi: 'Đá vôi dạng bột mịn (diện tích lớn)' },
};

const BASELINE_K_PER_SEC = 0.025;
const ILLUSTRATIVE_VMAX_ML = 100;

export function computeReactionRate(input: ReactionRateInput): ReactionRateResult {
  const concM = roundTo(clamp(input.concM, 0.2, 3.0), 2);
  const tempC = roundTo(clamp(input.tempC, 10, 60), 1);
  const surfaceInfo = SURFACE_FACTORS[input.surfaceArea];
  const hasCatalyst = Boolean(input.hasCatalyst);

  const concFactor = concM / 1.0;
  const tempFactor = 2 ** ((tempC - 20) / 10);
  const surfaceFactor = surfaceInfo.factor;
  const catalystFactor = hasCatalyst ? 2.5 : 1.0;

  const vRel = concFactor * tempFactor * surfaceFactor * catalystFactor;
  const rateConstantK = BASELINE_K_PER_SEC * vRel;
  const tHalfSec = Math.LN2 / rateConstantK;

  const curvePoints: ReactionRatePoint[] = [];
  const totalTimeSec = 120;
  const stepSec = 3;
  for (let t = 0; t <= totalTimeSec; t += stepSec) {
    const volumeMl = ILLUSTRATIVE_VMAX_ML * (1 - Math.exp(-rateConstantK * t));
    curvePoints.push({
      timeSec: t,
      volumeMl: roundTo(volumeMl, 2),
    });
  }

  return {
    concM,
    tempC,
    surfaceArea: input.surfaceArea,
    surfaceAreaLabelVi: surfaceInfo.labelVi,
    hasCatalyst,
    concFactor: roundTo(concFactor, 4),
    tempFactor: roundTo(tempFactor, 4),
    surfaceFactor,
    catalystFactor,
    vRel: roundTo(vRel, 4),
    rateConstantK: roundTo(rateConstantK, 6),
    tHalfSec: roundTo(tHalfSec, 2),
    vMaxMl: ILLUSTRATIVE_VMAX_ML,
    curvePoints,
    equationTex: '\\ce{CaCO3(s) + 2HCl(aq) -> CaCl2(aq) + CO2(g) ^ + H2O(l)}',
    modelNote:
      'Mô hình minh họa THPT (quy tắc van ’t Hoff Q₁₀ = 2, động học bậc 1 đơn giản hóa V(t) = Vmax(1 − e⁻ᵏᵗ) và hệ số xúc tác minh họa tác dụng giảm năng lượng hoạt hóa Ea).',
  };
}
