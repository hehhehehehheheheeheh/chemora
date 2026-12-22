export type EverydayGradeId = 10 | 11 | 12;

export type EverydayCaseIcon =
  | 'shield'
  | 'droplets'
  | 'flask'
  | 'apple'
  | 'sparkles'
  | 'leaf';

export interface EverydayRelatedLink {
  label: string;
  to: string;
}

export interface EverydayChemistryCase {
  id: string;
  grade_id: EverydayGradeId;
  category: string;
  icon: EverydayCaseIcon;
  title: string;
  phenomenon: string;
  formula_latex: string;
  chemistry_explanation: string;
  discovery_question: string;
  discovery_answer: string;
  safety_note: string;
  related_links: readonly EverydayRelatedLink[];
  search_keywords: readonly string[];
}

export interface EverydayFilterOptions {
  grade?: EverydayGradeId | 'all';
  query?: string;
}

export const EVERYDAY_CASE_ID_REGEX = /^[a-z0-9-]{3,80}$/;

export const EVERYDAY_CHEMISTRY_CASES: readonly EverydayChemistryCase[] = [
  {
    id: 'sat-bi-gi-an-mon-dien-hoa',
    grade_id: 10,
    category: 'Oxi hóa - khử & Ăn mòn',
    icon: 'shield',
    title: 'Vì sao đinh sắt để ngoài không khí ẩm lại bị gỉ đỏ?',
    phenomenon:
      'Vật dụng bằng sắt, thép để ngoài trời mưa nắng lâu ngày dần phủ một lớp bột nâu đỏ xốp, dễ bong tróc và yếu đi.',
    formula_latex: String.raw`\ce{4Fe + 3O2 + 2xH2O -> 2Fe2O3.xH2O}`,
    chemistry_explanation:
      'Trong không khí ẩm có hơi nước và khí oxygen hòa tan, bề mặt hợp kim sắt hình thành các vi pin điện hóa. Nguyên tử Fe bị oxi hóa dần thành ion Fe²⁺ rồi thành Fe³⁺, kết hợp với nước tạo lớp gỉ sắt xốp (Fe₂O₃·xH₂O) không che kín được bề mặt nên quá trình ăn mòn tiếp tục ăn sâu vào bên trong.',
    discovery_question:
      'Vì sao sơn phủ hoặc mạ kẽm lên bề mặt cổng sắt giúp chống gỉ hiệu quả?',
    discovery_answer:
      'Lớp sơn ngăn sắt tiếp xúc trực tiếp với hơi ẩm và oxygen. Với sắt mạ kẽm (tôn mạ kẽm), ngay cả khi lớp phủ bị trầy xước, kẽm có tính khử mạnh hơn sắt nên sẽ bị oxi hóa trước để bảo vệ phần sắt bên trong (bảo vệ điện hóa).',
    safety_note:
      'Nội dung giải thích cơ chế ăn mòn hóa học ở mức khái niệm và cách bảo quản đồ kim loại gia dụng an toàn.',
    related_links: [
      { label: 'Sổ tay công thức Hóa 10', to: '/app/library/formulas' },
      { label: 'Phòng thí nghiệm mô phỏng', to: '/app/lab' },
      { label: 'Học liệu Hóa 10', to: '/app/learn?grade=10' },
    ],
    search_keywords: [
      'sat bi gi',
      'gi sat',
      'an mon dien hoa',
      'oxi hoa khu',
      'Fe2O3',
      'ma kem',
    ],
  },
  {
    id: 'nuoc-bien-dan-dien-va-do-man',
    grade_id: 10,
    category: 'Liên kết ion & Dung dịch',
    icon: 'droplets',
    title: 'Tại sao nước biển dẫn điện tốt hơn nước ngọt rất nhiều?',
    phenomenon:
      'Nước tinh khiết hầu như không dẫn điện, trong khi nước biển có vị mặn và dẫn điện mạnh hơn đáng kể.',
    formula_latex: String.raw`\ce{NaCl(s) ->[H2O] Na+(aq) + Cl-(aq)}`,
    chemistry_explanation:
      'Nước biển hòa tan khoảng 35 g muối khoáng trong mỗi lít, chủ yếu là hợp chất ion sodium chloride (NaCl) cùng các muối của Mg²⁺, Ca²⁺ và SO₄²⁻. Khi tan trong nước, tinh thể muối tách thành các ion mang điện tích tự do chuyển động được, tạo thành dòng điện khi có hiệu điện thế đặt vào.',
    discovery_question:
      'Vì sao tinh thể muối ăn khô ở trạng thái rắn lại không dẫn điện dù được tạo từ ion Na⁺ và Cl⁻?',
    discovery_answer:
      'Ở trạng thái rắn, các ion Na⁺ và Cl⁻ bị giữ chặt tại các nút mạng tinh thể bởi lực hút tĩnh điện mạnh nên không thể di chuyển tự do. Chỉ khi hòa tan trong nước hoặc nóng chảy, các ion mới tách rời và chuyển động tự do để dẫn điện.',
    safety_note:
      'Tuyệt đối không tự thử nghiệm dẫn điện với nguồn điện sinh hoạt và nước; chỉ quan sát hiện tượng trên mô phỏng an toàn.',
    related_links: [
      { label: 'Thí nghiệm mô phỏng dung dịch', to: '/app/lab' },
      { label: 'Sổ tay công thức nồng độ', to: '/app/library/formulas' },
      { label: 'Học liệu Hóa 10', to: '/app/learn?grade=10' },
    ],
    search_keywords: [
      'nuoc bien',
      'dan dien',
      'do man',
      'muoi an',
      'NaCl',
      'lien ket ion',
      'dien li',
    ],
  },
  {
    id: 'bap-cai-tim-chat-chi-thi-ph',
    grade_id: 11,
    category: 'Cân bằng acid - base',
    icon: 'flask',
    title: 'Bí mật đổi màu của nước bắp cải tím theo môi trường pH',
    phenomenon:
      'Nước ép bắp cải tím có màu tím đặc trưng, nhưng chuyển sang đỏ hồng khi gặp nước chanh (acid) và ngả xanh lam hoặc xanh lục trong môi trường kiềm nhẹ.',
    formula_latex: String.raw`\text{pH} = -\log[\ce{H+}]`,
    chemistry_explanation:
      'Lá bắp cải tím giàu nhóm sắc tố tự nhiên anthocyanin. Phân tử anthocyanin có thể nhận hoặc nhường proton H⁺ tùy theo nồng độ ion H⁺ trong dung dịch, làm thay đổi hệ liên hợp electron trong phân tử và từ đó thay đổi bước sóng ánh sáng hấp thụ — mắt ta quan sát thấy màu sắc biến đổi rõ rệt theo dải pH.',
    discovery_question:
      'Nếu nhỏ vài giọt giấm ăn (chứa acetic acid) vào cốc nước bắp cải tím, màu sắc sẽ đổi sang hướng nào?',
    discovery_answer:
      'Giấm ăn có môi trường acid (pH < 7, nồng độ ion H⁺ tăng lên), làm cân bằng của anthocyanin chuyển sang dạng cation flavylium nên dung dịch đổi từ màu tím sang màu đỏ hồng tươi.',
    safety_note:
      'Chỉ liên hệ với các nguyên liệu thực phẩm nhẹ như nước chanh, giấm ăn và mô phỏng pH trong phòng thí nghiệm ảo.',
    related_links: [
      { label: 'Mô phỏng thang pH trong Lab', to: '/app/lab' },
      { label: 'Công thức tính pH Hóa 11', to: '/app/library/formulas' },
      { label: 'Học liệu Hóa 11', to: '/app/learn?grade=11' },
    ],
    search_keywords: [
      'bap cai tim',
      'anthocyanin',
      'chat chi thi',
      'pH',
      'acid base',
      'doi mau',
    ],
  },
  {
    id: 'tao-cat-lat-bi-tham-nau',
    grade_id: 11,
    category: 'Hóa hữu cơ & Chống oxi hóa',
    icon: 'apple',
    title: 'Vì sao miếng táo cắt lát để ngoài không khí nhanh bị thâm nâu?',
    phenomenon:
      'Chỉ vài phút sau khi gọt vỏ hoặc cắt lát, phần thịt táo trắng vàng dần chuyển sang màu nâu sẫm tại bề mặt tiếp xúc không khí.',
    formula_latex: String.raw`\ce{Polyphenol + O2 ->[PPO] o-Quinone + H2O}`,
    chemistry_explanation:
      'Khi tế bào quả táo bị cắt vỡ, các hợp chất phenolic (polyphenol) tiếp xúc đồng thời với khí oxygen và enzyme polyphenol oxidase (PPO). Enzyme xúc tác phản ứng oxi hóa polyphenol tạo thành o-quinone, sau đó các phân tử này trùng ngưng tạo sắc tố melanin có màu nâu sẫm.',
    discovery_question:
      'Vì sao vắt vài giọt nước chanh lên lát táo vừa cắt lại giữ táo sáng màu lâu hơn?',
    discovery_answer:
      'Nước chanh vừa hạ pH bề mặt xuống mức thấp làm giảm hoạt tính của enzyme PPO, vừa cung cấp vitamin C (ascorbic acid) — một chất chống oxi hóa mạnh sẵn sàng bị oxi hóa trước hoặc khử o-quinone trở lại dạng không màu.',
    safety_note:
      'Kiến thức giải thích hiện tượng hóa sinh tự nhiên trong bảo quản thực phẩm hàng ngày.',
    related_links: [
      { label: 'Học liệu Hóa 11', to: '/app/learn?grade=11' },
      { label: 'Sổ tay công thức Hóa 11', to: '/app/library/formulas' },
      { label: 'Phòng thí nghiệm mô phỏng', to: '/app/lab' },
    ],
    search_keywords: [
      'tao tham nau',
      'tao cat lat',
      'oxi hoa',
      'polyphenol',
      'enzyme',
      'vitamin C',
    ],
  },
  {
    id: 'co-che-lam-sach-cua-xa-phong',
    grade_id: 12,
    category: 'Ester - Lipid & Xà phòng',
    icon: 'sparkles',
    title: 'Xà phòng đánh bay vết dầu mỡ bằng cơ chế hóa học nào?',
    phenomenon:
      'Nước lã không thể rửa trôi vết dầu ăn bám trên bát đĩa hay quần áo, nhưng chỉ cần một lượng nhỏ xà phòng, vết dầu nhanh chóng tách ra và trôi theo dòng nước.',
    formula_latex: String.raw`\ce{C17H35COONa ->[H2O] C17H35COO- + Na+}`,
    chemistry_explanation:
      'Phân tử xà phòng (muối sodium hoặc potassium của acid béo mạch dài) có cấu trúc lưỡng cực đặc biệt: một đuôi hydrocarbon dài không phân cực "ưa dầu, kị nước" và một đầu nhóm carboxylate (-COO⁻) phân cực "ưa nước". Trong nước, các phân tử xà phòng bao bọc giọt dầu mỡ với phần đuôi quay vào trong và đầu ưa nước quay ra ngoài tạo thành hạt micelle, giúp phân tán dầu mỡ vào nước để rửa trôi.',
    discovery_question:
      'Vì sao xà phòng truyền thống giảm tác dụng giặt rửa và dễ tạo cặn khi dùng với nước cứng?',
    discovery_answer:
      'Nước cứng chứa nhiều ion Ca²⁺ và Mg²⁺. Các ion này kết hợp với gốc acid béo (C₁₇H₃₅COO⁻) tạo kết tủa muối calcium/magnesium không tan bám trên vải sợi, làm tiêu hao xà phòng và giảm khả năng tạo bọt.',
    safety_note:
      'Giải thích cơ chế lý thuyết về chất hoạt động bề mặt theo chương Ester - Lipid Hóa học 12.',
    related_links: [
      { label: 'Học liệu Hóa 12', to: '/app/learn?grade=12' },
      { label: 'Sổ tay công thức Hóa 12', to: '/app/library/formulas' },
      { label: 'Phòng thí nghiệm mô phỏng', to: '/app/lab' },
    ],
    search_keywords: [
      'xa phong',
      'micelle',
      'dau mo',
      'ester',
      'lipid',
      'nuoc cung',
      'acid beo',
    ],
  },
  {
    id: 'diep-luc-va-quang-hop-carbohydrate',
    grade_id: 12,
    category: 'Carbohydrate & Quang hợp',
    icon: 'leaf',
    title: 'Diệp lục biến ánh nắng và khí CO₂ thành đường glucose như thế nào?',
    phenomenon:
      'Cây xanh hấp thụ ánh sáng mặt trời, nước từ rễ và khí carbon dioxide từ không khí để tổng hợp chất hữu cơ nuôi sống cây đồng thời giải phóng khí oxygen.',
    formula_latex: String.raw`\ce{6CO2 + 6H2O ->[ánh sáng, diệp lục] C6H12O6 + 6O2 ^}`,
    chemistry_explanation:
      'Phân tử diệp lục (chlorophyll) trong lục lạp hấp thụ năng lượng ánh sáng vùng đỏ và xanh lam, chuyển hóa quang năng thành hóa năng. Qua chuỗi phản ứng oxi hóa - khử phức tạp, thực vật khử khí CO₂ thành phân tử glucose (C₆H₁₂O₆), từ đó trùng ngưng thành tinh bột dự trữ năng lượng và cellulose tạo khung nâng đỡ tế bào thực vật.',
    discovery_question:
      'Vì sao đa số lá cây có màu xanh lục trong mắt người quan sát?',
    discovery_answer:
      'Sắc tố diệp lục hấp thụ mạnh ánh sáng đỏ và xanh lam để phục vụ phản ứng quang hợp, còn ánh sáng vùng xanh lục ít bị hấp thụ nhất nên được phản xạ lại tới mắt người.',
    safety_note:
      'Kết nối chương Carbohydrate (glucose, tinh bột, cellulose) Hóa học 12 với vòng tuần hoàn carbon trong tự nhiên.',
    related_links: [
      { label: 'Học liệu Hóa 12', to: '/app/learn?grade=12' },
      { label: 'Sổ tay công thức Hóa 12', to: '/app/library/formulas' },
      { label: 'Phòng thí nghiệm mô phỏng', to: '/app/lab' },
    ],
    search_keywords: [
      'diep luc',
      'quang hop',
      'glucose',
      'carbohydrate',
      'CO2',
      'tinh bot',
      'cellulose',
    ],
  },
] as const;

export function normalizeEverydaySearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterEverydayChemistryCases(
  cases: readonly EverydayChemistryCase[],
  options: EverydayFilterOptions = {},
): EverydayChemistryCase[] {
  const { grade = 'all', query = '' } = options;
  const normalizedQuery = normalizeEverydaySearch(query);

  return cases.filter((item) => {
    if (grade !== 'all' && item.grade_id !== grade) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const searchableText = normalizeEverydaySearch(
      [
        item.title,
        item.category,
        item.phenomenon,
        item.chemistry_explanation,
        item.discovery_question,
        item.formula_latex,
        ...item.search_keywords,
      ].join(' '),
    );

    return searchableText.includes(normalizedQuery);
  });
}
