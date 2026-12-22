export type FormulaGradeId = 10 | 11 | 12;

export interface FormulaSymbol {
  symbol: string;
  meaning: string;
  unit: string;
}

export interface ChemistryFormula {
  id: string;
  grade_id: FormulaGradeId;
  topic: string;
  title: string;
  formula_latex: string;
  symbols: FormulaSymbol[];
  conditions: string;
  example_md: string;
  search_keywords: string[];
}

export interface FormulaFilterOptions {
  grade?: FormulaGradeId | 'all';
  topic?: string;
  query?: string;
  savedIds?: ReadonlySet<string> | readonly string[];
  onlySaved?: boolean;
}

export const FORMULA_ID_REGEX = /^[a-z0-9-]{2,80}$/;

export const CHEMISTRY_FORMULAS: readonly ChemistryFormula[] = [
  // ===================== HÓA HỌC 10 =====================
  {
    id: 'so-mol-theo-khoi-luong',
    grade_id: 10,
    topic: 'Tính toán hóa học cơ bản',
    title: 'Số mol theo khối lượng',
    formula_latex: String.raw`n = \frac{m}{M}`,
    symbols: [
      { symbol: 'n', meaning: 'Số mol chất', unit: 'mol' },
      { symbol: 'm', meaning: 'Khối lượng chất', unit: 'g' },
      { symbol: 'M', meaning: 'Khối lượng mol phân tử hoặc nguyên tử', unit: 'g/mol' },
    ],
    conditions:
      'Áp dụng cho mọi chất tinh khiết ở thể rắn, lỏng hoặc khí khi biết khối lượng $m$ và khối lượng mol $M$.',
    example_md: [
      '**Ví dụ:** Tính số mol có trong $11{,}7\\text{ g}$ muối ăn $\\ce{NaCl}$ (biết $M_{\\ce{Na}} = 23$, $M_{\\ce{Cl}} = 35{,}5$).',
      '',
      '- Khối lượng mol: $M_{\\ce{NaCl}} = 23 + 35{,}5 = 58{,}5\\text{ g/mol}$.',
      '- Số mol $\\ce{NaCl}$:',
      '$$n_{\\ce{NaCl}} = \\frac{11{,}7}{58{,}5} = 0{,}2\\text{ mol}$$',
    ].join('\n'),
    search_keywords: ['mol', 'khoi luong', 'phan tu khoi', 'tinh so mol', 'm chia M'],
  },
  {
    id: 'the-tich-khi-dkc',
    grade_id: 10,
    topic: 'Tính toán hóa học cơ bản',
    title: 'Thể tích khí ở điều kiện chuẩn (đkc)',
    formula_latex: String.raw`V = 24{,}79 \cdot n`,
    symbols: [
      { symbol: 'V', meaning: 'Thể tích chất khí ở điều kiện chuẩn', unit: 'L' },
      { symbol: 'n', meaning: 'Số mol chất khí', unit: 'mol' },
      { symbol: '24{,}79', meaning: 'Thể tích mol chất khí ở 25 °C và 1 bar', unit: 'L/mol' },
    ],
    conditions:
      'Áp dụng cho chất khí lý tưởng ở điều kiện chuẩn (đkc) theo chương trình GDPT 2018: nhiệt độ $25\\,^\\circ\\text{C}$ ($298{,}15\\text{ K}$) và áp suất $1\\text{ bar}$.',
    example_md: [
      '**Ví dụ:** Cho $0{,}25\\text{ mol}$ khí $\\ce{CO2}$ ở điều kiện chuẩn ($25\\,^\\circ\\text{C}$, $1\\text{ bar}$). Tính thể tích khí chiếm chỗ.',
      '',
      '$$V_{\\ce{CO2}} = 24{,}79 \\times 0{,}25 = 6{,}1975\\text{ L} \\approx 6{,}20\\text{ L}$$',
    ].join('\n'),
    search_keywords: ['the tich khi', 'dieu kien chuan', 'dkc', '24.79', '25 do C', '1 bar'],
  },
  {
    id: 'nong-do-mol',
    grade_id: 10,
    topic: 'Dung dịch & nồng độ',
    title: 'Nồng độ mol của dung dịch',
    formula_latex: String.raw`C_M = \frac{n}{V}`,
    symbols: [
      { symbol: 'C_M', meaning: 'Nồng độ mol của dung dịch', unit: 'mol/L (M)' },
      { symbol: 'n', meaning: 'Số mol chất tan trong dung dịch', unit: 'mol' },
      { symbol: 'V', meaning: 'Thể tích toàn bộ dung dịch', unit: 'L' },
    ],
    conditions:
      'Thể tích $V$ phải đổi sang đơn vị lít ($1\\text{ L} = 1000\\text{ mL}$) và là thể tích dung dịch sau pha trộn, không phải thể tích dung môi.',
    example_md: [
      '**Ví dụ:** Hòa tan $0{,}15\\text{ mol}$ $\\ce{H2SO4}$ vào nước thu được $300\\text{ mL}$ dung dịch. Tính nồng độ mol của dung dịch.',
      '',
      '- Đổi thể tích: $V = 300\\text{ mL} = 0{,}3\\text{ L}$.',
      '$$C_M = \\frac{0{,}15}{0{,}3} = 0{,}5\\text{ M}$$',
    ].join('\n'),
    search_keywords: ['nong do mol', 'dung dich', 'CM', 'mol tren lit', 'pha che'],
  },
  {
    id: 'bien-thien-enthalpy-chuan',
    grade_id: 10,
    topic: 'Năng lượng hóa học',
    title: 'Biến thiên enthalpy chuẩn theo nhiệt tạo thành',
    formula_latex: String.raw`\Delta_r H^\circ_{298} = \sum \Delta_f H^\circ_{298}(\text{sp}) - \sum \Delta_f H^\circ_{298}(\text{cđ})`,
    symbols: [
      {
        symbol: String.raw`\Delta_r H^\circ_{298}`,
        meaning: 'Biến thiên enthalpy chuẩn của phản ứng ở 298 K',
        unit: 'kJ',
      },
      {
        symbol: String.raw`\Delta_f H^\circ_{298}(\text{sp})`,
        meaning: 'Nhiệt tạo thành chuẩn của từng sản phẩm (nhân với hệ số tỉ lượng)',
        unit: 'kJ/mol',
      },
      {
        symbol: String.raw`\Delta_f H^\circ_{298}(\text{cđ})`,
        meaning: 'Nhiệt tạo thành chuẩn của từng chất đầu (nhân với hệ số tỉ lượng)',
        unit: 'kJ/mol',
      },
    ],
    conditions:
      'Nhiệt tạo thành chuẩn của đơn chất bền nhất ở điều kiện chuẩn bằng $0\\text{ kJ/mol}$. Phản ứng tỏa nhiệt khi $\\Delta_r H^\\circ_{298} < 0$, thu nhiệt khi $\\Delta_r H^\\circ_{298} > 0$.',
    example_md: [
      '**Ví dụ:** Tính $\\Delta_r H^\\circ_{298}$ của phản ứng đốt cháy methane: $\\ce{CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)}$.',
      '',
      'Cho $\\Delta_f H^\\circ_{298}$ (kJ/mol): $\\ce{CH4(g)} = -74{,}6$; $\\ce{CO2(g)} = -393{,}5$; $\\ce{H2O(l)} = -285{,}8$; $\\ce{O2(g)} = 0$.',
      '$$\\Delta_r H^\\circ_{298} = [(-393{,}5) + 2(-285{,}8)] - [(-74{,}6) + 2(0)] = -890{,}5\\text{ kJ}$$',
      'Vì $\\Delta_r H^\\circ_{298} < 0$ nên phản ứng tỏa nhiệt mạnh.',
    ].join('\n'),
    search_keywords: ['enthalpy', 'nhiet tao thanh', 'nhiet phan ung', 'toa nhiet', 'thu nhiet', 'delta H'],
  },
  {
    id: 'toc-do-phan-ung-tac-dung-khoi-luong',
    grade_id: 10,
    topic: 'Tốc độ phản ứng',
    title: 'Tốc độ trung bình & định luật tác dụng khối lượng',
    formula_latex: String.raw`\bar{v} = -\frac{\Delta C}{\Delta t},\quad v = k C_A^a C_B^b`,
    symbols: [
      { symbol: String.raw`\bar{v}`, meaning: 'Tốc độ trung bình tính theo chất tham gia', unit: 'mol/(L·s)' },
      { symbol: String.raw`\Delta C`, meaning: 'Độ biến thiên nồng độ mol ($C_2 - C_1$)', unit: 'mol/L' },
      { symbol: String.raw`\Delta t`, meaning: 'Khoảng thời gian xảy ra phản ứng', unit: 's' },
      { symbol: 'v', meaning: 'Tốc độ tức thời của phản ứng sơ cấp', unit: 'mol/(L·s)' },
      { symbol: 'k', meaning: 'Hằng số tốc độ phản ứng (phụ thuộc nhiệt độ)', unit: 'tùy bậc phản ứng' },
      { symbol: 'C_A, C_B', meaning: 'Nồng độ mol của các chất phản ứng $A, B$ có hệ số $a, b$', unit: 'mol/L' },
    ],
    conditions:
      'Biểu thức $v = k C_A^a C_B^b$ áp dụng cho phản ứng đơn giản (sơ cấp) ở nhiệt độ không đổi; chất rắn nguyên chất không xuất hiện trong biểu thức tốc độ.',
    example_md: [
      '**Ví dụ:** Xét phản ứng đơn giản $\\ce{2NO(g) + O2(g) -> 2NO2(g)}$ có biểu thức $v = k C_{\\ce{NO}}^2 C_{\\ce{O2}}$.',
      '',
      'Nếu giữ nguyên nồng độ $\\ce{O2}$ và tăng nồng độ $\\ce{NO}$ lên $2$ lần ở cùng nhiệt độ:',
      '$$\\frac{v_2}{v_1} = \\frac{k (2 C_{\\ce{NO}})^2 C_{\\ce{O2}}}{k C_{\\ce{NO}}^2 C_{\\ce{O2}}} = 2^2 = 4$$',
      'Tốc độ phản ứng tăng lên $4$ lần.',
    ].join('\n'),
    search_keywords: ['toc do phan ung', 'tac dung khoi luong', 'hang so toc do', 'toc do trung binh'],
  },

  // ===================== HÓA HỌC 11 =====================
  {
    id: 'hang-so-can-bang-kc',
    grade_id: 11,
    topic: 'Cân bằng hóa học',
    title: 'Hằng số cân bằng theo nồng độ',
    formula_latex: String.raw`K_c = \frac{[\text{C}]^c[\text{D}]^d}{[\text{A}]^a[\text{B}]^b}`,
    symbols: [
      { symbol: 'K_c', meaning: 'Hằng số cân bằng theo nồng độ mol', unit: 'không đơn vị (quy ước)' },
      {
        symbol: String.raw`[\text{A}], [\text{B}], [\text{C}], [\text{D}]`,
        meaning: 'Nồng độ mol các chất tại trạng thái cân bằng',
        unit: 'mol/L',
      },
      { symbol: 'a, b, c, d', meaning: 'Hệ số tỉ lượng trong phương trình thuận nghịch $aA + bB \\rightleftharpoons cC + dD$', unit: 'hệ số' },
    ],
    conditions:
      '$K_c$ chỉ phụ thuộc vào bản chất phản ứng và nhiệt độ, không phụ thuộc nồng độ ban đầu. Không đưa nồng độ chất rắn nguyên chất vào biểu thức $K_c$.',
    example_md: [
      '**Ví dụ:** Cho cân bằng $\\ce{H2(g) + I2(g) <=> 2HI(g)}$. Ở trạng thái cân bằng có $[\\ce{H2}] = 0{,}2\\text{ M}$, $[\\ce{I2}] = 0{,}2\\text{ M}$, $[\\ce{HI}] = 1{,}4\\text{ M}$.',
      '',
      '$$K_c = \\frac{[\\ce{HI}]^2}{[\\ce{H2}][\\ce{I2}]} = \\frac{1{,}4^2}{0{,}2 \\times 0{,}2} = 49$$',
    ].join('\n'),
    search_keywords: ['hang so can bang', 'Kc', 'can bang hoa hoc', 'thuan nghich', 'nong do can bang'],
  },
  {
    id: 'ph-dung-dich-nuoc',
    grade_id: 11,
    topic: 'Cân bằng trong dung dịch nước',
    title: 'pH và tích số ion của nước ở 25 °C',
    formula_latex: String.raw`\text{pH} = -\lg[\text{H}^+],\quad [\text{H}^+][\text{OH}^-] = 10^{-14}`,
    symbols: [
      { symbol: String.raw`\text{pH}`, meaning: 'Chỉ số đo độ acid – base của dung dịch', unit: 'không đơn vị' },
      { symbol: String.raw`[\text{H}^+]`, meaning: 'Nồng độ mol ion $\\ce{H+}$ trong dung dịch', unit: 'mol/L' },
      { symbol: String.raw`[\text{OH}^-]`, meaning: 'Nồng độ mol ion $\\ce{OH-}$ trong dung dịch', unit: 'mol/L' },
    ],
    conditions:
      'Áp dụng cho dung dịch nước loãng ở $25\\,^\\circ\\text{C}$ ($K_w = 10^{-14}$). Môi trường acid có $\\text{pH} < 7$, trung tính $\\text{pH} = 7$, base $\\text{pH} > 7$.',
    example_md: [
      '**Ví dụ:** Tính $\\text{pH}$ của dung dịch $\\ce{NaOH}$ $0{,}01\\text{ M}$ ở $25\\,^\\circ\\text{C}$.',
      '',
      '- $\\ce{NaOH}$ là base mạnh phân li hoàn toàn nên $[\\ce{OH-}] = 0{,}01 = 10^{-2}\\text{ M}$.',
      '- Suy ra $[\\ce{H+}] = \\frac{10^{-14}}{10^{-2}} = 10^{-12}\\text{ M}$.',
      '$$\\text{pH} = -\\lg(10^{-12}) = 12$$',
    ].join('\n'),
    search_keywords: ['pH', 'pOH', 'tich so ion cua nuoc', 'acid', 'base', 'Kw', 'nong do H+'],
  },
  {
    id: 'chuan-do-acid-base-manh',
    grade_id: 11,
    topic: 'Cân bằng trong dung dịch nước',
    title: 'Chuẩn độ acid mạnh – base mạnh',
    formula_latex: String.raw`C_a V_a = C_b V_b`,
    symbols: [
      { symbol: 'C_a', meaning: 'Nồng độ mol của dung dịch acid mạnh đơn chức', unit: 'mol/L' },
      { symbol: 'V_a', meaning: 'Thể tích dung dịch acid mạnh đã dùng', unit: 'mL hoặc L' },
      { symbol: 'C_b', meaning: 'Nồng độ mol của dung dịch base mạnh đơn chức', unit: 'mol/L' },
      { symbol: 'V_b', meaning: 'Thể tích dung dịch base mạnh tại điểm tương đương', unit: 'mL hoặc L' },
    ],
    conditions:
      'Áp dụng tại điểm tương đương cho acid mạnh đơn chức ($\\ce{HCl}, \\ce{HNO3}$) và base mạnh đơn chức ($\\ce{NaOH}, \\ce{KOH}$); $V_a$ và $V_b$ phải cùng đơn vị thể tích.',
    example_md: [
      '**Ví dụ:** Chuẩn độ $20{,}0\\text{ mL}$ dung dịch $\\ce{HCl}$ chưa biết nồng độ cần dùng vừa đủ $25{,}0\\text{ mL}$ dung dịch $\\ce{NaOH}$ $0{,}10\\text{ M}$.',
      '',
      '$$C_{\\ce{HCl}} = \\frac{C_b \\cdot V_b}{V_a} = \\frac{0{,}10 \\times 25{,}0}{20{,}0} = 0{,}125\\text{ M}$$',
    ].join('\n'),
    search_keywords: ['chuan do', 'acid base', 'diem tuong duong', 'Ca Va Cb Vb', 'trung hoa'],
  },
  {
    id: 'do-bat-bao-hoa-huu-co',
    grade_id: 11,
    topic: 'Đại cương hóa học hữu cơ',
    title: 'Độ bất bão hòa của hợp chất hữu cơ',
    formula_latex: String.raw`k = \frac{2C + 2 - H + N - X}{2}`,
    symbols: [
      { symbol: 'k', meaning: 'Độ bất bão hòa (tổng số liên kết $\\pi$ và số vòng)', unit: 'số nguyên không âm' },
      { symbol: 'C, H, N', meaning: 'Số nguyên tử $\\ce{C}$, $\\ce{H}$, $\\ce{N}$ trong công thức phân tử', unit: 'nguyên tử' },
      { symbol: 'X', meaning: 'Tổng số nguyên tử halogen ($\\ce{F, Cl, Br, I}$)', unit: 'nguyên tử' },
    ],
    conditions:
      'Áp dụng cho hợp chất hữu cơ cộng hóa trị chứa $\\ce{C, H, O, N, X}$. Nguyên tử oxygen ($\\ce{O}$) hóa trị II không làm thay đổi giá trị $k$.',
    example_md: [
      '**Ví dụ:** Xác định độ bất bão hòa của benzene ($\\ce{C6H6}$) và methyl acetate ($\\ce{C3H6O2}$).',
      '',
      '- Với $\\ce{C6H6}$: $k = \\frac{2 \\times 6 + 2 - 6}{2} = 4$ (gồm $1$ vòng và $3$ liên kết $\\pi$).',
      '- Với $\\ce{C3H6O2}$: $k = \\frac{2 \\times 3 + 2 - 6}{2} = 1$ (ứng với $1$ liên kết $\\pi$ trong nhóm $-\\ce{COO}-$).',
    ].join('\n'),
    search_keywords: ['do bat bao hoa', 'lien ket pi', 'so vong', 'huu co', 'k = 2C + 2 - H'],
  },
  {
    id: 'hieu-suat-phan-ung-huu-co',
    grade_id: 11,
    topic: 'Tổng hợp & tính toán hữu cơ',
    title: 'Hiệu suất phản ứng hữu cơ',
    formula_latex: String.raw`H = \frac{n_{\text{thực tế}}}{n_{\text{lý thuyết}}} \times 100\%`,
    symbols: [
      { symbol: 'H', meaning: 'Hiệu suất của phản ứng hóa học', unit: '%' },
      { symbol: String.raw`n_{\text{thực tế}}`, meaning: 'Số mol sản phẩm thực tế thu được', unit: 'mol' },
      { symbol: String.raw`n_{\text{lý thuyết}}`, meaning: 'Số mol sản phẩm tính theo phương trình từ chất hết trước', unit: 'mol' },
    ],
    conditions:
      'Nếu tính theo chất tham gia thì $H = \\frac{n_{\\text{phản ứng}}}{n_{\\text{ban đầu}}} \\times 100\\%$. Luôn xác định chất thiếu (phản ứng hết trước) để tính $n_{\\text{lý thuyết}}$.',
    example_md: [
      '**Ví dụ:** Đun nóng $0{,}5\\text{ mol}$ $\\ce{CH3COOH}$ với $0{,}6\\text{ mol}$ $\\ce{C2H5OH}$ (xúc tác $\\ce{H2SO4}$ đặc) thu được $0{,}35\\text{ mol}$ $\\ce{CH3COOC2H5}$. Tính hiệu suất phản ứng ester hóa.',
      '',
      '- Theo tỉ lệ $1:1$, $\\ce{CH3COOH}$ ít hơn nên tính $n_{\\text{lý thuyết}} = 0{,}5\\text{ mol}$.',
      '$$H = \\frac{0{,}35}{0{,}5} \\times 100\\% = 70\\%$$',
    ].join('\n'),
    search_keywords: ['hieu suat', 'phan ung huu co', 'thuc te', 'ly thuyet', 'ester hoa'],
  },

  // ===================== HÓA HỌC 12 =====================
  {
    id: 'thuy-phan-ester-don-chuc',
    grade_id: 12,
    topic: 'Ester – Lipid',
    title: 'Phản ứng thủy phân ester đơn chức trong môi trường kiềm',
    formula_latex: String.raw`\text{RCOOR}' + \ce{NaOH} \xrightarrow{t^\circ} \text{RCOONa} + \text{R}'\text{OH},\quad n_{\text{ester}} = n_{\ce{NaOH}}`,
    symbols: [
      { symbol: String.raw`\text{RCOOR}'`, meaning: 'Ester đơn chức mạch hở tạo từ alcohol', unit: 'mol' },
      { symbol: String.raw`n_{\text{ester}}`, meaning: 'Số mol ester đơn chức tham gia phản ứng', unit: 'mol' },
      { symbol: String.raw`n_{\ce{NaOH}}`, meaning: 'Số mol $\\ce{NaOH}$ phản ứng vừa đủ', unit: 'mol' },
    ],
    conditions:
      'Tỉ lệ mol $n_{\\text{ester}} : n_{\\ce{NaOH}} = 1 : 1$ áp dụng cho ester đơn chức của alcohol. Ester của phenol phản ứng với $\\ce{NaOH}$ theo tỉ lệ $1 : 2$ và tạo $2$ muối cùng $\\ce{H2O}$.',
    example_md: [
      '**Ví dụ:** Đun nóng hoàn toàn $8{,}8\\text{ g}$ ethyl acetate ($\\ce{CH3COOC2H5}$, $M = 88$) với dung dịch $\\ce{NaOH}$ vừa đủ. Tính khối lượng muối $\\ce{CH3COONa}$ ($M = 82$) thu được.',
      '',
      '- $n_{\\text{ester}} = \\frac{8{,}8}{88} = 0{,}1\\text{ mol} \\Rightarrow n_{\\ce{CH3COONa}} = 0{,}1\\text{ mol}$.',
      '$$m_{\\ce{CH3COONa}} = 0{,}1 \\times 82 = 8{,}2\\text{ g}$$',
    ].join('\n'),
    search_keywords: ['thuy phan ester', 'xa phong hoa', 'ester don chuc', 'NaOH', 'RCOOR'],
  },
  {
    id: 'so-mat-xich-polymer',
    grade_id: 12,
    topic: 'Polymer',
    title: 'Số mắt xích trung bình (Hệ số polymer hóa)',
    formula_latex: String.raw`n = \frac{M_{\text{polymer}}}{M_{\text{mắt xích}}}`,
    symbols: [
      { symbol: 'n', meaning: 'Hệ số polymer hóa (số mắt xích trung bình)', unit: 'mắt xích' },
      { symbol: String.raw`M_{\text{polymer}}`, meaning: 'Phân tử khối trung bình của polymer', unit: 'amu (g/mol)' },
      { symbol: String.raw`M_{\text{mắt xích}}`, meaning: 'Phân tử khối của một mắt xích cơ sở', unit: 'amu (g/mol)' },
    ],
    conditions:
      'Sử dụng phân tử khối của mắt xích thực tế trong mạch polymer. Với polymer trùng ngưng (như nylon-6,6), cần trừ khối lượng phân tử nhỏ ($\\ce{H2O}$) tách ra.',
    example_md: [
      '**Ví dụ:** Một mẫu poly(vinyl chloride) ($\\ce{PVC}$, mắt xích $-\\ce{CH2-CHCl}-$) có phân tử khối trung bình là $125\\,000\\text{ amu}$. Tính hệ số polymer hóa $n$.',
      '',
      '- $M_{\\text{mắt xích}} = 2 \\times 12 + 3 + 35{,}5 = 62{,}5\\text{ amu}$.',
      '$$n = \\frac{125\\,000}{62{,}5} = 2000\\text{ mắt xích}$$',
    ].join('\n'),
    search_keywords: ['polymer', 'mat xich', 'he so polymer hoa', 'PVC', 'PE', 'trung hop'],
  },
  {
    id: 'suc-dien-dong-pin-dien-hoa',
    grade_id: 12,
    topic: 'Pin điện và điện phân',
    title: 'Sức điện động chuẩn của pin điện hóa',
    formula_latex: String.raw`E^\circ_{\text{pin}} = E^\circ_{\text{cathode}} - E^\circ_{\text{anode}}`,
    symbols: [
      { symbol: String.raw`E^\circ_{\text{pin}}`, meaning: 'Sức điện động chuẩn của pin Galvani', unit: 'V' },
      { symbol: String.raw`E^\circ_{\text{cathode}}`, meaning: 'Thế điện cực chuẩn cực dương (xảy ra sự khử)', unit: 'V' },
      { symbol: String.raw`E^\circ_{\text{anode}}`, meaning: 'Thế điện cực chuẩn cực âm (xảy ra sự oxi hóa)', unit: 'V' },
    ],
    conditions:
      'Đo ở điều kiện chuẩn (nồng độ ion kim loại $1\\text{ M}$, nhiệt độ $25\\,^\\circ\\text{C}$, áp suất khí $1\\text{ bar}$). Pin tự hoạt động khi $E^\\circ_{\\text{cathode}} > E^\\circ_{\\text{anode}}$ ($E^\\circ_{\\text{pin}} > 0$).',
    example_md: [
      '**Ví dụ:** Tính sức điện động chuẩn của pin Galvani $\\ce{Zn - Cu}$, biết $E^\\circ_{\\ce{Zn^{2+}/Zn}} = -0{,}763\\text{ V}$ và $E^\\circ_{\\ce{Cu^{2+}/Cu}} = +0{,}340\\text{ V}$.',
      '',
      '- Vì $E^\\circ_{\\ce{Cu^{2+}/Cu}} > E^\\circ_{\\ce{Zn^{2+}/Zn}}$ nên $\\ce{Cu}$ là cathode và $\\ce{Zn}$ là anode:',
      '$$E^\\circ_{\\text{pin}} = 0{,}340 - (-0{,}763) = 1{,}103\\text{ V}$$',
    ].join('\n'),
    search_keywords: ['pin dien hoa', 'suc dien dong', 'the dien cuc chuan', 'cathode', 'anode', 'Galvani'],
  },
  {
    id: 'dinh-luat-faraday-dien-phan',
    grade_id: 12,
    topic: 'Pin điện và điện phân',
    title: 'Định luật Faraday về điện phân',
    formula_latex: String.raw`m = \frac{A \cdot I \cdot t}{n \cdot F}`,
    symbols: [
      { symbol: 'm', meaning: 'Khối lượng chất giải phóng ở điện cực', unit: 'g' },
      { symbol: 'A', meaning: 'Khối lượng mol nguyên tử hoặc phân tử chất thu được', unit: 'g/mol' },
      { symbol: 'I', meaning: 'Cường độ dòng điện một chiều không đổi', unit: 'A' },
      { symbol: 't', meaning: 'Thời gian điện phân', unit: 's' },
      { symbol: 'n', meaning: 'Số electron trao đổi để tạo 1 mol chất', unit: 'mol e/mol' },
      { symbol: 'F', meaning: 'Hằng số Faraday ($F = 96\\,500\\text{ C/mol}$)', unit: 'C/mol' },
    ],
    conditions:
      'Dòng điện một chiều cường độ không đổi, hiệu suất dòng điện $100\\%$, thời gian $t$ bắt buộc đổi sang giây ($\\text{s}$). Số mol electron trao đổi: $n_e = \\frac{I \\cdot t}{F}$.',
    example_md: [
      '**Ví dụ:** Điện phân dung dịch $\\ce{CuSO4}$ với điện cực trơ, cường độ dòng điện $I = 5\\text{ A}$ trong $1930\\text{ s}$. Tính khối lượng $\\ce{Cu}$ ($A = 64$, $n = 2$) bám vào cathode.',
      '',
      '$$m_{\\ce{Cu}} = \\frac{64 \\times 5 \\times 1930}{2 \\times 96\\,500} = 3{,}2\\text{ g}$$',
    ].join('\n'),
    search_keywords: ['Faraday', 'dien phan', 'cuong do dong dien', 'cathode', 'anode', 'AIt chia nF'],
  },
  {
    id: 'bao-toan-electron-kim-loai',
    grade_id: 12,
    topic: 'Đại cương về kim loại',
    title: 'Bảo toàn electron trong phản ứng oxi hóa – khử kim loại',
    formula_latex: String.raw`\sum n_e\text{ (nhường)} = \sum n_e\text{ (nhận)}`,
    symbols: [
      { symbol: String.raw`\sum n_e\text{ (nhường)}`, meaning: 'Tổng số mol electron các chất khử (kim loại) nhường đi', unit: 'mol' },
      { symbol: String.raw`\sum n_e\text{ (nhận)}`, meaning: 'Tổng số mol electron các chất oxi hóa nhận vào', unit: 'mol' },
    ],
    conditions:
      'Áp dụng cho mọi phản ứng oxi hóa – khử đơn lẻ hoặc chuỗi phản ứng nối tiếp; chỉ cần xác định đúng số oxi hóa đầu và cuối của các nguyên tố thay đổi.',
    example_md: [
      '**Ví dụ:** Hòa tan hoàn toàn $0{,}2\\text{ mol}$ $\\ce{Al}$ vào dung dịch $\\ce{HCl}$ dư thu được khí $\\ce{H2}$ ở đkc. Tính số mol $\\ce{H2}$.',
      '',
      '- Quá trình nhường: $\\ce{Al -> Al^{3+} + 3e^-} \\Rightarrow n_e\\text{ (nhường)} = 3 \\times 0{,}2 = 0{,}6\\text{ mol}$.',
      '- Quá trình nhận: $\\ce{2H+ + 2e^- -> H2} \\Rightarrow n_e\\text{ (nhận)} = 2 n_{\\ce{H2}}$.',
      '$$2 n_{\\ce{H2}} = 0{,}6 \\Rightarrow n_{\\ce{H2}} = 0{,}3\\text{ mol}$$',
    ].join('\n'),
    search_keywords: ['bao toan electron', 'oxi hoa khu', 'kim loai', 'nhuong nhan e', 'so mol electron'],
  },
];

export function normalizeVietnameseSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function getTopicsForGrade(
  formulas: readonly ChemistryFormula[],
  grade?: FormulaGradeId | 'all',
): string[] {
  const seen = new Set<string>();
  const topics: string[] = [];

  for (const formula of formulas) {
    if (grade !== undefined && grade !== 'all' && formula.grade_id !== grade) {
      continue;
    }
    if (!seen.has(formula.topic)) {
      seen.add(formula.topic);
      topics.push(formula.topic);
    }
  }

  return topics;
}

export function filterFormulas(
  formulas: readonly ChemistryFormula[],
  options: FormulaFilterOptions = {},
): ChemistryFormula[] {
  const { grade, topic, query, savedIds, onlySaved = false } = options;
  const savedSet =
    savedIds instanceof Set ? savedIds : savedIds ? new Set(savedIds) : new Set<string>();
  const normalizedTopic = topic && topic !== 'all' ? normalizeVietnameseSearch(topic) : '';
  const normalizedQuery = query ? normalizeVietnameseSearch(query) : '';
  const queryTokens = normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : [];

  return formulas.filter((formula) => {
    if (grade !== undefined && grade !== 'all' && formula.grade_id !== grade) {
      return false;
    }

    if (onlySaved && !savedSet.has(formula.id)) {
      return false;
    }

    if (normalizedTopic && normalizeVietnameseSearch(formula.topic) !== normalizedTopic) {
      return false;
    }

    if (queryTokens.length > 0) {
      const searchable = normalizeVietnameseSearch(
        [
          formula.title,
          formula.topic,
          `hoa ${formula.grade_id}`,
          `lop ${formula.grade_id}`,
          formula.conditions,
          formula.formula_latex,
          ...formula.search_keywords,
          ...formula.symbols.flatMap((s) => [s.symbol, s.meaning, s.unit]),
        ].join(' '),
      );

      if (!queryTokens.every((token) => searchable.includes(token))) {
        return false;
      }
    }

    return true;
  });
}
