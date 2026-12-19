import { getBridgeLevel, type BridgeLevelConfig } from './bridgeLevels';
import type { Fraction } from './types';

export interface WorkbenchPlank {
  id: string;
  num: number;
  den: number;
  originalNum: number;
  originalDen: number;
  placedOnBridge: boolean;
  isWholeUndivided: boolean;
  /** Number of segments already cut off into the scrap bin (in current den units). */
  cutSegments: number;
  /** Termite-eaten segments on the right end (expressed in gapDen units). */
  termiteSegmentsInGapDen: number;
  syncMultiplier?: number;
  /** True once subdivided/synced to match gapDen. */
  hasBeenSynced: boolean;
}

export interface AreaGridState {
  lengthDen: number;
  lengthNum: number;
  widthDen: number;
  widthNum: number;
  placedOnBridge: boolean;
}

export interface BlueprintState {
  num: number | null;
  den: number | null;
  activeSlot: 'num' | 'den';
}

export type GuideTargetId =
  | 'btn-subdivide'
  | 'btn-saw'
  | 'btn-divide-whole'
  | 'btn-test'
  | 'btn-confirm-board'
  | 'blueprint-slots'
  | 'reduce-choices'
  | 'area-grid'
  | 'supply-plank'
  | `plank-${string}`;

export interface BridgeSnapshot {
  planks: WorkbenchPlank[];
  selectedPlankId: string | null;
  sawMode: boolean;
  scrapCount: number;
  blueprint: BlueprintState;
  areaGrid: AreaGridState;
  supplyPlacedCount: number;
  level9Step: 1 | 2;
  selectedReducedCard: Fraction | null;
}

export interface BridgeLevelState extends BridgeSnapshot {
  levelId: number;
  history: BridgeSnapshot[];
  lastActionTag: string;
}

export interface LockCheckResult {
  locked: boolean;
  reason?: string;
  pointTo?: GuideTargetId;
}

export interface BridgeEvaluationResult {
  passed: boolean;
  reason: string;
  feedback: string;
  summaryLines?: [string, string];
}

function cloneSnapshot(s: BridgeSnapshot): BridgeSnapshot {
  return {
    planks: s.planks.map((p) => ({ ...p })),
    selectedPlankId: s.selectedPlankId,
    sawMode: s.sawMode,
    scrapCount: s.scrapCount,
    blueprint: { ...s.blueprint },
    areaGrid: { ...s.areaGrid },
    supplyPlacedCount: s.supplyPlacedCount,
    level9Step: s.level9Step,
    selectedReducedCard: s.selectedReducedCard ? { ...s.selectedReducedCard } : null,
  };
}

function pushUndo(state: BridgeLevelState, next: Partial<BridgeSnapshot>, actionTag: string): BridgeLevelState {
  const prevSnap = cloneSnapshot(state);
  const nextHistory = [...state.history, prevSnap].slice(-30);
  return {
    ...state,
    ...next,
    history: nextHistory,
    lastActionTag: actionTag,
  };
}

export function createInitialBridgeState(levelId: number): BridgeLevelState {
  const cfg = getBridgeLevel(levelId);
  const planks: WorkbenchPlank[] = cfg.initialPlanks.map((p) => ({
    id: p.id,
    num: p.num,
    den: p.den,
    originalNum: p.num,
    originalDen: p.den,
    placedOnBridge: false,
    isWholeUndivided: Boolean(p.isWholeUndivided),
    cutSegments: 0,
    termiteSegmentsInGapDen: p.termiteSegmentsInGapDen ?? 0,
    syncMultiplier: p.syncMultiplier,
    hasBeenSynced: p.den === cfg.gapDen && !p.isWholeUndivided,
  }));

  const defaultSelected = planks.length > 0 ? planks[0].id : null;

  return {
    levelId: cfg.id,
    planks,
    selectedPlankId: defaultSelected,
    sawMode: false,
    scrapCount: 0,
    blueprint: {
      num: null,
      den: null,
      activeSlot: 'num',
    },
    areaGrid: {
      lengthDen: cfg.id === 7 ? 2 : 2,
      lengthNum: 1,
      widthDen: 2,
      widthNum: 1,
      placedOnBridge: false,
    },
    supplyPlacedCount: 0,
    level9Step: 1,
    selectedReducedCard: null,
    history: [],
    lastActionTag: 'init',
  };
}

export function undoBridgeState(state: BridgeLevelState): BridgeLevelState {
  if (state.history.length === 0) return state;
  const previous = state.history[state.history.length - 1];
  return {
    ...state,
    ...cloneSnapshot(previous),
    history: state.history.slice(0, -1),
    lastActionTag: 'undo',
  };
}

export function resetBridgeState(levelId: number): BridgeLevelState {
  return createInitialBridgeState(levelId);
}

export function selectWorkbenchPlank(state: BridgeLevelState, plankId: string): BridgeLevelState {
  const exists = state.planks.some((p) => p.id === plankId);
  if (!exists || state.selectedPlankId === plankId) return state;
  return {
    ...state,
    selectedPlankId: plankId,
    lastActionTag: `select-${plankId}`,
  };
}

/**
 * Checks if a plank needs denomination sync before installing (Nhịp 1, 2) or sawing (Nhịp 5, 6).
 */
export function isPlankSyncedWithGap(plank: WorkbenchPlank, cfg: BridgeLevelConfig): boolean {
  if (plank.isWholeUndivided) return false;
  return plank.den === cfg.gapDen;
}

/**
 * Checks whether tapping a plank to place on the bridge is currently locked.
 */
export function checkPlankInstallLock(state: BridgeLevelState, plankId: string): LockCheckResult {
  const cfg = getBridgeLevel(state.levelId);
  const plank = state.planks.find((p) => p.id === plankId);
  if (!plank) return { locked: false };
  // Returning a plank from bridge to bench is ALWAYS allowed!
  if (plank.placedOnBridge) return { locked: false };

  if ((cfg.kind === 'sync_single' || cfg.kind === 'sync_multi') && !isPlankSyncedWithGap(plank, cfg)) {
    return {
      locked: true,
      reason: `Thanh gỗ đang chia vạch /${plank.den}, chưa khớp vạch /${cfg.gapDen} của khe cầu. Hãy bấm "Chia nhỏ vạch (×2)" trước nhé!`,
      pointTo: 'btn-subdivide',
    };
  }

  if (cfg.kind === 'saw_sync_termite' && !isPlankSyncedWithGap(plank, cfg)) {
    return {
      locked: true,
      reason: `Thanh gỗ đang ở vạch /${plank.den} và còn đầu mối mọt! Hãy bấm "Đồng bộ vạch (×2 → /8)" trước rồi cưa bỏ phần mối mọt nhé!`,
      pointTo: 'btn-subdivide',
    };
  }

  if (cfg.kind === 'saw_from_whole' && plank.isWholeUndivided) {
    return {
      locked: true,
      reason: 'Thanh gỗ nguyên 1 m chưa được chia vạch! Hãy dùng thanh chia bên dưới để chia thành các phần bằng nhau trước nhé!',
      pointTo: 'btn-divide-whole',
    };
  }

  return { locked: false };
}

/**
 * Checks whether toggling or using the Laser Saw is currently locked (Nhịp 5, 6).
 */
export function checkSawLock(state: BridgeLevelState): LockCheckResult {
  const cfg = getBridgeLevel(state.levelId);
  const plank = state.planks.find((p) => p.id === state.selectedPlankId) ?? state.planks[0];
  if (!plank) return { locked: false };

  if (plank.placedOnBridge) {
    return {
      locked: true,
      reason: 'Thanh gỗ đang nằm trên cầu. Chạm vào thanh gỗ trên cầu để đưa về bàn trước khi cưa nhé!',
      pointTo: `plank-${plank.id}`,
    };
  }

  if (cfg.kind === 'saw_sync_termite' && !isPlankSyncedWithGap(plank, cfg)) {
    return {
      locked: true,
      reason: 'Cưa Laser đang khóa vì lệch vạch chia! Hãy bấm "Đồng bộ vạch (×2 → /8)" trước khi cưa nhé!',
      pointTo: 'btn-subdivide',
    };
  }

  if (cfg.kind === 'saw_from_whole' && plank.isWholeUndivided) {
    return {
      locked: true,
      reason: 'Thanh gỗ nguyên 1 m chưa chia vạch! Hãy chọn số phần trên thanh chia (2 đến 8) trước khi cưa nhé!',
      pointTo: 'btn-divide-whole',
    };
  }

  return { locked: false };
}

/**
 * Subdivides the target plank by its syncMultiplier (Nhịp 1, 2, 5).
 */
export function subdivideSelectedPlank(state: BridgeLevelState, explicitPlankId?: string): BridgeLevelState {
  const cfg = getBridgeLevel(state.levelId);
  const targetId =
    explicitPlankId ??
    (state.planks.find((p) => p.id === state.selectedPlankId && p.syncMultiplier && !isPlankSyncedWithGap(p, cfg))?.id ??
      state.planks.find((p) => p.syncMultiplier && !isPlankSyncedWithGap(p, cfg))?.id);

  if (!targetId) return state;

  const target = state.planks.find((p) => p.id === targetId);
  if (!target || !target.syncMultiplier || isPlankSyncedWithGap(target, cfg) || target.placedOnBridge) {
    return state;
  }

  const mult = target.syncMultiplier;
  const nextPlanks = state.planks.map((p) =>
    p.id === targetId
      ? {
          ...p,
          num: p.num * mult,
          den: p.den * mult,
          hasBeenSynced: true,
        }
      : p
  );

  return pushUndo(
    state,
    {
      planks: nextPlanks,
      selectedPlankId: targetId,
    },
    'subdivide'
  );
}

/**
 * Divides the whole 1m plank into `parts` equal segments (2..8) on Nhịp 6.
 */
export function divideWholePlank(state: BridgeLevelState, parts: number): BridgeLevelState {
  const cfg = getBridgeLevel(state.levelId);
  if (cfg.kind !== 'saw_from_whole') return state;
  if (!Number.isInteger(parts) || parts < 2 || parts > 8) return state;

  const plank = state.planks[0];
  if (!plank || plank.placedOnBridge) return state;
  if (!plank.isWholeUndivided && plank.den === parts && plank.num === parts) return state;

  const nextPlanks = state.planks.map((p, idx) =>
    idx === 0
      ? {
          ...p,
          num: parts,
          den: parts,
          isWholeUndivided: false,
          cutSegments: 0,
          hasBeenSynced: parts === cfg.gapDen,
        }
      : p
  );

  return pushUndo(
    state,
    {
      planks: nextPlanks,
      scrapCount: 0,
      sawMode: false,
    },
    `divide-whole-${parts}`
  );
}

export function toggleSawMode(state: BridgeLevelState): BridgeLevelState {
  const lock = checkSawLock(state);
  if (lock.locked) return state;
  return {
    ...state,
    sawMode: !state.sawMode,
    lastActionTag: state.sawMode ? 'saw-off' : 'saw-on',
  };
}

/**
 * Cuts 1 segment off the right end of a plank when in Laser Saw mode (Nhịp 4, 5, 6).
 */
export function sawOneSegment(state: BridgeLevelState, plankId: string): BridgeLevelState {
  const lock = checkSawLock(state);
  if (lock.locked) return state;

  const plank = state.planks.find((p) => p.id === plankId);
  if (!plank || plank.placedOnBridge || plank.num <= 1) return state;

  const nextPlanks = state.planks.map((p) => {
    if (p.id !== plankId) return p;
    const nextTermite = Math.max(0, p.termiteSegmentsInGapDen - 1);
    return {
      ...p,
      num: p.num - 1,
      cutSegments: p.cutSegments + 1,
      termiteSegmentsInGapDen: nextTermite,
    };
  });

  return pushUndo(
    state,
    {
      planks: nextPlanks,
      scrapCount: state.scrapCount + 1,
    },
    `saw-${plankId}`
  );
}

/**
 * Tap-to-Move onto bridge OR Tap-to-Return to bench.
 */
export function togglePlankPlacement(state: BridgeLevelState, plankId: string): BridgeLevelState {
  const plank = state.planks.find((p) => p.id === plankId);
  if (!plank) return state;

  if (!plank.placedOnBridge) {
    const lock = checkPlankInstallLock(state, plankId);
    if (lock.locked) return state;
  }

  const nextPlanks = state.planks.map((p) =>
    p.id === plankId ? { ...p, placedOnBridge: !p.placedOnBridge } : p
  );

  return pushUndo(
    state,
    {
      planks: nextPlanks,
      selectedPlankId: plankId,
      sawMode: false,
    },
    plank.placedOnBridge ? `return-${plankId}` : `place-${plankId}`
  );
}

/**
 * Nhịp 3: Select active slot or fill a number tile into Numerator / Denominator.
 */
export function setBlueprintActiveSlot(state: BridgeLevelState, slot: 'num' | 'den'): BridgeLevelState {
  return {
    ...state,
    blueprint: {
      ...state.blueprint,
      activeSlot: slot,
    },
    lastActionTag: `slot-${slot}`,
  };
}

export function pickBlueprintNumber(state: BridgeLevelState, value: number): BridgeLevelState {
  const slot = state.blueprint.activeSlot;
  const nextBlueprint: BlueprintState =
    slot === 'num'
      ? {
          num: value,
          den: state.blueprint.den,
          activeSlot: state.blueprint.den === null ? 'den' : 'num',
        }
      : {
          num: state.blueprint.num,
          den: value,
          activeSlot: 'den',
        };

  return pushUndo(
    state,
    {
      blueprint: nextBlueprint,
    },
    `blueprint-${slot}-${value}`
  );
}

export function clearBlueprintSlot(state: BridgeLevelState, slot: 'num' | 'den'): BridgeLevelState {
  return pushUndo(
    state,
    {
      blueprint: {
        ...state.blueprint,
        [slot]: null,
        activeSlot: slot,
      },
    },
    `clear-blueprint-${slot}`
  );
}

/**
 * Nhịp 7 & Nhịp 9 Step 1: Adjust 1m × 1m area grid divisions and selections.
 */
export function updateAreaGrid(
  state: BridgeLevelState,
  patch: Partial<Pick<AreaGridState, 'lengthDen' | 'lengthNum' | 'widthDen' | 'widthNum'>>
): BridgeLevelState {
  const cur = state.areaGrid;
  const nextLengthDen = clampInt(patch.lengthDen ?? cur.lengthDen, 2, 6);
  const nextWidthDen = clampInt(patch.widthDen ?? cur.widthDen, 2, 6);
  const nextLengthNum = clampInt(patch.lengthNum ?? cur.lengthNum, 1, nextLengthDen);
  const nextWidthNum = clampInt(patch.widthNum ?? cur.widthNum, 1, nextWidthDen);

  if (
    nextLengthDen === cur.lengthDen &&
    nextWidthDen === cur.widthDen &&
    nextLengthNum === cur.lengthNum &&
    nextWidthNum === cur.widthNum
  ) {
    return state;
  }

  return pushUndo(
    state,
    {
      areaGrid: {
        lengthDen: nextLengthDen,
        lengthNum: nextLengthNum,
        widthDen: nextWidthDen,
        widthNum: nextWidthNum,
        placedOnBridge: false,
      },
    },
    'update-area-grid'
  );
}

export function toggleAreaBoardPlacement(state: BridgeLevelState): BridgeLevelState {
  const cfg = getBridgeLevel(state.levelId);
  if (cfg.kind !== 'area_grid') return state;
  return pushUndo(
    state,
    {
      areaGrid: {
        ...state.areaGrid,
        placedOnBridge: !state.areaGrid.placedOnBridge,
      },
    },
    state.areaGrid.placedOnBridge ? 'return-area-board' : 'place-area-board'
  );
}

/**
 * Nhịp 8: Tap-to-Move a 2/5m plank from supply onto bridge, or tap a placed plank to return one.
 */
export function addSupplyPlankToBridge(state: BridgeLevelState): BridgeLevelState {
  const cfg = getBridgeLevel(state.levelId);
  if (cfg.kind !== 'multiply_natural' || !cfg.supplyPlank) return state;
  if (state.supplyPlacedCount >= cfg.supplyPlank.maxCount) return state;
  return pushUndo(
    state,
    {
      supplyPlacedCount: state.supplyPlacedCount + 1,
    },
    'add-supply-plank'
  );
}

export function removeSupplyPlankFromBridge(state: BridgeLevelState): BridgeLevelState {
  const cfg = getBridgeLevel(state.levelId);
  if (cfg.kind !== 'multiply_natural') return state;
  if (state.supplyPlacedCount <= 0) return state;
  return pushUndo(
    state,
    {
      supplyPlacedCount: state.supplyPlacedCount - 1,
    },
    'remove-supply-plank'
  );
}

/**
 * Nhịp 9: Confirm Step 1 board (must be 3/4 m × 2/3 m = 6/12 m²) to slide into Step 2.
 */
export function confirmLevel9Step1(state: BridgeLevelState): {
  nextState: BridgeLevelState;
  accepted: boolean;
  feedback?: string;
} {
  const cfg = getBridgeLevel(state.levelId);
  if (cfg.kind !== 'area_then_reduce' || !cfg.areaTarget) {
    return { nextState: state, accepted: false };
  }
  const { lengthDen, lengthNum, widthDen, widthNum } = state.areaGrid;
  const target = cfg.areaTarget;
  const exactDims =
    (lengthNum === target.lengthNum &&
      lengthDen === target.lengthDen &&
      widthNum === target.widthNum &&
      widthDen === target.widthDen) ||
    (lengthNum === target.widthNum &&
      lengthDen === target.widthDen &&
      widthNum === target.lengthNum &&
      widthDen === target.lengthDen);

  if (!exactDims) {
    return {
      nextState: state,
      accepted: false,
      feedback:
        'Tấm ván chưa khớp kích thước yêu cầu! Em hãy kiểm tra lại số phần chia và số phần tô ở Chiều dài và Chiều rộng nhé.',
    };
  }

  return {
    nextState: pushUndo(
      state,
      {
        areaGrid: {
          ...state.areaGrid,
          placedOnBridge: true,
        },
        level9Step: 2,
      },
      'confirm-level9-step1'
    ),
    accepted: true,
  };
}

export function selectLevel9ReducedCard(state: BridgeLevelState, card: Fraction): BridgeLevelState {
  const cfg = getBridgeLevel(state.levelId);
  if (cfg.kind !== 'area_then_reduce' || state.level9Step !== 2) return state;
  return pushUndo(
    state,
    {
      selectedReducedCard: { ...card },
    },
    `pick-reduce-${card.num}-${card.den}`
  );
}

/**
 * Computes total placed length on the bridge (in common gapDen units, when all placed planks share gapDen).
 */
export function getPlacedLengthOnBridge(state: BridgeLevelState): { num: number; den: number } {
  const cfg = getBridgeLevel(state.levelId);
  if (cfg.kind === 'multiply_natural' && cfg.supplyPlank) {
    return {
      num: state.supplyPlacedCount * cfg.supplyPlank.num,
      den: cfg.supplyPlank.den,
    };
  }
  const placed = state.planks.filter((p) => p.placedOnBridge);
  const sumNum = placed.reduce((acc, p) => {
    // Convert safely into gapDen units if divisible
    if (cfg.gapDen % p.den === 0) {
      return acc + p.num * (cfg.gapDen / p.den);
    }
    return acc + p.num;
  }, 0);
  return { num: sumNum, den: cfg.gapDen };
}

/**
 * Evaluates "Cho xe chạy thử!" for all 9 levels.
 * Strictly NEVER reveals the answer on failure, and NEVER formats Grade 5 mixed numbers!
 */
export function evaluateBridgeTest(state: BridgeLevelState): BridgeEvaluationResult {
  const cfg = getBridgeLevel(state.levelId);

  switch (cfg.kind) {
    case 'sync_single': {
      const plank = state.planks[0];
      if (!plank.hasBeenSynced || plank.den !== cfg.gapDen) {
        return {
          passed: false,
          reason: 'unsynced',
          feedback:
            'Xe chưa chạy được! Thanh gỗ trên bàn vẫn đang lệch vạch chia. Em hãy chia nhỏ vạch đo trước rồi lắp lên cầu nhé!',
        };
      }
      if (!plank.placedOnBridge) {
        return {
          passed: false,
          reason: 'not_placed',
          feedback:
            'Khe cầu vẫn đang trống! Em hãy chạm vào thanh gỗ trên bàn để lắp lên khe cầu rồi thử lại nhé!',
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Tuyệt vời! Thanh gỗ khớp vạch hoàn hảo, xe đã qua cầu an toàn!',
        summaryLines: cfg.summaryLines,
      };
    }

    case 'sync_multi': {
      const placed = state.planks.filter((p) => p.placedOnBridge);
      if (placed.length === 0) {
        return {
          passed: false,
          reason: 'empty_bridge',
          feedback:
            'Khe cầu đang trống kìa! Hãy đồng bộ vạch chia cho thanh gỗ lệch vạch rồi chạm lắp các thanh lên cầu nhé!',
        };
      }
      const total = getPlacedLengthOnBridge(state);
      if (total.num < cfg.gapTargetNum) {
        return {
          passed: false,
          reason: 'too_short',
          feedback:
            'Cầu còn hơi ngắn so với khe vách đá! Kiểm tra xem trên bàn còn thanh gỗ nào cần đồng bộ và lắp thêm không nhé.',
        };
      }
      if (total.num > cfg.gapTargetNum) {
        return {
          passed: false,
          reason: 'too_long',
          feedback:
            'Cầu bị dài quá mép vách đá rồi! Em hãy kiểm tra lại vạch chia trên khe cầu nhé.',
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Chuẩn không cần chỉnh! Hai thanh gỗ ghép khít khe cầu, xe lăn bánh bon bon!',
        summaryLines: cfg.summaryLines,
      };
    }

    case 'blueprint_equiv': {
      const { num, den } = state.blueprint;
      if (num === null || den === null) {
        return {
          passed: false,
          reason: 'incomplete_blueprint',
          feedback:
            'Bản Vẽ Kỹ Thuật còn ô trống! Em hãy điền đủ cả Tử số và Mẫu số trước khi cho xe chạy thử nhé!',
        };
      }
      if (den !== cfg.gapDen) {
        return {
          passed: false,
          reason: 'wrong_den',
          feedback:
            'Mẫu số chưa khớp với số phần bằng nhau trên thước đo khe cầu! Hãy đếm lại tổng số phần chia trên thước nhé.',
        };
      }
      if (num !== cfg.gapTargetNum) {
        return {
          passed: false,
          reason: 'wrong_num',
          feedback:
            'Tử số chưa đúng với chiều dài thanh gỗ trên khe cầu! Em hãy đếm kỹ số đoạn mà thanh gỗ đang che phủ nhé.',
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Bản vẽ kỹ thuật chính xác 100%! Xe chở hàng chạy qua cầu êm ru!',
        summaryLines: cfg.summaryLines,
      };
    }

    case 'saw_same_den': {
      const plank = state.planks[0];
      if (!plank.placedOnBridge) {
        return {
          passed: false,
          reason: 'not_placed',
          feedback:
            'Thanh gỗ vẫn còn trên bàn! Cưa xong đúng độ dài khe cầu rồi chạm vào thanh gỗ để lắp lên cầu nhé.',
        };
      }
      if (plank.num > cfg.gapTargetNum) {
        return {
          passed: false,
          reason: 'too_long',
          feedback:
            'Thanh gỗ vẫn còn dài quá khe cầu! Chạm trả về bàn rồi bật Cưa Laser cắt bớt phần thừa nhé.',
        };
      }
      if (plank.num < cfg.gapTargetNum) {
        return {
          passed: false,
          reason: 'too_short',
          feedback:
            'Ôi, thanh gỗ bị ngắn hơn khe cầu rồi! Em bấm Lùi 1 bước (↩) hoặc Làm lại để giữ lại đúng số phần cần thiết nhé.',
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Đường cưa gọn gàng, độ dài chuẩn xác! Xe qua cầu an toàn!',
        summaryLines: cfg.summaryLines,
      };
    }

    case 'saw_sync_termite': {
      const plank = state.planks[0];
      if (!isPlankSyncedWithGap(plank, cfg)) {
        return {
          passed: false,
          reason: 'unsynced',
          feedback:
            'Vạch chia của thanh gỗ chưa đồng bộ với phần mối mọt! Hãy bấm Đồng bộ vạch trước nhé.',
        };
      }
      if (plank.termiteSegmentsInGapDen > 0) {
        return {
          passed: false,
          reason: 'termite_remaining',
          feedback:
            'Cẩn thận! Đầu thanh gỗ vẫn còn phần bị mối mọt, xe chạy lên sẽ không an toàn. Hãy dùng Cưa Laser cắt bỏ phần mối mọt nhé!',
        };
      }
      if (!plank.placedOnBridge) {
        return {
          passed: false,
          reason: 'not_placed',
          feedback:
            'Phần gỗ tốt đã sạch mối mọt rồi! Chạm vào thanh gỗ để lắp lên khe cầu nhé.',
        };
      }
      if (plank.num !== cfg.gapTargetNum) {
        return {
          passed: false,
          reason: plank.num < cfg.gapTargetNum ? 'too_short' : 'too_long',
          feedback:
            plank.num < cfg.gapTargetNum
              ? 'Em cắt hơi nhiều nên thanh gỗ bị ngắn mất rồi! Bấm Lùi 1 bước (↩) để kiểm tra lại độ dài cần thiết nhé.'
              : 'Thanh gỗ vẫn hơi dài so với khe cầu! Hãy kiểm tra lại vạch chia trên khe cầu nhé.',
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Cầu vững chắc, không còn mối mọt! Xe vượt thác an toàn!',
        summaryLines: cfg.summaryLines,
      };
    }

    case 'saw_from_whole': {
      const plank = state.planks[0];
      if (plank.isWholeUndivided) {
        return {
          passed: false,
          reason: 'undivided',
          feedback:
            'Thanh gỗ nguyên 1 m chưa được chia phần! Em hãy chọn số phần chia khớp với khe cầu trước nhé.',
        };
      }
      if (plank.den !== cfg.gapDen) {
        return {
          passed: false,
          reason: 'wrong_den',
          feedback:
            'Số phần chia của thanh gỗ chưa khớp với vạch chia trên khe cầu! Em hãy đếm lại số vạch trên khe cầu nhé.',
        };
      }
      if (!plank.placedOnBridge) {
        return {
          passed: false,
          reason: 'not_placed',
          feedback:
            'Khe cầu đang chờ thanh gỗ! Hãy kiểm tra độ dài và chạm vào thanh gỗ để lắp lên cầu nhé.',
        };
      }
      if (plank.num !== cfg.gapTargetNum) {
        return {
          passed: false,
          reason: plank.num > cfg.gapTargetNum ? 'too_long' : 'too_short',
          feedback:
            plank.num > cfg.gapTargetNum
              ? 'Thanh gỗ vẫn dài hơn khe cầu! Trả về bàn và bật Cưa Laser cắt bỏ phần thừa nhé.'
              : 'Thanh gỗ bị ngắn hơn khe cầu rồi! Bấm Lùi 1 bước (↩) để khôi phục lại đoạn gỗ vừa cưa nhé.',
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Chia phần chuẩn, cưa khéo tay! Xe vượt khe cầu ngọt xớt!',
        summaryLines: cfg.summaryLines,
      };
    }

    case 'area_grid': {
      const target = cfg.areaTarget!;
      const { lengthDen, lengthNum, widthDen, widthNum, placedOnBridge } = state.areaGrid;
      if (!placedOnBridge) {
        return {
          passed: false,
          reason: 'not_placed',
          feedback:
            'Tấm ván vẫn nằm trên khung lưới! Hãy chạm vào tấm ván gỗ em vừa tạo để lắp lên khe cầu nhé.',
        };
      }
      const dimsMatch =
        lengthNum === target.lengthNum &&
        lengthDen === target.lengthDen &&
        widthNum === target.widthNum &&
        widthDen === target.widthDen;

      if (!dimsMatch) {
        return {
          passed: false,
          reason: 'wrong_area_dims',
          feedback:
            'Kích thước Chiều dài hoặc Chiều rộng của tấm ván chưa khớp khung cầu! Chạm trả tấm ván về lưới để chỉnh lại nhé.',
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Tấm ván hình chữ nhật vừa khít khung cầu! Xe lăn bánh qua thác cực êm!',
        summaryLines: cfg.summaryLines,
      };
    }

    case 'multiply_natural': {
      const placed = getPlacedLengthOnBridge(state);
      if (state.supplyPlacedCount === 0) {
        return {
          passed: false,
          reason: 'empty_bridge',
          feedback:
            'Khe cầu chưa có tấm ván nào! Hãy chạm vào tấm ván trong kho để ghép nối tiếp lên cầu nhé.',
        };
      }
      if (placed.num < cfg.gapTargetNum) {
        return {
          passed: false,
          reason: 'too_short',
          feedback: `Tổng chiều dài hiện tại là ${placed.num}/${placed.den} m, vẫn ngắn hơn khe cầu! Hãy chạm lấy thêm tấm ván trong kho nhé.`,
        };
      }
      if (placed.num > cfg.gapTargetNum) {
        return {
          passed: false,
          reason: 'too_long',
          feedback: `Tổng chiều dài hiện tại là ${placed.num}/${placed.den} m, dài quá mép cầu rồi! Chạm vào tấm ván trên cầu để trả bớt về kho nhé.`,
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Ghép nối tiếp chính xác! Xe chở hàng lăn bánh vượt cầu an toàn!',
        summaryLines: cfg.summaryLines,
      };
    }

    case 'area_then_reduce': {
      if (state.level9Step === 1) {
        return {
          passed: false,
          reason: 'step1_pending',
          feedback:
            'Em đang ở Bước 1! Hãy chỉnh đủ kích thước trên lưới vuông 1m × 1m rồi bấm "Xác nhận tấm ván" trước nhé.',
        };
      }
      if (!state.selectedReducedCard) {
        return {
          passed: false,
          reason: 'no_card_selected',
          feedback:
            'Em chưa chọn thẻ phân số tối giản trên Bản Vẽ Kỹ Thuật! Hãy chọn 1 trong 4 thẻ rồi cho xe chạy thử nhé.',
        };
      }
      const target = cfg.reduceTarget!;
      const chosen = state.selectedReducedCard;
      if (chosen.num !== target.num || chosen.den !== target.den) {
        return {
          passed: false,
          reason: 'wrong_reduced_card',
          feedback:
            'Thẻ phân số tối giản chưa khớp với diện tích tấm ván vừa tạo! Gợi ý: hãy chia cả tử số và mẫu số của tấm ván cho cùng một số nhé.',
        };
      }
      return {
        passed: true,
        reason: 'ok',
        feedback: 'Thông xe toàn tuyến Hẻm Núi Thác Nước! Em là Kỹ sư Cầu đường nhí siêu đỉnh!',
        summaryLines: cfg.summaryLines,
      };
    }
  }
}

/**
 * Determines the next recommended interactive target for Idle Spotlight (6s) and Lock Guide.
 */
export function getRecommendedNextTarget(state: BridgeLevelState): GuideTargetId {
  const cfg = getBridgeLevel(state.levelId);

  switch (cfg.kind) {
    case 'sync_single': {
      const p = state.planks[0];
      if (!p.hasBeenSynced) return 'btn-subdivide';
      if (!p.placedOnBridge) return `plank-${p.id}`;
      return 'btn-test';
    }
    case 'sync_multi': {
      const unsynced = state.planks.find((p) => !isPlankSyncedWithGap(p, cfg));
      if (unsynced) return 'btn-subdivide';
      const unplaced = state.planks.find((p) => !p.placedOnBridge);
      if (unplaced) return `plank-${unplaced.id}`;
      return 'btn-test';
    }
    case 'blueprint_equiv': {
      if (state.blueprint.num === null || state.blueprint.den === null) {
        return 'blueprint-slots';
      }
      return 'btn-test';
    }
    case 'saw_same_den': {
      const p = state.planks[0];
      if (p.placedOnBridge) return 'btn-test';
      if (p.num > cfg.gapTargetNum) {
        return state.sawMode ? `plank-${p.id}` : 'btn-saw';
      }
      return `plank-${p.id}`;
    }
    case 'saw_sync_termite': {
      const p = state.planks[0];
      if (!isPlankSyncedWithGap(p, cfg)) return 'btn-subdivide';
      if (p.placedOnBridge) return 'btn-test';
      if (p.termiteSegmentsInGapDen > 0 || p.num > cfg.gapTargetNum) {
        return state.sawMode ? `plank-${p.id}` : 'btn-saw';
      }
      return `plank-${p.id}`;
    }
    case 'saw_from_whole': {
      const p = state.planks[0];
      if (p.isWholeUndivided || p.den !== cfg.gapDen) return 'btn-divide-whole';
      if (p.placedOnBridge) return 'btn-test';
      if (p.num > cfg.gapTargetNum) {
        return state.sawMode ? `plank-${p.id}` : 'btn-saw';
      }
      return `plank-${p.id}`;
    }
    case 'area_grid': {
      if (!state.areaGrid.placedOnBridge) return 'area-grid';
      return 'btn-test';
    }
    case 'multiply_natural': {
      const placed = getPlacedLengthOnBridge(state);
      if (placed.num < cfg.gapTargetNum) return 'supply-plank';
      return 'btn-test';
    }
    case 'area_then_reduce': {
      if (state.level9Step === 1) {
        const t = cfg.areaTarget!;
        const matches =
          state.areaGrid.lengthNum === t.lengthNum &&
          state.areaGrid.lengthDen === t.lengthDen &&
          state.areaGrid.widthNum === t.widthNum &&
          state.areaGrid.widthDen === t.widthDen;
        return matches ? 'btn-confirm-board' : 'area-grid';
      }
      if (!state.selectedReducedCard) return 'reduce-choices';
      return 'btn-test';
    }
  }
}

function clampInt(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}
