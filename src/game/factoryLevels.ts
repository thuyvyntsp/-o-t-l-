export type FactoryStageId = 1 | 2 | 3;

export type FactoryBatchKind =
  | 'mul_two_fractions'
  | 'mul_fraction_whole'
  | 'mul_and_simplify'
  | 'div_same_den'
  | 'div_diff_den'
  | 'div_fraction_whole'
  | 'fraction_of_number_trays'
  | 'fraction_of_number_tank'
  | 'finale_two_step';

export interface SimpleFraction {
  num: number;
  den: number;
}

export interface FactoryStageInfo {
  id: FactoryStageId;
  code: string;
  tier: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  title: string;
  subtitle: string;
  batchIds: [number, number, number];
}

export interface FactoryLevelSpec {
  id: number;
  stage: FactoryStageId;
  tier: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  kind: FactoryBatchKind;
  title: string;
  shortLabel: string;
  drinkName: string;
  liquidColor: string;
  liquidAccent: string;
  starsReward: number;
  foremanIntro: string;
  summaryLines: [string, string];

  // Batch 1, 3: multiply two fractions
  leftFraction?: SimpleFraction;
  rightFraction?: SimpleFraction;
  rawProduct?: SimpleFraction;
  targetFraction?: SimpleFraction;
  numberTileOptions?: number[];
  divisorOptions?: number[];

  // Batch 2: multiply fraction by whole number
  bottleFraction?: SimpleFraction;
  requiredBottles?: number;
  fractionChoiceOptions?: SimpleFraction[];

  // Batch 4, 5, 6, 9 Step 2: division
  dividendFraction?: SimpleFraction;
  dividendWhole?: number;
  divisorFraction?: SimpleFraction;
  divisorWhole?: number;
  expectedWholeAnswer?: number;
  wholeChoiceOptions?: number[];
  maxJarsOnBelt?: number;

  // Batch 7, 8, 9 Step 1: fraction of a number
  totalUnits?: number;
  unitLabel?: string;
  fractionOfSpec?: SimpleFraction;
  groupCount?: number;
  perGroupValue?: number;
  requiredGroups?: number;
  expectedQuantity?: number;
}

export const FACTORY_STAGES: FactoryStageInfo[] = [
  {
    id: 1,
    code: 'Chặng 1',
    tier: 'nhan_biet',
    title: 'Nhận biết · Phép nhân phân số',
    subtitle: 'Nhân tử với tử, mẫu với mẫu và rút gọn',
    batchIds: [1, 2, 3],
  },
  {
    id: 2,
    code: 'Chặng 2',
    tier: 'thong_hieu',
    title: 'Thông hiểu · Phép chia phân số',
    subtitle: 'Lật van đảo ngược rồi nhân gọn phân số',
    batchIds: [4, 5, 6],
  },
  {
    id: 3,
    code: 'Chặng 3',
    tier: 'van_dung',
    title: 'Vận dụng · Phân số của một số & Tổng hợp',
    subtitle: 'Chia phần đều nhau và hoàn tất dây chuyền',
    batchIds: [7, 8, 9],
  },
];

export const FACTORY_LEVELS: FactoryLevelSpec[] = [
  // =========================================================================
  // CHẶNG 1: NHẬN BIẾT — PHÉP NHÂN PHÂN SỐ (MẺ 1–3)
  // =========================================================================
  {
    id: 1,
    stage: 1,
    tier: 'nhan_biet',
    kind: 'mul_two_fractions',
    title: 'Mẻ 1 · Nước cam 3/4 × 1/2',
    shortLabel: '3/4 × 1/2',
    drinkName: 'Nước cam tươi',
    liquidColor: '#F97316',
    liquidAccent: '#FDBA74',
    starsReward: 20,
    foremanIntro:
      'Công thức cần lấy 1/2 của bình nước cam 3/4 lít (3/4 × 1/2). Bạn hãy chạm thẻ số điền Tử số và Mẫu số vào đồng hồ công thức nhé!',
    leftFraction: { num: 3, den: 4 },
    rightFraction: { num: 1, den: 2 },
    targetFraction: { num: 3, den: 8 },
    numberTileOptions: [1, 2, 3, 4, 6, 8],
    summaryLines: [
      'Muốn nhân hai phân số, ta lấy tử số nhân tử số (3 × 1 = 3), mẫu số nhân mẫu số (4 × 2 = 8).',
      'Kết quả chuẩn xác là 3/8 lít nước cam tươi ngon!',
    ],
  },
  {
    id: 2,
    stage: 1,
    tier: 'nhan_biet',
    kind: 'mul_fraction_whole',
    title: 'Mẻ 2 · Si-rô dâu 2/5 × 3',
    shortLabel: '2/5 × 3',
    drinkName: 'Si-rô dâu tây',
    liquidColor: '#EC4899',
    liquidAccent: '#F9A8D4',
    starsReward: 20,
    foremanIntro:
      'Đơn hàng cần gộp 3 chai si-rô dâu, mỗi chai 2/5 lít (2/5 × 3). Chạm đưa đủ 3 chai vào bồn rồi chọn thẻ kết quả đúng nhé!',
    bottleFraction: { num: 2, den: 5 },
    requiredBottles: 3,
    targetFraction: { num: 6, den: 5 },
    fractionChoiceOptions: [
      { num: 5, den: 5 },
      { num: 6, den: 5 },
      { num: 6, den: 15 },
      { num: 5, den: 8 },
    ],
    summaryLines: [
      'Nhân phân số với số tự nhiên: lấy tử số nhân số tự nhiên (2 × 3 = 6) và giữ nguyên mẫu số 5.',
      'Gộp 3 chai 2/5 lít cho đúng 6/5 lít si-rô dâu đỏ ngọt!',
    ],
  },
  {
    id: 3,
    stage: 1,
    tier: 'nhan_biet',
    kind: 'mul_and_simplify',
    title: 'Mẻ 3 · Trà đào 2/3 × 3/4',
    shortLabel: '2/3 × 3/4',
    drinkName: 'Trà đào thanh mát',
    liquidColor: '#FB923C',
    liquidAccent: '#FED7AA',
    starsReward: 25,
    foremanIntro:
      'Công thức trà đào là 2/3 × 3/4. Trước tiên hãy điền kết quả nhân trực tiếp vào đồng hồ, rồi bấm nút rút gọn về phân số tối giản nhé!',
    leftFraction: { num: 2, den: 3 },
    rightFraction: { num: 3, den: 4 },
    rawProduct: { num: 6, den: 12 },
    targetFraction: { num: 1, den: 2 },
    numberTileOptions: [2, 3, 4, 6, 7, 12],
    divisorOptions: [2, 3, 6],
    summaryLines: [
      'Nhân trực tiếp 2/3 × 3/4 = 6/12, sau đó cùng chia tử và mẫu cho 6 để rút gọn thành 1/2.',
      'Rút gọn kết quả về 1/2 lít giúp máy đóng chai chạy chuẩn xác nhất!',
    ],
  },

  // =========================================================================
  // CHẶNG 2: THÔNG HIỂU — PHÉP CHIA PHÂN SỐ (MẺ 4–6)
  // =========================================================================
  {
    id: 4,
    stage: 2,
    tier: 'thong_hieu',
    kind: 'div_same_den',
    title: 'Mẻ 4 · Rót mật ong 3/4 : 1/4',
    shortLabel: '3/4 : 1/4',
    drinkName: 'Mật ong hoa rừng',
    liquidColor: '#D97706',
    liquidAccent: '#FDE68A',
    starsReward: 25,
    foremanIntro:
      'Có 3/4 lít mật ong cần rót vào các lọ 1/4 lít (3/4 : 1/4). Bấm "Lật van đảo ngược (↻)" trước, rồi chọn đủ số lọ lên băng chuyền nhé!',
    dividendFraction: { num: 3, den: 4 },
    divisorFraction: { num: 1, den: 4 },
    expectedWholeAnswer: 3,
    maxJarsOnBelt: 4,
    summaryLines: [
      'Muốn chia hai phân số, ta lấy phân số thứ nhất nhân với phân số thứ hai đảo ngược: 3/4 × 4/1 = 12/4 = 3.',
      '3/4 lít mật ong rót vừa tròn 3 lọ cỡ 1/4 lít!',
    ],
  },
  {
    id: 5,
    stage: 2,
    tier: 'thong_hieu',
    kind: 'div_diff_den',
    title: 'Mẻ 5 · Sinh tố xoài 2/3 : 3/5',
    shortLabel: '2/3 : 3/5',
    drinkName: 'Sinh tố xoài xanh',
    liquidColor: '#84CC16',
    liquidAccent: '#D9F99D',
    starsReward: 30,
    foremanIntro:
      'Dây chuyền cần pha tỉ lệ 2/3 : 3/5. Bấm "Lật van đảo ngược (↻)" để đổi thành phép nhân rồi điền Tử số và Mẫu số kết quả nhé!',
    dividendFraction: { num: 2, den: 3 },
    divisorFraction: { num: 3, den: 5 },
    targetFraction: { num: 10, den: 9 },
    numberTileOptions: [5, 6, 9, 10, 15],
    summaryLines: [
      'Lật đảo ngược 3/5 thành 5/3 rồi nhân: 2/3 × 5/3 = (2 × 5) / (3 × 3) = 10/9.',
      'Ta giữ nguyên phân số tối giản 10/9 lít trên đồng hồ dây chuyền!',
    ],
  },
  {
    id: 6,
    stage: 2,
    tier: 'thong_hieu',
    kind: 'div_fraction_whole',
    title: 'Mẻ 6 · Nước ép táo 4/5 : 2',
    shortLabel: '4/5 : 2',
    drinkName: 'Nước ép táo giòn',
    liquidColor: '#22C55E',
    liquidAccent: '#BBF7D0',
    starsReward: 30,
    foremanIntro:
      'Chia đều 4/5 lít nước ép táo vào 2 bình (4/5 : 2). Hãy bấm "Đổi 2 thành 2/1 & Lật van (↻)", điền kết quả nhân rồi rút gọn về tối giản nhé!',
    dividendFraction: { num: 4, den: 5 },
    divisorWhole: 2,
    rawProduct: { num: 4, den: 10 },
    targetFraction: { num: 2, den: 5 },
    numberTileOptions: [2, 4, 5, 8, 10],
    divisorOptions: [2, 3, 5],
    summaryLines: [
      'Đổi 2 = 2/1 rồi nhân đảo ngược: 4/5 × 1/2 = 4/10, sau đó chia cả tử và mẫu cho 2 được 2/5.',
      'Mỗi bình nhận chính xác 2/5 lít nước ép táo thơm mát!',
    ],
  },

  // =========================================================================
  // CHẶNG 3: VẬN DỤNG — TÌM PHÂN SỐ CỦA MỘT SỐ & TỔNG HỢP (MẺ 7–9)
  // =========================================================================
  {
    id: 7,
    stage: 3,
    tier: 'van_dung',
    kind: 'fraction_of_number_trays',
    title: 'Mẻ 7 · Chọn 2/3 của 12 quả cam',
    shortLabel: '2/3 của 12',
    drinkName: 'Nước cam ép kho',
    liquidColor: '#F59E0B',
    liquidAccent: '#FDE68A',
    starsReward: 35,
    foremanIntro:
      'Kho có 12 quả cam xếp đều vào 3 khay (mỗi khay 4 quả). Cần lấy 2/3 số cam (12 × 2/3): chạm chọn đúng 2 khay rồi chọn thẻ số quả cam nhé!',
    totalUnits: 12,
    unitLabel: 'quả cam',
    fractionOfSpec: { num: 2, den: 3 },
    groupCount: 3,
    perGroupValue: 4,
    requiredGroups: 2,
    expectedQuantity: 8,
    wholeChoiceOptions: [4, 6, 8, 9, 12],
    summaryLines: [
      'Muốn tìm 2/3 của 12, ta lấy 12 chia 3 được 4 quả mỗi khay, rồi lấy 2 khay: 4 × 2 = 8 quả.',
      'Ta viết gọn phép tính lớp 4: 12 × 2/3 = 24/3 = 8 quả cam!',
    ],
  },
  {
    id: 8,
    stage: 3,
    tier: 'van_dung',
    kind: 'fraction_of_number_tank',
    title: 'Mẻ 8 · Chiết 3/5 bồn sữa 20 lít',
    shortLabel: '3/5 của 20L',
    drinkName: 'Sữa tươi tiệt trùng',
    liquidColor: '#0EA5E9',
    liquidAccent: '#BAE6FD',
    starsReward: 35,
    foremanIntro:
      'Bồn sữa tươi có 20 lít, cần chiết 3/5 lượng sữa (20 × 3/5). Bấm "Chia bồn làm 5 phần bằng nhau", chạm chọn 3 tầng rồi chọn thẻ số lít nhé!',
    totalUnits: 20,
    unitLabel: 'lít',
    fractionOfSpec: { num: 3, den: 5 },
    groupCount: 5,
    perGroupValue: 4,
    requiredGroups: 3,
    expectedQuantity: 12,
    wholeChoiceOptions: [8, 10, 12, 15, 16],
    summaryLines: [
      'Chia 20 lít thành 5 phần bằng nhau, mỗi phần là 20 : 5 = 4 lít; lấy 3 phần được 4 × 3 = 12 lít.',
      'Vậy 3/5 của 20 lít sữa tươi là 20 × 3/5 = 12 lít!',
    ],
  },
  {
    id: 9,
    stage: 3,
    tier: 'van_dung',
    kind: 'finale_two_step',
    title: 'Mẻ 9 · Dây Chuyền Siêu Đặc Biệt',
    shortLabel: 'Mẻ đặc biệt',
    drinkName: 'Nước chanh mật ong',
    liquidColor: '#EAB308',
    liquidAccent: '#FEF08A',
    starsReward: 50,
    foremanIntro:
      'Bước 1: Bồn có 15 lít nước chanh, cần trích 2/5 bồn (15 × 2/5). Chia bồn làm 5 phần, chọn 2 phần rồi bấm "Chuyển 6 lít sang máy đóng chai" nhé!',
    totalUnits: 15,
    unitLabel: 'lít',
    fractionOfSpec: { num: 2, den: 5 },
    groupCount: 5,
    perGroupValue: 3,
    requiredGroups: 2,
    expectedQuantity: 6,
    dividendWhole: 6,
    divisorFraction: { num: 3, den: 4 },
    expectedWholeAnswer: 8,
    wholeChoiceOptions: [4, 6, 8, 9, 12],
    summaryLines: [
      'Bước 1 trích 2/5 của 15 lít được 6 lít; Bước 2 chia 6 : 3/4 = 6 × 4/3 = 24/3 = 8 chai.',
      'Chúc mừng Quản đốc nhí! Bạn đã làm chủ phép nhân, phép chia và tìm phân số của một số lớp 4!',
    ],
  },
];

export function getFactoryLevel(levelId: number): FactoryLevelSpec {
  return FACTORY_LEVELS.find((lvl) => lvl.id === levelId) ?? FACTORY_LEVELS[0];
}

export function getFactoryStage(stageId: FactoryStageId): FactoryStageInfo {
  return FACTORY_STAGES.find((st) => st.id === stageId) ?? FACTORY_STAGES[0];
}
