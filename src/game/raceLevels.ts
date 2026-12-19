export type RaceStageId = 1 | 2 | 3;

export type RaceLapKind =
  | 'simplify_bar'
  | 'inspection_board'
  | 'compare_same_den'
  | 'compare_one_seq'
  | 'compare_diff_den'
  | 'reciprocal_gate'
  | 'sort_three_cars'
  | 'finale_two_step';

export interface SimpleFraction {
  num: number;
  den: number;
}

export interface RaceStageInfo {
  id: RaceStageId;
  code: string;
  tier: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  title: string;
  subtitle: string;
  lapIds: [number, number, number];
}

export interface CompareOneCard {
  id: string;
  fraction: SimpleFraction;
  expectedGate: '<1' | '=1' | '>1';
  hint: string;
}

export interface SortCarSpec {
  id: 'car_blue' | 'car_red' | 'car_gold';
  name: string;
  color: string;
  accent: string;
  fraction: SimpleFraction;
  syncedEighthsNum: number;
}

export interface RaceLevelSpec {
  id: number;
  stage: RaceStageId;
  tier: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  kind: RaceLapKind;
  title: string;
  shortLabel: string;
  starsReward: number;
  technicianIntro: string;
  summaryLines: [string, string];

  // Laps 1, 2 & 9 Step 1 (Simplify bar)
  startFraction?: SimpleFraction;
  targetFraction?: SimpleFraction;
  divisorOptions?: number[];

  // Lap 3 (Reverse inspection board)
  originalFraction?: SimpleFraction;
  numberTileOptions?: number[];

  // Laps 4 & 6 (Dual-lane comparison)
  laneA?: { label: string; fraction: SimpleFraction; color: string };
  laneB?: { label: string; fraction: SimpleFraction; color: string };
  expectedSign?: '>' | '<' | '=';
  expectedWinningLane?: 'A' | 'B';
  requiresLaneASync?: boolean;
  syncMultiplier?: number;

  // Lap 5 (Compare to 1 sequential)
  compareOneCards?: CompareOneCard[];

  // Lap 7 & 9 Step 2 (Reciprocal gate)
  lockFraction?: SimpleFraction;
  expectedReciprocal?: SimpleFraction;
  reciprocalTileOptions?: number[];

  // Lap 8 (Sort 3 cars)
  sortCars?: SortCarSpec[];
  expectedCarOrder?: Array<'car_blue' | 'car_red' | 'car_gold'>;
}

export const RACE_STAGES: RaceStageInfo[] = [
  {
    id: 1,
    code: 'Chặng 1',
    tier: 'nhan_biet',
    title: 'Nhận biết · Rút gọn phân số',
    subtitle: 'Gộp thanh nhiên liệu bằng phép chia chung',
    lapIds: [1, 2, 3],
  },
  {
    id: 2,
    code: 'Chặng 2',
    tier: 'thong_hieu',
    title: 'Thông hiểu · So sánh phân số',
    subtitle: 'Chọn làn mạnh hơn và mở cổng so với 1',
    lapIds: [4, 5, 6],
  },
  {
    id: 3,
    code: 'Chặng 3',
    tier: 'van_dung',
    title: 'Vận dụng · Đảo ngược & Tổng hợp',
    subtitle: 'Mở cổng đảo ngược, xếp hạng xe và về đích',
    lapIds: [7, 8, 9],
  },
];

export const RACE_LEVELS: RaceLevelSpec[] = [
  // === CHẶNG 1: NHẬN BIẾT — RÚT GỌN PHÂN SỐ ===
  {
    id: 1,
    stage: 1,
    tier: 'nhan_biet',
    kind: 'simplify_bar',
    title: 'Vòng 1 · Gộp bình nhiên liệu 4/8',
    shortLabel: 'Rút gọn 4/8',
    starsReward: 20,
    technicianIntro:
      'Thanh nhiên liệu đang là 4/8. Bấm nút chia chung để gộp gọn thành phân số tối giản rồi bấm ga xuất phát nhé!',
    startFraction: { num: 4, den: 8 },
    targetFraction: { num: 1, den: 2 },
    divisorOptions: [2, 3, 4],
    summaryLines: [
      'Cùng chia cả tử số và mẫu số của 4/8 cho 4, ta rút gọn được phân số 1/2.',
      'Chiều dài phần nhiên liệu vẫn y nguyên, chỉ gộp các ô nhỏ thành ô lớn gọn hơn!',
    ],
  },
  {
    id: 2,
    stage: 1,
    tier: 'nhan_biet',
    kind: 'simplify_bar',
    title: 'Vòng 2 · Tìm số chia chung cho 6/9',
    shortLabel: 'Rút gọn 6/9',
    starsReward: 20,
    technicianIntro:
      'Bình năng lượng đang chỉ 6/9. Hãy chọn đúng số chia mà cả 6 và 9 đều chia hết để rút gọn trước khi xuất phát!',
    startFraction: { num: 6, den: 9 },
    targetFraction: { num: 2, den: 3 },
    divisorOptions: [2, 3, 5],
    summaryLines: [
      'Cả 6 và 9 đều chia hết cho 3 nên 6/9 rút gọn thành 2/3.',
      'Phân số 2/3 đã tối giản vì tử số và mẫu số không cùng chia hết cho số nào lớn hơn 1.',
    ],
  },
  {
    id: 3,
    stage: 1,
    tier: 'nhan_biet',
    kind: 'inspection_board',
    title: 'Vòng 3 · Bảng Kiểm Định 8/12',
    shortLabel: 'Kiểm định 8/12',
    starsReward: 25,
    technicianIntro:
      'Thanh 8/12 đã được gộp sẵn thành 3 phần lớn với 2 phần phát sáng. Chạm các thẻ số để điền phân số rút gọn vào Bảng Kiểm Định nhé!',
    originalFraction: { num: 8, den: 12 },
    targetFraction: { num: 2, den: 3 },
    numberTileOptions: [1, 2, 3, 4, 6, 8],
    summaryLines: [
      'Chia cả tử số và mẫu số của 8/12 cho 4 ta ghi được phân số rút gọn 2/3.',
      'Trên thanh đo, 2 phần lớn trong 3 phần bằng nhau đúng bằng 8/12 ban đầu!',
    ],
  },

  // === CHẶNG 2: THÔNG HIỂU — SO SÁNH PHÂN SỐ ===
  {
    id: 4,
    stage: 2,
    tier: 'thong_hieu',
    kind: 'compare_same_den',
    title: 'Vòng 4 · So làn cùng mẫu 5/7 và 3/7',
    shortLabel: 'So 5/7 và 3/7',
    starsReward: 25,
    technicianIntro:
      'Hai làn đua A (5/7) và B (3/7) có cùng mẫu số 7. Hãy chọn dấu so sánh đúng và chạm chọn làn có năng lượng lớn hơn!',
    laneA: { label: 'Làn A', fraction: { num: 5, den: 7 }, color: '#0284C7' },
    laneB: { label: 'Làn B', fraction: { num: 3, den: 7 }, color: '#F97316' },
    expectedSign: '>',
    expectedWinningLane: 'A',
    summaryLines: [
      'Hai phân số 5/7 và 3/7 cùng mẫu số 7, vì 5 > 3 nên 5/7 > 3/7.',
      'Hai phân số cùng mẫu số: phân số nào có tử số lớn hơn thì phân số đó lớn hơn!',
    ],
  },
  {
    id: 5,
    stage: 2,
    tier: 'thong_hieu',
    kind: 'compare_one_seq',
    title: 'Vòng 5 · Ba cổng so sánh với 1',
    shortLabel: 'So sánh với 1',
    starsReward: 30,
    technicianIntro:
      'Phía trước có 3 cổng năng lượng: Bé hơn 1, Bằng 1 và Lớn hơn 1. Xếp lần lượt từng thẻ phân số vào đúng cổng rồi bấm ga nhé!',
    compareOneCards: [
      {
        id: 'card_4_5',
        fraction: { num: 4, den: 5 },
        expectedGate: '<1',
        hint: 'Hãy nhìn thanh 4/5 so với vạch 1 và so sánh tử số 4 với mẫu số 5 nhé!',
      },
      {
        id: 'card_6_6',
        fraction: { num: 6, den: 6 },
        expectedGate: '=1',
        hint: 'Tử số và mẫu số của 6/6 như thế nào với nhau? Thanh màu chạm đúng vạch nào?',
      },
      {
        id: 'card_7_4',
        fraction: { num: 7, den: 4 },
        expectedGate: '>1',
        hint: 'Tử số 7 lớn hơn mẫu số 4 nên thanh năng lượng vượt qua cả vạch 1 đấy!',
      },
    ],
    summaryLines: [
      '4/5 < 1 (tử bé hơn mẫu), 6/6 = 1 (tử bằng mẫu), còn 7/4 > 1 (tử lớn hơn mẫu).',
      'Muốn so sánh phân số với 1, chỉ cần so sánh tử số với mẫu số của nó!',
    ],
  },
  {
    id: 6,
    stage: 2,
    tier: 'thong_hieu',
    kind: 'compare_diff_den',
    title: 'Vòng 6 · Đồng bộ làn 2/3 và 5/6',
    shortLabel: 'So 2/3 và 5/6',
    starsReward: 30,
    technicianIntro:
      'Làn A (2/3) và Làn B (5/6) đang khác vạch chia nên chưa thể chọn ngay. Bấm "Đồng bộ vạch" ở Làn A rồi chọn làn lớn hơn nhé!',
    laneA: { label: 'Làn A', fraction: { num: 2, den: 3 }, color: '#0EA5E9' },
    laneB: { label: 'Làn B', fraction: { num: 5, den: 6 }, color: '#EA580C' },
    expectedWinningLane: 'B',
    requiresLaneASync: true,
    syncMultiplier: 2,
    summaryLines: [
      'Đồng bộ 2/3 = 4/6 để cùng mẫu số 6 với 5/6, ta thấy ngay 5/6 > 4/6.',
      'So sánh hai phân số khác mẫu: quy đồng về cùng mẫu số rồi so sánh tử số!',
    ],
  },

  // === CHẶNG 3: VẬN DỤNG — PHÂN SỐ ĐẢO NGƯỢC & TỔNG HỢP ===
  {
    id: 7,
    stage: 3,
    tier: 'van_dung',
    kind: 'reciprocal_gate',
    title: 'Vòng 7 · Mở Cổng Đảo Ngược 3/5',
    shortLabel: 'Đảo ngược 3/5',
    starsReward: 35,
    technicianIntro:
      'Cổng Tăng Tốc đang mang mã 3/5 và cần phân số đảo ngược để mở khóa. Bấm "Xoay lật thẻ" hoặc tự ghép tử số và mẫu số nhé!',
    lockFraction: { num: 3, den: 5 },
    expectedReciprocal: { num: 5, den: 3 },
    reciprocalTileOptions: [2, 3, 4, 5, 6],
    summaryLines: [
      'Phân số đảo ngược của 3/5 là 5/3 — ta chỉ cần đổi chỗ tử số và mẫu số cho nhau.',
      'Tử số 3 chuyển xuống làm mẫu số, còn mẫu số 5 chuyển lên làm tử số!',
    ],
  },
  {
    id: 8,
    stage: 3,
    tier: 'van_dung',
    kind: 'sort_three_cars',
    title: 'Vòng 8 · Xếp vạch xuất phát 3 xe',
    shortLabel: 'Xếp 1/2 · 3/4 · 5/8',
    starsReward: 35,
    technicianIntro:
      'Hãy xếp 3 xe (1/2, 3/4, 5/8) vào 3 ô xuất phát theo thứ tự từ bé đến lớn. Bấm "Đồng bộ vạch (/8)" để so nhanh cực dễ nhé!',
    sortCars: [
      {
        id: 'car_blue',
        name: 'Xe Tia Chớp',
        color: '#0284C7',
        accent: '#BAE6FD',
        fraction: { num: 1, den: 2 },
        syncedEighthsNum: 4,
      },
      {
        id: 'car_red',
        name: 'Xe Sao Băng',
        color: '#E11D48',
        accent: '#FECDD3',
        fraction: { num: 3, den: 4 },
        syncedEighthsNum: 6,
      },
      {
        id: 'car_gold',
        name: 'Xe Nắng Vàng',
        color: '#D97706',
        accent: '#FDE68A',
        fraction: { num: 5, den: 8 },
        syncedEighthsNum: 5,
      },
    ],
    expectedCarOrder: ['car_blue', 'car_gold', 'car_red'],
    summaryLines: [
      'Đồng bộ về mẫu số 8: 1/2 = 4/8, giữ nguyên 5/8, và 3/4 = 6/8.',
      'Vì 4/8 < 5/8 < 6/8 nên thứ tự từ bé đến lớn là: 1/2 → 5/8 → 3/4!',
    ],
  },
  {
    id: 9,
    stage: 3,
    tier: 'van_dung',
    kind: 'finale_two_step',
    title: 'Vòng 9 · Chung Kết Đường Đua Tỉ Lệ',
    shortLabel: 'Chung kết',
    starsReward: 45,
    technicianIntro:
      'Bước 1: Tinh gọn động cơ từ 6/10 về phân số tối giản rồi bấm "Xác nhận động cơ" để tiến vào cổng đích nhé!',
    startFraction: { num: 6, den: 10 },
    targetFraction: { num: 3, den: 5 },
    divisorOptions: [2, 3, 5],
    lockFraction: { num: 3, den: 5 },
    expectedReciprocal: { num: 5, den: 3 },
    reciprocalTileOptions: [2, 3, 5, 6, 10],
    summaryLines: [
      'Bước 1 rút gọn 6/10 thành 3/5 (cùng chia 2), bước 2 đảo ngược 3/5 thành 5/3 để mở cổng đích.',
      'Chúc mừng nhà vô địch! Em đã thành thạo rút gọn, so sánh và phân số đảo ngược lớp 4!',
    ],
  },
];

export function getRaceLevel(levelId: number): RaceLevelSpec {
  return RACE_LEVELS.find((lvl) => lvl.id === levelId) ?? RACE_LEVELS[0];
}

export function getRaceStage(stageId: RaceStageId): RaceStageInfo {
  return RACE_STAGES.find((s) => s.id === stageId) ?? RACE_STAGES[0];
}
