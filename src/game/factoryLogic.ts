import { getFactoryLevel, type SimpleFraction } from './factoryLevels';

export type SlotPart = 'num' | 'den';

export type FactorySpotlightTarget =
  | 'num-slot'
  | 'den-slot'
  | 'number-tile'
  | 'bottle-pour'
  | 'fraction-choice'
  | 'simplify-btn'
  | 'flip-valve'
  | 'jar-toggle'
  | 'tray-toggle'
  | 'divide-tank'
  | 'tier-toggle'
  | 'whole-choice'
  | 'finale-transfer'
  | 'launch-btn';

export interface FactorySnapshot {
  // Slot inputs (Batches 1, 3, 5, 6)
  slotNum: number | null;
  slotDen: number | null;
  activeSlot: SlotPart;

  // Simplification stage (Batches 3, 6)
  simplifiedFraction: SimpleFraction | null;

  // Batch 2: bottles poured (array of bottle indices 0,1,2) & chosen result fraction
  pouredBottles: number[];
  selectedFractionChoice: SimpleFraction | null;

  // Batches 4, 5, 6, 9 Step 2: invert valve flipped
  valveFlipped: boolean;

  // Batch 4: jars placed on conveyor (0..4)
  placedJars: number[];

  // Batch 7: selected orange trays (indices 0,1,2)
  selectedTrays: number[];

  // Batches 8 & 9 Step 1: tank divided into equal tiers & selected tier indices
  tankDivided: boolean;
  selectedTiers: number[];

  // Batches 7, 8, 9 Step 2: selected whole-number confirmation card
  selectedWholeChoice: number | null;

  // Batch 9: 2-step sequential progress
  finaleStep: 1 | 2;
}

export interface FactoryState extends FactorySnapshot {
  levelId: number;
  history: FactorySnapshot[];
}

function captureSnapshot(state: FactoryState): FactorySnapshot {
  return {
    slotNum: state.slotNum,
    slotDen: state.slotDen,
    activeSlot: state.activeSlot,
    simplifiedFraction: state.simplifiedFraction ? { ...state.simplifiedFraction } : null,
    pouredBottles: [...state.pouredBottles],
    selectedFractionChoice: state.selectedFractionChoice
      ? { ...state.selectedFractionChoice }
      : null,
    valveFlipped: state.valveFlipped,
    placedJars: [...state.placedJars],
    selectedTrays: [...state.selectedTrays],
    tankDivided: state.tankDivided,
    selectedTiers: [...state.selectedTiers],
    selectedWholeChoice: state.selectedWholeChoice,
    finaleStep: state.finaleStep,
  };
}

function withHistory(state: FactoryState, patch: Partial<FactorySnapshot>): FactoryState {
  return {
    ...state,
    ...patch,
    history: [...state.history, captureSnapshot(state)],
  };
}

export function createInitialFactoryState(levelId: number): FactoryState {
  const spec = getFactoryLevel(levelId);
  return {
    levelId: spec.id,
    slotNum: null,
    slotDen: null,
    activeSlot: 'num',
    simplifiedFraction: null,
    pouredBottles: [],
    selectedFractionChoice: null,
    valveFlipped: false,
    placedJars: [],
    selectedTrays: [],
    tankDivided: false,
    selectedTiers: [],
    selectedWholeChoice: null,
    finaleStep: 1,
    history: [],
  };
}

export function undoFactoryAction(state: FactoryState): FactoryState {
  if (state.history.length === 0) return state;
  const previous = state.history[state.history.length - 1];
  return {
    ...state,
    ...previous,
    history: state.history.slice(0, -1),
  };
}

export function isFractionEqual(
  a: SimpleFraction | null | undefined,
  b: SimpleFraction | null | undefined
): boolean {
  if (!a || !b) return false;
  return a.num === b.num && a.den === b.den;
}

export function isRawProductEntered(state: FactoryState): boolean {
  const spec = getFactoryLevel(state.levelId);
  if (!spec.rawProduct) return false;
  return state.slotNum === spec.rawProduct.num && state.slotDen === spec.rawProduct.den;
}

export function getActiveSimplifiableFraction(state: FactoryState): SimpleFraction | null {
  const spec = getFactoryLevel(state.levelId);
  if (spec.kind !== 'mul_and_simplify' && spec.kind !== 'div_fraction_whole') return null;
  if (state.simplifiedFraction) return state.simplifiedFraction;
  if (isRawProductEntered(state) && spec.rawProduct) return spec.rawProduct;
  return null;
}

export function getNextValidFactoryDivisor(frac: SimpleFraction | null, options: number[]): number | null {
  if (!frac) return null;
  for (const d of [...options].sort((a, b) => b - a)) {
    if (d > 1 && frac.num % d === 0 && frac.den % d === 0) {
      return d;
    }
  }
  return null;
}

// =========================================================================
// INTERACTIVE STATE TRANSITIONS (ALL SUPPORT UNDO & TAP-TO-RETURN)
// =========================================================================

export function setActiveSlot(state: FactoryState, slot: SlotPart): FactoryState {
  return { ...state, activeSlot: slot };
}

export function pickNumberTile(
  state: FactoryState,
  value: number
): { state: FactoryState; blockedByLock?: boolean; feedback?: string } {
  const spec = getFactoryLevel(state.levelId);

  // Lock guard for Batch 5 & Batch 6: must flip valve first
  if ((spec.kind === 'div_diff_den' || spec.kind === 'div_fraction_whole') && !state.valveFlipped) {
    return {
      state,
      blockedByLock: true,
      feedback:
        spec.kind === 'div_fraction_whole'
          ? 'Khoan đã! Bạn hãy bấm nút "Đổi 2 thành 2/1 & Lật van (↻)" trước rồi mới điền kết quả nhé!'
          : 'Ô đồng hồ đang khóa! Bạn hãy bấm nút "Lật van đảo ngược (↻)" trước rồi mới điền thẻ số nhé!',
    };
  }

  // Once simplified phase has started (e.g. reduced past rawProduct), ignore tile picks unless user resets/undoes
  if (state.simplifiedFraction) {
    return { state };
  }

  const nextNum = state.activeSlot === 'num' ? value : state.slotNum;
  const nextDen = state.activeSlot === 'den' ? value : state.slotDen;
  const nextActive: SlotPart =
    state.activeSlot === 'num' && nextDen === null ? 'den' : state.activeSlot;

  const next = withHistory(state, {
    slotNum: nextNum,
    slotDen: nextDen,
    activeSlot: nextActive,
  });

  // For Batches 3 & 6: when exact rawProduct is filled, initialize simplifiedFraction to rawProduct
  if (
    (spec.kind === 'mul_and_simplify' || spec.kind === 'div_fraction_whole') &&
    spec.rawProduct &&
    nextNum === spec.rawProduct.num &&
    nextDen === spec.rawProduct.den
  ) {
    return {
      state: {
        ...next,
        simplifiedFraction: { ...spec.rawProduct },
      },
    };
  }

  return { state: next };
}

export function clearSlot(state: FactoryState, slot: SlotPart): FactoryState {
  if (state.simplifiedFraction) {
    // Allow clearing raw product if not yet simplified away from rawProduct
    const spec = getFactoryLevel(state.levelId);
    if (spec.rawProduct && isFractionEqual(state.simplifiedFraction, spec.rawProduct)) {
      return withHistory(state, {
        slotNum: slot === 'num' ? null : state.slotNum,
        slotDen: slot === 'den' ? null : state.slotDen,
        activeSlot: slot,
        simplifiedFraction: null,
      });
    }
    return state;
  }

  if (slot === 'num' && state.slotNum === null) return { ...state, activeSlot: 'num' };
  if (slot === 'den' && state.slotDen === null) return { ...state, activeSlot: 'den' };

  return withHistory(state, {
    slotNum: slot === 'num' ? null : state.slotNum,
    slotDen: slot === 'den' ? null : state.slotDen,
    activeSlot: slot,
  });
}

export function applyFactorySimplifyDivisor(
  state: FactoryState,
  divisor: number
): { state: FactoryState; ok: boolean; blockedByLock?: boolean; feedback: string } {
  const spec = getFactoryLevel(state.levelId);

  if (spec.kind === 'div_fraction_whole' && !state.valveFlipped) {
    return {
      state,
      ok: false,
      blockedByLock: true,
      feedback: 'Bạn hãy bấm "Đổi 2 thành 2/1 & Lật van (↻)" trước rồi điền kết quả nhân nhé!',
    };
  }

  const current = getActiveSimplifiableFraction(state);
  if (!current) {
    return {
      state,
      ok: false,
      blockedByLock: true,
      feedback: 'Hãy điền đúng phân số kết quả phép nhân vào đồng hồ trước rồi mới bấm rút gọn nhé!',
    };
  }

  if (spec.targetFraction && isFractionEqual(current, spec.targetFraction)) {
    return {
      state,
      ok: true,
      feedback: `Phân số ${current.num}/${current.den} đã tối giản rồi! Bấm "Khởi động Dây chuyền!" thôi nào!`,
    };
  }

  if (divisor <= 1 || current.num % divisor !== 0 || current.den % divisor !== 0) {
    return {
      state,
      ok: false,
      feedback: `Cả tử số (${current.num}) và mẫu số (${current.den}) chưa cùng chia hết cho ${divisor}. Bạn thử chọn số chia khác nhé!`,
    };
  }

  const nextFrac: SimpleFraction = {
    num: current.num / divisor,
    den: current.den / divisor,
  };
  const nextState = withHistory(state, { simplifiedFraction: nextFrac });

  if (spec.targetFraction && isFractionEqual(nextFrac, spec.targetFraction)) {
    return {
      state: nextState,
      ok: true,
      feedback: `Tuyệt vời! Rút gọn về phân số tối giản ${nextFrac.num}/${nextFrac.den} rồi — bấm "Khởi động Dây chuyền!" ngay nhé!`,
    };
  }

  return {
    state: nextState,
    ok: true,
    feedback: `Đẹp lắm! Đã rút gọn thành ${nextFrac.num}/${nextFrac.den}. Mình có thể rút gọn thêm một bước nữa cho thật gọn nhé!`,
  };
}

export function toggleBottlePour(state: FactoryState, bottleIdx: number): FactoryState {
  const exists = state.pouredBottles.includes(bottleIdx);
  const nextBottles = exists
    ? state.pouredBottles.filter((id) => id !== bottleIdx)
    : [...state.pouredBottles, bottleIdx].sort((a, b) => a - b);

  return withHistory(state, {
    pouredBottles: nextBottles,
    selectedFractionChoice: nextBottles.length < 3 ? null : state.selectedFractionChoice,
  });
}

export function selectFractionChoice(
  state: FactoryState,
  choice: SimpleFraction
): { state: FactoryState; blockedByLock?: boolean; feedback?: string } {
  const spec = getFactoryLevel(state.levelId);
  const required = spec.requiredBottles ?? 3;
  if (state.pouredBottles.length < required) {
    return {
      state,
      blockedByLock: true,
      feedback: `Bạn hãy chạm đưa đủ ${required} chai si-rô dâu (2/5 lít) vào bồn trước rồi mới chọn thẻ kết quả nhé!`,
    };
  }

  const same = isFractionEqual(state.selectedFractionChoice, choice);
  return {
    state: withHistory(state, {
      selectedFractionChoice: same ? null : choice,
    }),
  };
}

export function flipInvertValve(state: FactoryState): FactoryState {
  if (state.valveFlipped) return state;
  return withHistory(state, { valveFlipped: true });
}

export function toggleHoneyJar(
  state: FactoryState,
  jarIdx: number
): { state: FactoryState; blockedByLock?: boolean; feedback?: string } {
  if (!state.valveFlipped) {
    return {
      state,
      blockedByLock: true,
      feedback: 'Băng chuyền lọ đang khóa! Bạn bấm nút "Lật van đảo ngược (↻)" trước để xem phép nhân tương ứng nhé!',
    };
  }
  const exists = state.placedJars.includes(jarIdx);
  const nextJars = exists
    ? state.placedJars.filter((id) => id !== jarIdx)
    : [...state.placedJars, jarIdx].sort((a, b) => a - b);
  return {
    state: withHistory(state, { placedJars: nextJars }),
  };
}

export function toggleOrangeTray(state: FactoryState, trayIdx: number): FactoryState {
  const exists = state.selectedTrays.includes(trayIdx);
  const nextTrays = exists
    ? state.selectedTrays.filter((id) => id !== trayIdx)
    : [...state.selectedTrays, trayIdx].sort((a, b) => a - b);
  return withHistory(state, { selectedTrays: nextTrays });
}

export function divideTankIntoParts(state: FactoryState): FactoryState {
  if (state.tankDivided) return state;
  return withHistory(state, { tankDivided: true });
}

export function toggleTankTier(
  state: FactoryState,
  tierIdx: number
): { state: FactoryState; blockedByLock?: boolean; feedback?: string } {
  if (!state.tankDivided) {
    return {
      state,
      blockedByLock: true,
      feedback: 'Bạn hãy bấm nút "Chia bồn làm 5 phần bằng nhau" trước để thấy rõ số lít mỗi tầng nhé!',
    };
  }
  const exists = state.selectedTiers.includes(tierIdx);
  const nextTiers = exists
    ? state.selectedTiers.filter((id) => id !== tierIdx)
    : [...state.selectedTiers, tierIdx].sort((a, b) => a - b);
  return {
    state: withHistory(state, { selectedTiers: nextTiers }),
  };
}

export function selectWholeChoice(
  state: FactoryState,
  value: number
): { state: FactoryState; blockedByLock?: boolean; feedback?: string } {
  const spec = getFactoryLevel(state.levelId);

  if (spec.kind === 'fraction_of_number_trays' && state.selectedTrays.length === 0) {
    return {
      state,
      blockedByLock: true,
      feedback: 'Bạn hãy chạm chọn các khay cam ở trên trước để đếm số quả cam nhé!',
    };
  }

  if (spec.kind === 'fraction_of_number_tank') {
    if (!state.tankDivided) {
      return {
        state,
        blockedByLock: true,
        feedback: 'Hãy bấm "Chia bồn làm 5 phần bằng nhau" trước rồi chạm chọn 3 tầng sữa nhé!',
      };
    }
    if (state.selectedTiers.length === 0) {
      return {
        state,
        blockedByLock: true,
        feedback: 'Bạn hãy chạm chọn các tầng sữa trên bồn trước rồi mới chọn thẻ số lít nhé!',
      };
    }
  }

  if (spec.kind === 'finale_two_step' && state.finaleStep === 2 && !state.valveFlipped) {
    return {
      state,
      blockedByLock: true,
      feedback: 'Bạn hãy bấm "Lật van đảo ngược (↻)" để đổi 6 : 3/4 thành 6 × 4/3 trước nhé!',
    };
  }

  const same = state.selectedWholeChoice === value;
  return {
    state: withHistory(state, {
      selectedWholeChoice: same ? null : value,
    }),
  };
}

// =========================================================================
// SMART IDLE SPOTLIGHT (6-second idle helper)
// =========================================================================

export function getFactorySpotlightTarget(state: FactoryState): FactorySpotlightTarget {
  const spec = getFactoryLevel(state.levelId);

  switch (spec.kind) {
    case 'mul_two_fractions': {
      if (state.slotNum === null || state.slotDen === null) return 'number-tile';
      return 'launch-btn';
    }
    case 'mul_fraction_whole': {
      if (state.pouredBottles.length < (spec.requiredBottles ?? 3)) return 'bottle-pour';
      if (!state.selectedFractionChoice) return 'fraction-choice';
      return 'launch-btn';
    }
    case 'mul_and_simplify': {
      if (!state.simplifiedFraction) return 'number-tile';
      if (spec.targetFraction && !isFractionEqual(state.simplifiedFraction, spec.targetFraction)) {
        return 'simplify-btn';
      }
      return 'launch-btn';
    }
    case 'div_same_den': {
      if (!state.valveFlipped) return 'flip-valve';
      if (state.placedJars.length === 0) return 'jar-toggle';
      return 'launch-btn';
    }
    case 'div_diff_den': {
      if (!state.valveFlipped) return 'flip-valve';
      if (state.slotNum === null || state.slotDen === null) return 'number-tile';
      return 'launch-btn';
    }
    case 'div_fraction_whole': {
      if (!state.valveFlipped) return 'flip-valve';
      if (!state.simplifiedFraction) return 'number-tile';
      if (spec.targetFraction && !isFractionEqual(state.simplifiedFraction, spec.targetFraction)) {
        return 'simplify-btn';
      }
      return 'launch-btn';
    }
    case 'fraction_of_number_trays': {
      if (state.selectedTrays.length !== (spec.requiredGroups ?? 2)) return 'tray-toggle';
      if (state.selectedWholeChoice === null) return 'whole-choice';
      return 'launch-btn';
    }
    case 'fraction_of_number_tank': {
      if (!state.tankDivided) return 'divide-tank';
      if (state.selectedTiers.length !== (spec.requiredGroups ?? 3)) return 'tier-toggle';
      if (state.selectedWholeChoice === null) return 'whole-choice';
      return 'launch-btn';
    }
    case 'finale_two_step': {
      if (state.finaleStep === 1) {
        if (!state.tankDivided) return 'divide-tank';
        if (state.selectedTiers.length !== (spec.requiredGroups ?? 2)) return 'tier-toggle';
        return 'finale-transfer';
      }
      if (!state.valveFlipped) return 'flip-valve';
      if (state.selectedWholeChoice === null) return 'whole-choice';
      return 'launch-btn';
    }
  }
}

// =========================================================================
// LAUNCH / STEP VALIDATION (NEVER REVEALS EXACT ANSWER ON ERROR)
// =========================================================================

export interface FactoryEvalResult {
  passed: boolean;
  isFinaleStep1Advance?: boolean;
  nextState?: FactoryState;
  feedback: string;
  lockGuideTarget?: FactorySpotlightTarget;
}

export function evaluateFactoryPrimaryAction(state: FactoryState): FactoryEvalResult {
  const spec = getFactoryLevel(state.levelId);

  switch (spec.kind) {
    case 'mul_two_fractions': {
      if (state.slotNum === null || state.slotDen === null) {
        return {
          passed: false,
          lockGuideTarget: 'number-tile',
          feedback: 'Đồng hồ công thức còn ô trống! Bạn chạm chọn thẻ số điền đủ Tử số và Mẫu số nhé!',
        };
      }
      if (
        spec.targetFraction &&
        state.slotNum === spec.targetFraction.num &&
        state.slotDen === spec.targetFraction.den
      ) {
        return {
          passed: true,
          feedback: 'Chuẩn xác! 3/4 × 1/2 = 3/8 lít. Dây chuyền nước cam chạy vù vù nào!',
        };
      }
      return {
        passed: false,
        feedback:
          'Chưa khớp công thức rồi! Bạn kiểm tra lại: lấy tử số nhân tử số (3 × 1) và mẫu số nhân mẫu số (4 × 2) nhé!',
      };
    }

    case 'mul_fraction_whole': {
      const req = spec.requiredBottles ?? 3;
      if (state.pouredBottles.length < req) {
        return {
          passed: false,
          lockGuideTarget: 'bottle-pour',
          feedback: `Bồn mới có ${state.pouredBottles.length}/${req} chai si-rô dâu thôi. Bạn chạm đưa đủ ${req} chai vào bồn trước nhé!`,
        };
      }
      if (!state.selectedFractionChoice) {
        return {
          passed: false,
          lockGuideTarget: 'fraction-choice',
          feedback: 'Đã đổ đủ 3 chai si-rô dâu! Giờ bạn chạm chọn thẻ phân số tổng lượng si-rô trong bồn nhé!',
        };
      }
      if (isFractionEqual(state.selectedFractionChoice, spec.targetFraction)) {
        return {
          passed: true,
          feedback: 'Tuyệt vời! 2/5 × 3 = 6/5 lít si-rô dâu. Khởi động dây chuyền đóng chai thôi!',
        };
      }
      return {
        passed: false,
        feedback:
          'Thẻ kết quả chưa đúng với mực si-rô trên bồn! Khi nhân phân số với số tự nhiên, ta nhân tử số với số tự nhiên và giữ nguyên mẫu số nhé!',
      };
    }

    case 'mul_and_simplify': {
      if (!state.simplifiedFraction) {
        if (state.slotNum === null || state.slotDen === null) {
          return {
            passed: false,
            lockGuideTarget: 'number-tile',
            feedback: 'Bạn hãy điền kết quả nhân trực tiếp của 2/3 × 3/4 vào ô Tử số và Mẫu số trước nhé!',
          };
        }
        return {
          passed: false,
          feedback:
            'Kết quả nhân trực tiếp chưa khớp! Thử nhân lại tử với tử (2 × 3) và mẫu với mẫu (3 × 4) nhé!',
        };
      }
      if (spec.targetFraction && !isFractionEqual(state.simplifiedFraction, spec.targetFraction)) {
        return {
          passed: false,
          lockGuideTarget: 'simplify-btn',
          feedback: `Phân số ${state.simplifiedFraction.num}/${state.simplifiedFraction.den} vẫn còn rút gọn được! Bạn bấm nút chia chung bên dưới để đưa về phân số tối giản nhé!`,
        };
      }
      return {
        passed: true,
        feedback: 'Xuất sắc! 2/3 × 3/4 = 6/12 và rút gọn còn 1/2 lít trà đào hoàn hảo!',
      };
    }

    case 'div_same_den': {
      if (!state.valveFlipped) {
        return {
          passed: false,
          lockGuideTarget: 'flip-valve',
          feedback: 'Van chia đang đóng! Bạn bấm nút "Lật van đảo ngược (↻)" trước để đổi phép chia thành phép nhân nhé!',
        };
      }
      if (state.placedJars.length === 0) {
        return {
          passed: false,
          lockGuideTarget: 'jar-toggle',
          feedback: 'Băng chuyền chưa có lọ mật ong nào! Bạn chạm đặt đủ số lọ 1/4 lít lên băng chuyền nhé!',
        };
      }
      if (state.placedJars.length === spec.expectedWholeAnswer) {
        return {
          passed: true,
          feedback: 'Quá chuẩn! 3/4 : 1/4 = 3/4 × 4/1 = 12/4 = 3 lọ mật ong đầy ắp!',
        };
      }
      return {
        passed: false,
        feedback:
          'Số lọ trên băng chuyền chưa khớp với phép tính 3/4 × 4/1! Bạn kiểm tra lại 12 chia 4 được mấy lọ nhé!',
      };
    }

    case 'div_diff_den': {
      if (!state.valveFlipped) {
        return {
          passed: false,
          lockGuideTarget: 'flip-valve',
          feedback: 'Bạn hãy bấm nút "Lật van đảo ngược (↻)" trước để đổi 2/3 : 3/5 thành phép nhân nhé!',
        };
      }
      if (state.slotNum === null || state.slotDen === null) {
        return {
          passed: false,
          lockGuideTarget: 'number-tile',
          feedback: 'Đồng hồ kết quả còn trống! Bạn chạm thẻ số điền đủ Tử số và Mẫu số cho 2/3 × 5/3 nhé!',
        };
      }
      if (
        spec.targetFraction &&
        state.slotNum === spec.targetFraction.num &&
        state.slotDen === spec.targetFraction.den
      ) {
        return {
          passed: true,
          feedback: 'Tuyệt vời! 2/3 : 3/5 = 2/3 × 5/3 = 10/9 lít sinh tố xoài!',
        };
      }
      return {
        passed: false,
        feedback:
          'Phân số chưa đúng rồi! Hãy nhân tử với tử (2 × 5) và mẫu với mẫu (3 × 3) sau khi đã lật van nhé!',
      };
    }

    case 'div_fraction_whole': {
      if (!state.valveFlipped) {
        return {
          passed: false,
          lockGuideTarget: 'flip-valve',
          feedback: 'Bạn hãy bấm nút "Đổi 2 thành 2/1 & Lật van (↻)" trước để chuyển phép chia thành phép nhân nhé!',
        };
      }
      if (!state.simplifiedFraction) {
        if (state.slotNum === null || state.slotDen === null) {
          return {
            passed: false,
            lockGuideTarget: 'number-tile',
            feedback: 'Hãy điền kết quả nhân trực tiếp của 4/5 × 1/2 vào ô Tử số và Mẫu số trước nhé!',
          };
        }
        return {
          passed: false,
          feedback:
            'Kết quả nhân 4/5 × 1/2 chưa khớp! Bạn kiểm tra lại tử số (4 × 1) và mẫu số (5 × 2) nhé!',
        };
      }
      if (spec.targetFraction && !isFractionEqual(state.simplifiedFraction, spec.targetFraction)) {
        return {
          passed: false,
          lockGuideTarget: 'simplify-btn',
          feedback: `Phân số ${state.simplifiedFraction.num}/${state.simplifiedFraction.den} vẫn còn rút gọn được! Hãy bấm nút rút gọn để đưa về phân số tối giản nhé!`,
        };
      }
      return {
        passed: true,
        feedback: 'Hoàn hảo! 4/5 : 2 = 4/5 × 1/2 = 4/10 và rút gọn còn 2/5 lít mỗi bình!',
      };
    }

    case 'fraction_of_number_trays': {
      const reqGroups = spec.requiredGroups ?? 2;
      if (state.selectedTrays.length !== reqGroups) {
        return {
          passed: false,
          lockGuideTarget: 'tray-toggle',
          feedback: `Công thức cần lấy 2/3 số cam (tức là ${reqGroups} trong 3 khay đều nhau). Bạn kiểm tra lại số khay đang chọn nhé!`,
        };
      }
      if (state.selectedWholeChoice === null) {
        return {
          passed: false,
          lockGuideTarget: 'whole-choice',
          feedback: 'Đã chọn đúng 2 khay cam! Giờ bạn chạm vào thẻ số quả cam tương ứng để xác nhận nhé!',
        };
      }
      if (state.selectedWholeChoice === spec.expectedQuantity) {
        return {
          passed: true,
          feedback: 'Chuẩn xác! 2/3 của 12 quả cam là 8 quả cam tươi ngon!',
        };
      }
      return {
        passed: false,
        feedback:
          'Số quả cam trên thẻ chưa khớp với 2 khay đã chọn! Mỗi khay có 4 quả cam, vậy 2 khay có bao nhiêu quả nhỉ?',
      };
    }

    case 'fraction_of_number_tank': {
      if (!state.tankDivided) {
        return {
          passed: false,
          lockGuideTarget: 'divide-tank',
          feedback: 'Bạn hãy bấm nút "Chia bồn làm 5 phần bằng nhau" trước để xem rõ mỗi tầng có bao nhiêu lít sữa nhé!',
        };
      }
      const reqTiers = spec.requiredGroups ?? 3;
      if (state.selectedTiers.length !== reqTiers) {
        return {
          passed: false,
          lockGuideTarget: 'tier-toggle',
          feedback: `Công thức cần chiết 3/5 bồn sữa (tức là ${reqTiers} trong 5 tầng bằng nhau). Bạn chọn lại số tầng sáng trên bồn nhé!`,
        };
      }
      if (state.selectedWholeChoice === null) {
        return {
          passed: false,
          lockGuideTarget: 'whole-choice',
          feedback: 'Đã chọn đúng 3 tầng sữa! Hãy chạm thẻ số lít tương ứng bên dưới để xác nhận nhé!',
        };
      }
      if (state.selectedWholeChoice === spec.expectedQuantity) {
        return {
          passed: true,
          feedback: 'Quá đỉnh! 3/5 của 20 lít sữa tươi là 12 lít sữa thơm béo!',
        };
      }
      return {
        passed: false,
        feedback:
          'Số lít trên thẻ chưa khớp với 3 tầng đã chọn! Mỗi tầng có 4 lít sữa, vậy 3 tầng có tổng bao nhiêu lít nhỉ?',
      };
    }

    case 'finale_two_step': {
      if (state.finaleStep === 1) {
        if (!state.tankDivided) {
          return {
            passed: false,
            lockGuideTarget: 'divide-tank',
            feedback: 'Bước 1: Bạn bấm nút "Chia bồn làm 5 phần bằng nhau" trước để biết mỗi phần có bao nhiêu lít nước chanh nhé!',
          };
        }
        const reqTiers = spec.requiredGroups ?? 2;
        if (state.selectedTiers.length !== reqTiers) {
          return {
            passed: false,
            lockGuideTarget: 'tier-toggle',
            feedback: `Công thức cần trích 2/5 bồn nước chanh 15 lít. Bạn chạm chọn đúng ${reqTiers} tầng trên bồn nhé!`,
          };
        }
        // Advance cleanly to Step 2 (hides Step 1 completely)
        const step2State: FactoryState = {
          ...state,
          finaleStep: 2,
          valveFlipped: false,
          selectedWholeChoice: null,
          history: [],
        };
        return {
          passed: false,
          isFinaleStep1Advance: true,
          nextState: step2State,
          feedback:
            'Bước 2: Đã chuyển 6 lít nước chanh sang máy đóng chai! Hãy rót 6 lít vào các chai 3/4 lít (6 : 3/4): bấm "Lật van đảo ngược (↻)" rồi chọn số chai nhé!',
        };
      }

      // Step 2: 6 : 3/4 = 6 × 4/3 = 24/3 = 8 bottles
      if (!state.valveFlipped) {
        return {
          passed: false,
          lockGuideTarget: 'flip-valve',
          feedback: 'Bước 2: Bạn hãy bấm nút "Lật van đảo ngược (↻)" trước để đổi 6 : 3/4 thành 6 × 4/3 nhé!',
        };
      }
      if (state.selectedWholeChoice === null) {
        return {
          passed: false,
          lockGuideTarget: 'whole-choice',
          feedback: 'Van đã lật thành 6 × 4/3! Bạn chọn thẻ số chai nước chanh tương ứng nhé!',
        };
      }
      if (state.selectedWholeChoice === spec.expectedWholeAnswer) {
        return {
          passed: true,
          feedback: 'CHÚC MỪNG! 6 : 3/4 = 6 × 4/3 = 24/3 = 8 chai nước chanh hoàn hảo! Xưởng Pha Chế hoàn thành xuất sắc!',
        };
      }
      return {
        passed: false,
        feedback:
          'Số chai chưa khớp rồi! Bạn tính lại 6 × 4 = 24, rồi lấy 24 chia 3 được bao nhiêu chai nhé!',
      };
    }
  }
}
