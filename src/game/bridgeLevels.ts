import type { Fraction } from './types';

export type BridgeStageId = 1 | 2 | 3;

export type BridgeLevelKind =
  | 'sync_single'        // Nhịp 1: 1/2 -> 2/4
  | 'sync_multi'         // Nhịp 2: 1/3 (-> 2/6) + 1/6 = 3/6
  | 'blueprint_equiv'    // Nhịp 3: Reverse - 2/3 aligns with /6 -> pick 4/6
  | 'saw_same_den'       // Nhịp 4: 5/6 - 3/6 = 2/6
  | 'saw_sync_termite'   // Nhịp 5: 3/4 (-> 6/8) - 1/8 = 5/8
  | 'saw_from_whole'     // Nhịp 6: 1 (-> 5/5) - 2/5 = 3/5
  | 'area_grid'          // Nhịp 7: 2/3 m × 1/2 m = 2/6 m²
  | 'multiply_natural'   // Nhịp 8: 2/5 × 3 = 6/5 m (NO mixed numbers!)
  | 'area_then_reduce';  // Nhịp 9: Step 1 (3/4 × 2/3 = 6/12 m²) -> Step 2 (select 1/2 m²)

export interface BridgeStageMeta {
  id: BridgeStageId;
  name: string;
  subtitle: string;
  levelIds: [number, number, number];
}

export const BRIDGE_STAGES: BridgeStageMeta[] = [
  {
    id: 1,
    name: 'Chặng 1: Nhận biết',
    subtitle: 'Quy đồng mẫu số',
    levelIds: [1, 2, 3],
  },
  {
    id: 2,
    name: 'Chặng 2: Thông hiểu',
    subtitle: 'Phép trừ phân số',
    levelIds: [4, 5, 6],
  },
  {
    id: 3,
    name: 'Chặng 3: Vận dụng',
    subtitle: 'Phép nhân & Diện tích',
    levelIds: [7, 8, 9],
  },
];

export interface InitialPlankSpec {
  id: string;
  num: number;
  den: number;
  /** If true, represents a whole 1m plank before division (Nhịp 6). */
  isWholeUndivided?: boolean;
  /** Termite-eaten length expressed in gapDen units from the right end (Nhịp 5). */
  termiteSegmentsInGapDen?: number;
  /** Multiplier allowed when clicking subdivide button (e.g., 2). */
  syncMultiplier?: number;
  label?: string;
}

export interface BridgeLevelConfig {
  id: number;
  stage: BridgeStageId;
  stageName: string;
  title: string;
  kind: BridgeLevelKind;
  /** Denominator shown on the canyon bridge ruler (for length spans). */
  gapDen: number;
  /** Target numerator on the canyon bridge ruler (e.g. 2 for 2/4, 6 for 6/5). */
  gapTargetNum: number;
  /** Total ruler scale in units of 1/gapDen (default equals gapDen; for 6/5 -> 6 or 7). */
  rulerMaxNum: number;
  /** Initial planks on the crafting workbench. */
  initialPlanks: InitialPlankSpec[];
  /** Area target for Nhịp 7 & Nhịp 9. */
  areaTarget?: {
    lengthNum: number;
    lengthDen: number;
    widthNum: number;
    widthDen: number;
  };
  /** Pre-installed plank shown on bridge for Nhịp 3. */
  fixedBridgePlank?: {
    num: number;
    den: number;
  };
  /** Choices for Nhịp 9 Step 2. */
  reduceChoices?: Fraction[];
  /** Correct reduced fraction for Nhịp 9 Step 2. */
  reduceTarget?: Fraction;
  /** Supply plank fraction for Nhịp 8. */
  supplyPlank?: {
    num: number;
    den: number;
    maxCount: number;
  };
  /** Engineer's opening instruction (read aloud with vi-VN Web Speech API). */
  engineerIntro: string;
  /** Second step instruction (for Nhịp 9 Step 2). */
  engineerStep2Intro?: string;
  /** Short, crisp 2-line takeaway shown on victory (NEVER Grade 5 mixed numbers!). */
  summaryLines: [string, string];
  /** Stars awarded on first completion of this span. */
  starsReward: number;
}

export const BRIDGE_LEVELS: BridgeLevelConfig[] = [
  {
    id: 1,
    stage: 1,
    stageName: 'Chặng 1: Quy đồng mẫu số',
    title: 'Nhịp 1: Chia nhỏ vạch đo',
    kind: 'sync_single',
    gapDen: 4,
    gapTargetNum: 2,
    rulerMaxNum: 4,
    initialPlanks: [
      { id: 'p1', num: 1, den: 2, syncMultiplier: 2, label: 'Thanh gỗ 1/2 m' },
    ],
    engineerIntro:
      'Khe cầu chia sẵn 4 vạch và cần 2/4 m. Em hãy bấm Chia nhỏ vạch (×2) trên thanh gỗ 1/2 m rồi chạm lắp lên cầu nhé!',
    summaryLines: [
      '1/2 = (1 × 2) / (2 × 2) = 2/4 (m).',
      'Khi nhân cả tử số và mẫu số với 2, độ dài thanh gỗ không đổi nhưng khớp vạch chia 4 phần!',
    ],
    starsReward: 10,
  },
  {
    id: 2,
    stage: 1,
    stageName: 'Chặng 1: Quy đồng mẫu số',
    title: 'Nhịp 2: Ghép ván cùng vạch',
    kind: 'sync_multi',
    gapDen: 6,
    gapTargetNum: 3,
    rulerMaxNum: 6,
    initialPlanks: [
      { id: 'p2a', num: 1, den: 3, syncMultiplier: 2, label: 'Thanh gỗ 1/3 m' },
      { id: 'p2b', num: 1, den: 6, label: 'Thanh gỗ 1/6 m' },
    ],
    engineerIntro:
      'Khe cầu chia 6 phần và cần 3/6 m. Hãy chọn thanh 1/3 m, bấm Chia nhỏ vạch (×2) cho đồng bộ rồi chạm lắp cả 2 thanh lên cầu!',
    summaryLines: [
      '1/3 = 2/6, ghép cùng 1/6 được 2/6 + 1/6 = 3/6 (m).',
      'Muốn ghép các thanh gỗ khác vạch chia, ta quy đồng về cùng mẫu số trước!',
    ],
    starsReward: 10,
  },
  {
    id: 3,
    stage: 1,
    stageName: 'Chặng 1: Quy đồng mẫu số',
    title: 'Nhịp 3: Bản Vẽ Kỹ Thuật',
    kind: 'blueprint_equiv',
    gapDen: 6,
    gapTargetNum: 4,
    rulerMaxNum: 6,
    initialPlanks: [],
    fixedBridgePlank: { num: 2, den: 3 },
    engineerIntro:
      'Thanh gỗ 2/3 m đã nằm vừa khít trên khe chia 6 phần! Em hãy quan sát thước đo và chọn số điền vào Bản Vẽ Kỹ Thuật nhé.',
    summaryLines: [
      '2/3 = (2 × 2) / (3 × 2) = 4/6 (m).',
      'Trên cùng một đoạn cầu, 2 phần của /3 trùng khít với 4 phần của /6!',
    ],
    starsReward: 15,
  },
  {
    id: 4,
    stage: 2,
    stageName: 'Chặng 2: Phép trừ phân số',
    title: 'Nhịp 4: Cưa laser cùng mẫu',
    kind: 'saw_same_den',
    gapDen: 6,
    gapTargetNum: 2,
    rulerMaxNum: 6,
    initialPlanks: [
      { id: 'p4', num: 5, den: 6, label: 'Thanh gỗ 5/6 m' },
    ],
    engineerIntro:
      'Thanh gỗ dài 5/6 m nhưng khe cầu chỉ cần 2/6 m. Bật Cưa Laser, chạm cắt bỏ các đoạn thừa rồi chạm lắp thanh gỗ lên cầu!',
    summaryLines: [
      '5/6 − 3/6 = 2/6 (m).',
      'Trừ hai phân số cùng mẫu số: ta lấy tử số trừ tử số và giữ nguyên mẫu số!',
    ],
    starsReward: 15,
  },
  {
    id: 5,
    stage: 2,
    stageName: 'Chặng 2: Phép trừ phân số',
    title: 'Nhịp 5: Cắt phần mối mọt',
    kind: 'saw_sync_termite',
    gapDen: 8,
    gapTargetNum: 5,
    rulerMaxNum: 8,
    initialPlanks: [
      {
        id: 'p5',
        num: 3,
        den: 4,
        syncMultiplier: 2,
        termiteSegmentsInGapDen: 1,
        label: 'Thanh gỗ 3/4 m',
      },
    ],
    engineerIntro:
      'Thanh 3/4 m bị mối mọt 1/8 m ở đầu nên Cưa Laser đang khóa! Hãy bấm Đồng bộ vạch (×2 → /8), cưa bỏ phần mối mọt rồi lắp lên cầu.',
    summaryLines: [
      '3/4 = 6/8; cắt bỏ 1/8 mối mọt còn lại 6/8 − 1/8 = 5/8 (m).',
      'Khi trừ hai phân số khác mẫu số, hãy quy đồng cùng mẫu rồi mới trừ tử số!',
    ],
    starsReward: 15,
  },
  {
    id: 6,
    stage: 2,
    stageName: 'Chặng 2: Phép trừ phân số',
    title: 'Nhịp 6: Chia thanh gỗ nguyên 1 m',
    kind: 'saw_from_whole',
    gapDen: 5,
    gapTargetNum: 3,
    rulerMaxNum: 5,
    initialPlanks: [
      {
        id: 'p6',
        num: 1,
        den: 1,
        isWholeUndivided: true,
        label: 'Thanh gỗ nguyên 1 m',
      },
    ],
    engineerIntro:
      'Em có thanh gỗ nguyên dài 1 m, khe cầu cần 3/5 m. Dùng thanh chia để chia thanh gỗ thành phần bằng nhau, cưa bỏ phần thừa rồi lắp lên cầu!',
    summaryLines: [
      '1 = 5/5; cắt bỏ 2/5 thừa còn lại 5/5 − 2/5 = 3/5 (m).',
      'Số 1 có thể viết thành phân số có tử số và mẫu số bằng nhau (như 5/5)!',
    ],
    starsReward: 20,
  },
  {
    id: 7,
    stage: 3,
    stageName: 'Chặng 3: Phép nhân & Diện tích',
    title: 'Nhịp 7: Lưới diện tích 1m × 1m',
    kind: 'area_grid',
    gapDen: 6,
    gapTargetNum: 2,
    rulerMaxNum: 6,
    initialPlanks: [],
    areaTarget: {
      lengthNum: 2,
      lengthDen: 3,
      widthNum: 1,
      widthDen: 2,
    },
    engineerIntro:
      'Khe cầu cần tấm ván dài 2/3 m và rộng 1/2 m. Chỉnh Chiều dài và Chiều rộng trên lưới vuông 1m × 1m rồi chạm tấm ván lắp lên cầu!',
    summaryLines: [
      '2/3 × 1/2 = (2 × 1) / (3 × 2) = 2/6 (m²).',
      'Nhân hai phân số: ta lấy tử số nhân tử số, mẫu số nhân mẫu số!',
    ],
    starsReward: 20,
  },
  {
    id: 8,
    stage: 3,
    stageName: 'Chặng 3: Phép nhân & Diện tích',
    title: 'Nhịp 8: Ghép liên tiếp nhiều tấm ván',
    kind: 'multiply_natural',
    gapDen: 5,
    gapTargetNum: 6,
    rulerMaxNum: 6,
    initialPlanks: [],
    supplyPlank: {
      num: 2,
      den: 5,
      maxCount: 5,
    },
    engineerIntro:
      'Khe cầu dài 6/5 m. Kho đang có các tấm ván giống nhau dài 2/5 m. Chạm chọn số tấm ván cần thiết để ghép nối tiếp kín khe cầu nhé!',
    summaryLines: [
      '2/5 × 3 = (2 × 3) / 5 = 6/5 (m).',
      'Nhân phân số với số tự nhiên: ta lấy tử số nhân với số tự nhiên và giữ nguyên mẫu số!',
    ],
    starsReward: 20,
  },
  {
    id: 9,
    stage: 3,
    stageName: 'Chặng 3: Phép nhân & Diện tích',
    title: 'Nhịp 9: Thông xe toàn tuyến',
    kind: 'area_then_reduce',
    gapDen: 12,
    gapTargetNum: 6,
    rulerMaxNum: 12,
    initialPlanks: [],
    areaTarget: {
      lengthNum: 3,
      lengthDen: 4,
      widthNum: 2,
      widthDen: 3,
    },
    reduceChoices: [
      { num: 1, den: 3 },
      { num: 1, den: 2 },
      { num: 2, den: 3 },
      { num: 3, den: 4 },
    ],
    reduceTarget: { num: 1, den: 2 },
    engineerIntro:
      'Bước 1: Trên lưới vuông 1m × 1m, hãy tạo tấm ván dài 3/4 m, rộng 2/3 m rồi bấm Xác nhận tấm ván nhé!',
    engineerStep2Intro:
      'Bước 2: Tấm ván 6/12 m² đã sẵn sàng! Chọn đúng phân số tối giản tương ứng trên Bản Vẽ Kỹ Thuật rồi cho xe chạy thử!',
    summaryLines: [
      '3/4 × 2/3 = 6/12 (m²), rút gọn cả tử và mẫu cho 6 được 1/2 (m²).',
      'Xuất sắc! Em đã hoàn thành cả 9 nhịp cầu và thông xe toàn tuyến Hẻm Núi Thác Nước!',
    ],
    starsReward: 25,
  },
];

export function getBridgeLevel(levelId: number): BridgeLevelConfig {
  return BRIDGE_LEVELS.find((lvl) => lvl.id === levelId) ?? BRIDGE_LEVELS[0];
}
