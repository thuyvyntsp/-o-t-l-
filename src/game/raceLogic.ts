import {
  getRaceLevel,
  type RaceLevelSpec,
  type SimpleFraction,
  type SortCarSpec,
} from './raceLevels';

export type CompareSign = '>' | '<' | '=';
export type CompareGate = '<1' | '=1' | '>1';
export type LaneId = 'A' | 'B';
export type CarId = SortCarSpec['id'];
export type SlotPart = 'num' | 'den';

export interface RaceSnapshot {
  // Simplify bar (Laps 1, 2 & Lap 9 Step 1)
  currentFraction: SimpleFraction;
  appliedDivisors: number[];

  // Inspection board (Lap 3)
  inspectionNum: number | null;
  inspectionDen: number | null;
  activeInspectionSlot: SlotPart;

  // Dual-lane compare (Laps 4 & 6)
  selectedSign: CompareSign | null;
  selectedLane: LaneId | null;
  laneASynced: boolean;

  // Compare to 1 sequential (Lap 5)
  compareOneIndex: number; // 0, 1, 2, or 3 (all done)
  openedGates: CompareGate[];

  // Reciprocal gate (Lap 7 & Lap 9 Step 2)
  reciprocalNum: number | null;
  reciprocalDen: number | null;
  activeReciprocalSlot: SlotPart;
  cardFlipped: boolean;

  // Sort 3 cars (Lap 8)
  carsSyncedToEighths: boolean;
  podiumSlots: [CarId | null, CarId | null, CarId | null];

  // Finale (Lap 9)
  finaleStep: 1 | 2;
}

export interface RaceState extends RaceSnapshot {
  levelId: number;
  history: RaceSnapshot[];
}

export interface DivisorActionResult {
  accepted: boolean;
  nextState: RaceState;
  message: string;
}

export interface CompareGateResult {
  accepted: boolean;
  nextState: RaceState;
  completedAllCards: boolean;
  message: string;
}

export interface LaneSelectResult {
  accepted: boolean;
  locked: boolean;
  nextState: RaceState;
  message: string;
}

export interface FinaleStepResult {
  advanced: boolean;
  nextState: RaceState;
  message: string;
}

export interface RaceLaunchEvaluation {
  passed: boolean;
  locked: boolean;
  lockTargetId?: string;
  feedback: string;
  summaryLines?: [string, string];
  winningLane?: LaneId;
}

export type RaceSpotlightTarget =
  | 'divisor-valid'
  | 'inspection-tiles'
  | 'compare-sign'
  | 'lane-sync'
  | 'lane-pick'
  | 'gate-pick'
  | 'flip-card'
  | 'sync-eighths'
  | 'podium-car'
  | 'finale-confirm'
  | 'launch-btn';

function takeSnapshot(state: RaceState): RaceSnapshot {
  return {
    currentFraction: { ...state.currentFraction },
    appliedDivisors: [...state.appliedDivisors],
    inspectionNum: state.inspectionNum,
    inspectionDen: state.inspectionDen,
    activeInspectionSlot: state.activeInspectionSlot,
    selectedSign: state.selectedSign,
    selectedLane: state.selectedLane,
    laneASynced: state.laneASynced,
    compareOneIndex: state.compareOneIndex,
    openedGates: [...state.openedGates],
    reciprocalNum: state.reciprocalNum,
    reciprocalDen: state.reciprocalDen,
    activeReciprocalSlot: state.activeReciprocalSlot,
    cardFlipped: state.cardFlipped,
    carsSyncedToEighths: state.carsSyncedToEighths,
    podiumSlots: [...state.podiumSlots] as [CarId | null, CarId | null, CarId | null],
    finaleStep: state.finaleStep,
  };
}

function pushHistory(state: RaceState, nextPatch: Partial<RaceSnapshot>): RaceState {
  const prev = takeSnapshot(state);
  return {
    ...state,
    ...nextPatch,
    history: [...state.history, prev],
  };
}

export function createInitialRaceState(levelId: number): RaceState {
  const spec = getRaceLevel(levelId);
  const startFrac = spec.startFraction
    ? { ...spec.startFraction }
    : spec.originalFraction
      ? { ...spec.originalFraction }
      : { num: 1, den: 2 };

  return {
    levelId: spec.id,
    currentFraction: startFrac,
    appliedDivisors: [],
    inspectionNum: null,
    inspectionDen: null,
    activeInspectionSlot: 'num',
    selectedSign: null,
    selectedLane: null,
    laneASynced: false,
    compareOneIndex: 0,
    openedGates: [],
    reciprocalNum: null,
    reciprocalDen: null,
    activeReciprocalSlot: 'num',
    cardFlipped: false,
    carsSyncedToEighths: false,
    podiumSlots: [null, null, null],
    finaleStep: 1,
    history: [],
  };
}

export function resetRaceState(levelId: number): RaceState {
  return createInitialRaceState(levelId);
}

export function undoRaceState(state: RaceState): RaceState {
  if (state.history.length === 0) return state;
  const previous = state.history[state.history.length - 1];
  return {
    levelId: state.levelId,
    ...previous,
    currentFraction: { ...previous.currentFraction },
    appliedDivisors: [...previous.appliedDivisors],
    openedGates: [...previous.openedGates],
    podiumSlots: [...previous.podiumSlots] as [CarId | null, CarId | null, CarId | null],
    history: state.history.slice(0, -1),
  };
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function isFullySimplified(frac: SimpleFraction): boolean {
  return gcd(frac.num, frac.den) === 1;
}

// --- LAPS 1, 2 & LAP 9 STEP 1: SIMPLIFY BAR ---

export function applyFuelDivisor(state: RaceState, divisor: number): DivisorActionResult {
  const spec = getRaceLevel(state.levelId);
  const validContext =
    spec.kind === 'simplify_bar' || (spec.kind === 'finale_two_step' && state.finaleStep === 1);
  if (!validContext || divisor <= 1) {
    return { accepted: false, nextState: state, message: 'Không thể chia ở bước này.' };
  }

  const { num, den } = state.currentFraction;

  if (isFullySimplified(state.currentFraction)) {
    return {
      accepted: false,
      nextState: state,
      message: `Phân số ${num}/${den} đã tối giản rồi! Bấm nút xác nhận phía dưới nhé!`,
    };
  }

  if (num % divisor !== 0 || den % divisor !== 0) {
    return {
      accepted: false,
      nextState: state,
      message: 'Cả tử số và mẫu số phải cùng chia hết nhé!',
    };
  }

  const nextFraction: SimpleFraction = {
    num: num / divisor,
    den: den / divisor,
  };
  const nextState = pushHistory(state, {
    currentFraction: nextFraction,
    appliedDivisors: [...state.appliedDivisors, divisor],
  });

  const done = isFullySimplified(nextFraction);
  const message = done
    ? `Tuyệt vời! ${num}/${den} chia cả tử và mẫu cho ${divisor} thành ${nextFraction.num}/${nextFraction.den} (tối giản rồi)!`
    : `Hay lắm! Gộp được thành ${nextFraction.num}/${nextFraction.den}. Em có thể rút gọn tiếp cho gọn nhất nhé!`;

  return { accepted: true, nextState, message };
}

// --- LAP 3: REVERSE INSPECTION BOARD ---

export function setInspectionSlot(state: RaceState, slot: SlotPart): RaceState {
  if (state.activeInspectionSlot === slot) return state;
  return { ...state, activeInspectionSlot: slot };
}

export function pickInspectionNumber(state: RaceState, value: number): RaceState {
  if (state.activeInspectionSlot === 'num') {
    const nextSlot: SlotPart = state.inspectionDen === null ? 'den' : 'num';
    return pushHistory(state, {
      inspectionNum: value,
      activeInspectionSlot: nextSlot,
    });
  }
  return pushHistory(state, {
    inspectionDen: value,
    activeInspectionSlot: state.inspectionNum === null ? 'num' : 'den',
  });
}

export function clearInspectionSlot(state: RaceState, slot: SlotPart): RaceState {
  if (slot === 'num' && state.inspectionNum === null) return state;
  if (slot === 'den' && state.inspectionDen === null) return state;
  const nextNum = slot === 'num' ? null : state.inspectionNum;
  const nextDen = slot === 'den' ? null : state.inspectionDen;
  return pushHistory(state, {
    inspectionNum: nextNum,
    inspectionDen: nextDen,
    activeInspectionSlot: nextNum === null && nextDen === null ? 'num' : slot,
  });
}

// --- LAPS 4 & 6: COMPARE LANES ---

export function selectCompareSign(state: RaceState, sign: CompareSign): RaceState {
  const nextSign = state.selectedSign === sign ? null : sign;
  return pushHistory(state, { selectedSign: nextSign });
}

export function syncCompareLaneA(state: RaceState): RaceState {
  if (state.laneASynced) return state;
  return pushHistory(state, { laneASynced: true });
}

export function selectCompareLane(state: RaceState, lane: LaneId): LaneSelectResult {
  const spec = getRaceLevel(state.levelId);
  if (spec.requiresLaneASync && !state.laneASynced) {
    return {
      accepted: false,
      locked: true,
      nextState: state,
      message: 'Hai làn đang khác vạch chia! Bấm "Đồng bộ vạch (×2 → /6)" ở Làn A trước nhé!',
    };
  }
  const nextLane = state.selectedLane === lane ? null : lane;
  const nextState = pushHistory(state, { selectedLane: nextLane });
  const label = lane === 'A' ? spec.laneA?.label ?? 'Làn A' : spec.laneB?.label ?? 'Làn B';
  return {
    accepted: true,
    locked: false,
    nextState,
    message: nextLane
      ? `Đã chọn ${label}! Sẵn sàng thì bấm "Bấm Ga Xuất Phát!" nhé!`
      : 'Đã bỏ chọn làn, chạm lại làn lớn hơn nhé!',
  };
}

// --- LAP 5: COMPARE TO 1 (SEQUENTIAL 1 CARD PER TURN) ---

export function chooseGateForCurrentCard(state: RaceState, gate: CompareGate): CompareGateResult {
  const spec = getRaceLevel(state.levelId);
  const cards = spec.compareOneCards ?? [];
  const currentCard = cards[state.compareOneIndex];
  if (!currentCard) {
    return {
      accepted: true,
      nextState: state,
      completedAllCards: true,
      message: 'Cả 3 cổng đã mở sáng rực! Bấm "Bấm Ga Xuất Phát!" thôi nào!',
    };
  }

  if (gate !== currentCard.expectedGate) {
    return {
      accepted: false,
      nextState: state,
      completedAllCards: false,
      message: currentCard.hint,
    };
  }

  const nextIndex = state.compareOneIndex + 1;
  const nextOpened = state.openedGates.includes(gate)
    ? state.openedGates
    : [...state.openedGates, gate];
  const nextState = pushHistory(state, {
    compareOneIndex: nextIndex,
    openedGates: nextOpened,
  });
  const completedAll = nextIndex >= cards.length;
  const { num, den } = currentCard.fraction;
  const gateText = gate === '<1' ? 'Bé hơn 1' : gate === '=1' ? 'Bằng 1' : 'Lớn hơn 1';

  return {
    accepted: true,
    nextState,
    completedAllCards: completedAll,
    message: completedAll
      ? `Chuẩn luôn! ${num}/${den} ${gateText.toLowerCase()}. Cả 3 cổng đã mở — bấm ga xuất phát thôi!`
      : `Chính xác! ${num}/${den} ${gateText.toLowerCase()}. Tiếp tục với thẻ năng lượng kế tiếp nhé!`,
  };
}

// --- LAP 7 & LAP 9 STEP 2: RECIPROCAL GATE ---

export function flipReciprocalCard(state: RaceState): RaceState {
  const spec = getRaceLevel(state.levelId);
  const lock = spec.lockFraction;
  if (!lock) return state;

  const nextFlipped = !state.cardFlipped;
  if (nextFlipped) {
    return pushHistory(state, {
      cardFlipped: true,
      reciprocalNum: lock.den,
      reciprocalDen: lock.num,
    });
  }
  return pushHistory(state, {
    cardFlipped: false,
    reciprocalNum: null,
    reciprocalDen: null,
    activeReciprocalSlot: 'num',
  });
}

export function setReciprocalSlot(state: RaceState, slot: SlotPart): RaceState {
  if (state.activeReciprocalSlot === slot) return state;
  return { ...state, activeReciprocalSlot: slot };
}

export function pickReciprocalNumber(state: RaceState, value: number): RaceState {
  if (state.activeReciprocalSlot === 'num') {
    const nextSlot: SlotPart = state.reciprocalDen === null ? 'den' : 'num';
    return pushHistory(state, {
      reciprocalNum: value,
      activeReciprocalSlot: nextSlot,
    });
  }
  return pushHistory(state, {
    reciprocalDen: value,
    activeReciprocalSlot: state.reciprocalNum === null ? 'num' : 'den',
  });
}

export function clearReciprocalSlot(state: RaceState, slot: SlotPart): RaceState {
  if (slot === 'num' && state.reciprocalNum === null) return state;
  if (slot === 'den' && state.reciprocalDen === null) return state;
  const nextNum = slot === 'num' ? null : state.reciprocalNum;
  const nextDen = slot === 'den' ? null : state.reciprocalDen;
  return pushHistory(state, {
    reciprocalNum: nextNum,
    reciprocalDen: nextDen,
    cardFlipped: false,
    activeReciprocalSlot: nextNum === null && nextDen === null ? 'num' : slot,
  });
}

// --- LAP 8: SORT 3 CARS SMALLEST TO LARGEST ---

export function syncSortCarsToEighths(state: RaceState): RaceState {
  if (state.carsSyncedToEighths) return state;
  return pushHistory(state, { carsSyncedToEighths: true });
}

export function toggleCarOnPodium(state: RaceState, carId: CarId): RaceState {
  const existingIdx = state.podiumSlots.indexOf(carId);
  const nextSlots: [CarId | null, CarId | null, CarId | null] = [...state.podiumSlots];

  if (existingIdx !== -1) {
    // Tap-to-Return: remove from podium
    nextSlots[existingIdx] = null;
    return pushHistory(state, { podiumSlots: nextSlots });
  }

  // Tap-to-Move: place into first open slot
  const openIdx = nextSlots.indexOf(null);
  if (openIdx === -1) return state;
  nextSlots[openIdx] = carId;
  return pushHistory(state, { podiumSlots: nextSlots });
}

export function removeCarFromPodiumSlot(state: RaceState, slotIndex: 0 | 1 | 2): RaceState {
  if (state.podiumSlots[slotIndex] === null) return state;
  const nextSlots: [CarId | null, CarId | null, CarId | null] = [...state.podiumSlots];
  nextSlots[slotIndex] = null;
  return pushHistory(state, { podiumSlots: nextSlots });
}

// --- LAP 9: FINALE STEP 1 -> STEP 2 ---

export function confirmFinaleStep1(state: RaceState): FinaleStepResult {
  const spec = getRaceLevel(state.levelId);
  if (spec.kind !== 'finale_two_step' || state.finaleStep !== 1 || !spec.targetFraction) {
    return { advanced: false, nextState: state, message: 'Động cơ đã được xác nhận!' };
  }

  const { num, den } = state.currentFraction;
  if (num !== spec.targetFraction.num || den !== spec.targetFraction.den) {
    return {
      advanced: false,
      nextState: state,
      message: 'Thanh 6/10 vẫn còn rút gọn được! Hãy bấm nút chia chung thích hợp trước khi xác nhận nhé!',
    };
  }

  const nextState = pushHistory(state, {
    finaleStep: 2,
    reciprocalNum: null,
    reciprocalDen: null,
    cardFlipped: false,
    activeReciprocalSlot: 'num',
  });

  return {
    advanced: true,
    nextState,
    message:
      'Bước 2: Động cơ đã tinh gọn thành 3/5! Hãy tạo phân số đảo ngược của 3/5 để mở Cổng Đích rồi bấm ga về đích!',
  };
}

// --- EVALUATE LAUNCH ("BẤM GA XUẤT PHÁT!" / "BẤM GA VỀ ĐÍCH!") ---

export function evaluateRaceLaunch(state: RaceState): RaceLaunchEvaluation {
  const spec: RaceLevelSpec = getRaceLevel(state.levelId);

  switch (spec.kind) {
    case 'simplify_bar': {
      const target = spec.targetFraction!;
      if (state.currentFraction.num === target.num && state.currentFraction.den === target.den) {
        return {
          passed: true,
          locked: false,
          feedback: 'Chuẩn xác! Xe lao vút qua vạch đích!',
          summaryLines: spec.summaryLines,
        };
      }
      return {
        passed: false,
        locked: false,
        feedback: `Thanh nhiên liệu ${state.currentFraction.num}/${state.currentFraction.den} vẫn còn rút gọn được nữa. Em hãy bấm nút chia chung để gộp gọn nhất nhé!`,
      };
    }

    case 'inspection_board': {
      const target = spec.targetFraction!;
      if (state.inspectionNum === null || state.inspectionDen === null) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'inspection-tiles',
          feedback: 'Em hãy điền đủ cả Tử số và Mẫu số trên Bảng Kiểm Định trước khi xuất phát nhé!',
        };
      }
      if (state.inspectionNum === target.num && state.inspectionDen === target.den) {
        return {
          passed: true,
          locked: false,
          feedback: 'Bảng Kiểm Định khớp hoàn toàn! Xe xuất phát cực nhanh!',
          summaryLines: spec.summaryLines,
        };
      }
      if (state.inspectionNum === 8 && state.inspectionDen === 12) {
        return {
          passed: false,
          locked: false,
          feedback: '8/12 là phân số ban đầu, em hãy đếm số phần lớn màu xanh trên tổng số phần lớn đã gộp nhé!',
        };
      }
      return {
        passed: false,
        locked: false,
        feedback: 'Chưa khớp rồi! Nhìn thanh đã gộp: có mấy phần lớn được tô màu trong tổng số mấy phần bằng nhau?',
      };
    }

    case 'compare_same_den': {
      if (!state.selectedSign) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'compare-sign',
          feedback: 'Em hãy chọn dấu so sánh (>, < hoặc =) giữa hai phân số trước nhé!',
        };
      }
      if (!state.selectedLane) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'lane-pick',
          feedback: 'Em hãy chạm chọn làn đua có năng lượng lớn hơn trước khi bấm ga nhé!',
        };
      }
      const signOk = state.selectedSign === spec.expectedSign;
      const laneOk = state.selectedLane === spec.expectedWinningLane;
      if (signOk && laneOk) {
        return {
          passed: true,
          locked: false,
          winningLane: spec.expectedWinningLane,
          feedback: 'Quá chuẩn! Chọn đúng làn năng lượng lớn hơn rồi!',
          summaryLines: spec.summaryLines,
        };
      }
      if (!signOk && laneOk) {
        return {
          passed: false,
          locked: false,
          feedback: 'Em chọn đúng làn mạnh hơn rồi, nhưng hãy kiểm tra lại dấu so sánh giữa 5/7 và 3/7 nhé!',
        };
      }
      return {
        passed: false,
        locked: false,
        feedback: 'Cùng mẫu số 7 thì phân số nào có tử số lớn hơn sẽ có thanh năng lượng dài hơn. Thử kiểm tra lại nhé!',
      };
    }

    case 'compare_one_seq': {
      const totalCards = spec.compareOneCards?.length ?? 3;
      if (state.compareOneIndex < totalCards) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'gate-pick',
          feedback: `Còn ${totalCards - state.compareOneIndex} thẻ năng lượng chưa chọn cổng! Hãy mở hết 3 cổng trước khi bấm ga nhé!`,
        };
      }
      return {
        passed: true,
        locked: false,
        feedback: 'Cả 3 cổng đều mở xanh! Xe phóng vèo qua vạch đích!',
        summaryLines: spec.summaryLines,
      };
    }

    case 'compare_diff_den': {
      if (spec.requiresLaneASync && !state.laneASynced) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'lane-sync',
          feedback: 'Hai làn đang khác vạch chia! Bấm "Đồng bộ vạch (×2 → /6)" ở Làn A trước nhé!',
        };
      }
      if (!state.selectedLane) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'lane-pick',
          feedback: 'Các vạch đã khớp cùng mẫu số 6 rồi! Chạm chọn làn dài hơn rồi bấm ga nhé!',
        };
      }
      if (state.selectedLane === spec.expectedWinningLane) {
        return {
          passed: true,
          locked: false,
          winningLane: spec.expectedWinningLane,
          feedback: 'Tuyệt vời! Đồng bộ mẫu số xong là nhìn ra làn mạnh hơn ngay!',
          summaryLines: spec.summaryLines,
        };
      }
      return {
        passed: false,
        locked: false,
        feedback: 'Làn này ngắn hơn làn còn lại rồi! Khi cùng mẫu số 6, hãy so sánh tử số của hai làn nhé!',
      };
    }

    case 'reciprocal_gate': {
      const expected = spec.expectedReciprocal!;
      if (state.reciprocalNum === null || state.reciprocalDen === null) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'flip-card',
          feedback: 'Em hãy bấm "Xoay lật thẻ (↻)" hoặc ghép đủ Tử số và Mẫu số để mở Cổng Đảo Ngược nhé!',
        };
      }
      if (state.reciprocalNum === expected.num && state.reciprocalDen === expected.den) {
        return {
          passed: true,
          locked: false,
          feedback: 'Cổng Tăng Tốc đã mở khóa! Xe bứt tốc về đích!',
          summaryLines: spec.summaryLines,
        };
      }
      return {
        passed: false,
        locked: false,
        feedback: 'Chưa mở được cổng! Nhớ nhé: phân số đảo ngược là đổi chỗ Tử số và Mẫu số cho nhau.',
      };
    }

    case 'sort_three_cars': {
      if (state.podiumSlots.some((s) => s === null)) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'podium-car',
          feedback: 'Hãy chạm vào cả 3 xe để xếp đủ 3 ô xuất phát từ bé đến lớn trước khi bấm ga nhé!',
        };
      }
      const expected = spec.expectedCarOrder!;
      const allMatch = expected.every((carId, i) => state.podiumSlots[i] === carId);
      if (allMatch) {
        return {
          passed: true,
          locked: false,
          feedback: 'Đội hình từ bé đến lớn chuẩn không cần chỉnh! Cả 3 xe cùng xuất phát!',
          summaryLines: spec.summaryLines,
        };
      }
      return {
        passed: false,
        locked: false,
        feedback: state.carsSyncedToEighths
          ? 'Thứ tự chưa tăng dần từ bé đến lớn! Hãy so các tử số khi cùng mẫu số 8 rồi chạm xe trên bục để đổi chỗ nhé!'
          : 'Thứ tự chưa đúng từ bé đến lớn! Bấm "Đồng bộ vạch (/8)" để nhìn rõ vạch đo của cả 3 xe nhé!',
      };
    }

    case 'finale_two_step': {
      if (state.finaleStep === 1) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'finale-confirm',
          feedback: 'Hoàn thành Bước 1 tinh gọn động cơ trước đã nhé!',
        };
      }
      const expected = spec.expectedReciprocal!;
      if (state.reciprocalNum === null || state.reciprocalDen === null) {
        return {
          passed: false,
          locked: true,
          lockTargetId: 'flip-card',
          feedback: 'Hãy xoay lật thẻ hoặc điền phân số đảo ngược của 3/5 để mở Cổng Đích nhé!',
        };
      }
      if (state.reciprocalNum === expected.num && state.reciprocalDen === expected.den) {
        return {
          passed: true,
          locked: false,
          feedback: 'VÔ ĐỊCH RỒI! Cổng Đích mở toang, xe lao qua cờ ca-rô rực rỡ!',
          summaryLines: spec.summaryLines,
        };
      }
      return {
        passed: false,
        locked: false,
        feedback: 'Cổng Đích chưa khớp mã! Phân số đảo ngược của 3/5 sẽ đổi tử số và mẫu số cho nhau nhé!',
      };
    }
  }
}

// --- 6-SECOND IDLE SPOTLIGHT TARGET ---

export function getRecommendedRaceTarget(state: RaceState): RaceSpotlightTarget {
  const spec = getRaceLevel(state.levelId);

  switch (spec.kind) {
    case 'simplify_bar': {
      const target = spec.targetFraction!;
      if (state.currentFraction.num === target.num && state.currentFraction.den === target.den) {
        return 'launch-btn';
      }
      return 'divisor-valid';
    }
    case 'inspection_board': {
      if (state.inspectionNum !== null && state.inspectionDen !== null) {
        return 'launch-btn';
      }
      return 'inspection-tiles';
    }
    case 'compare_same_den': {
      if (!state.selectedSign) return 'compare-sign';
      if (!state.selectedLane) return 'lane-pick';
      return 'launch-btn';
    }
    case 'compare_one_seq': {
      const total = spec.compareOneCards?.length ?? 3;
      return state.compareOneIndex < total ? 'gate-pick' : 'launch-btn';
    }
    case 'compare_diff_den': {
      if (!state.laneASynced) return 'lane-sync';
      if (!state.selectedLane) return 'lane-pick';
      return 'launch-btn';
    }
    case 'reciprocal_gate': {
      if (state.reciprocalNum !== null && state.reciprocalDen !== null) {
        return 'launch-btn';
      }
      return 'flip-card';
    }
    case 'sort_three_cars': {
      if (!state.carsSyncedToEighths && state.podiumSlots.every((s) => s === null)) {
        return 'sync-eighths';
      }
      if (state.podiumSlots.some((s) => s === null)) {
        return 'podium-car';
      }
      return 'launch-btn';
    }
    case 'finale_two_step': {
      if (state.finaleStep === 1) {
        const target = spec.targetFraction!;
        if (state.currentFraction.num === target.num && state.currentFraction.den === target.den) {
          return 'finale-confirm';
        }
        return 'divisor-valid';
      }
      if (state.reciprocalNum !== null && state.reciprocalDen !== null) {
        return 'launch-btn';
      }
      return 'flip-card';
    }
  }
}

export function getNextValidDivisor(state: RaceState): number | null {
  const spec = getRaceLevel(state.levelId);
  const options = spec.divisorOptions ?? [];
  const { num, den } = state.currentFraction;
  if (isFullySimplified(state.currentFraction)) return null;
  // Prefer the largest common divisor available for fastest simplification highlight
  const valid = options.filter((d) => num % d === 0 && den % d === 0);
  if (valid.length === 0) return null;
  return valid[valid.length - 1];
}
