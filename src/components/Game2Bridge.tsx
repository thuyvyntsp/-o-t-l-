import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  RotateCcw,
  Scissors,
  Sparkles,
  Star,
  Truck,
  Undo2,
  Wrench,
} from 'lucide-react';
import type { StudentSession } from '../lib/islandLogic';
import { BRIDGE_LEVELS, BRIDGE_STAGES, getBridgeLevel } from '../game/bridgeLevels';
import {
  addSupplyPlankToBridge,
  checkPlankInstallLock,
  checkSawLock,
  clearBlueprintSlot,
  confirmLevel9Step1,
  createInitialBridgeState,
  divideWholePlank,
  evaluateBridgeTest,
  getRecommendedNextTarget,
  isPlankSyncedWithGap,
  pickBlueprintNumber,
  removeSupplyPlankFromBridge,
  resetBridgeState,
  sawOneSegment,
  selectLevel9ReducedCard,
  selectWorkbenchPlank,
  setBlueprintActiveSlot,
  subdivideSelectedPlank,
  toggleAreaBoardPlacement,
  togglePlankPlacement,
  toggleSawMode,
  undoBridgeState,
  updateAreaGrid,
  type BridgeLevelState,
  type GuideTargetId,
} from '../game/bridgeLogic';
import type { Fraction, OrderAttemptStats } from '../game/types';
import { createInitialOrderStats } from '../game/fractionMath';
import {
  getRecentHistoryForApi,
  parseTutorResponse,
  type AiChatLogEntry,
} from '../game/aiTutor';
import {
  BRIDGE_BATTERY_FALLBACK_MESSAGE,
  buildLiveBridgeContext,
} from '../game/bridgeAiTutor';
import {
  buildOrderCompletionUpsertPayload,
  clearLegacySharedGameStorage,
  getStartOrderIdFromAssignedLevel,
  hydrateGame2ProgressFromRows,
} from '../game/game1SyncLogic';
import {
  fetchStudentGame2ChatLogs,
  fetchStudentGame2Progress,
  fetchStudentTotalStarsFromProgress,
  insertStudentAiChatLog,
  upsertGameOrderProgressAndSyncStars,
} from '../lib/supabaseService';
import { soundEngine } from '../game/soundEngine';
import { BridgeCanyonScene, type TruckAnimState } from './BridgeCanyonScene';
import { BridgeWorkbench } from './BridgeWorkbench';
import { BridgeAiTutorDrawer } from './BridgeAiTutorDrawer';
import { CelebrationLayer } from './CelebrationLayer';

export interface Game2BridgeProps {
  student?: StudentSession | null;
  currentStars?: number;
  initialLevel?: number;
  onTotalStarsChange?: (totalStars: number) => void;
  onBackToMap: () => void;
}

const WHOLE_DIVIDER_OPTIONS = [2, 3, 4, 5, 6, 7, 8];

export function Game2Bridge({
  student,
  currentStars,
  initialLevel,
  onTotalStarsChange,
  onBackToMap,
}: Game2BridgeProps) {
  const studentId = student?.studentId ?? null;
  const assignedGame2Level = student?.assignedStartLevel?.game2 ?? 1;

  const startingLevel = useMemo(() => {
    if (initialLevel && initialLevel >= 1 && initialLevel <= 9) return initialLevel;
    return getStartOrderIdFromAssignedLevel(assignedGame2Level);
  }, [initialLevel, assignedGame2Level]);

  const [levelId, setLevelId] = useState<number>(startingLevel);
  const [state, setState] = useState<BridgeLevelState>(() =>
    createInitialBridgeState(startingLevel)
  );
  const [completedLevels, setCompletedLevels] = useState<Set<number>>(() => new Set());
  const [spanStats, setSpanStats] = useState<Record<number, OrderAttemptStats>>(() =>
    createInitialOrderStats()
  );
  const [starsTotal, setStarsTotal] = useState<number>(() =>
    typeof currentStars === 'number' ? currentStars : student?.totalStars ?? 0
  );

  // Animation, feedback, and QoL guide states
  const [truckState, setTruckState] = useState<TruckAnimState>('idle');
  const [engineerMessage, setEngineerMessage] = useState<string>(
    () => getBridgeLevel(startingLevel).engineerIntro
  );
  const [engineerMood, setEngineerMood] = useState<'guide' | 'happy' | 'warn'>('guide');
  const [lastWrongFeedback, setLastWrongFeedback] = useState<string | null>(null);
  const [lockGuideTarget, setLockGuideTarget] = useState<GuideTargetId | null>(null);
  const [shakeTarget, setShakeTarget] = useState<string | null>(null);
  const [subdivideFlashId, setSubdivideFlashId] = useState<string | null>(null);
  const [idleSpotlight, setIdleSpotlight] = useState<GuideTargetId | null>(null);
  const [lastInteractionAt, setLastInteractionAt] = useState<number>(() => Date.now());
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Engineer Robot AI Side Drawer & per-student chat logs hydrated from Supabase `ai_chat_logs`
  const [aiTutorOpen, setAiTutorOpen] = useState(false);
  const [aiTutorTyping, setAiTutorTyping] = useState(false);
  const [aiChatLogs, setAiChatLogs] = useState<AiChatLogEntry[]>([]);

  // Victory summary modal & confetti
  const [burstKey, setBurstKey] = useState(0);
  const [lastEarnedStars, setLastEarnedStars] = useState(0);
  const [victoryModal, setVictoryModal] = useState<{
    levelId: number;
    title: string;
    summaryLines: [string, string];
    starsAwarded: number;
  } | null>(null);

  const timersRef = useRef<number[]>([]);
  const level = useMemo(() => getBridgeLevel(levelId), [levelId]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Stop Web Speech API cleanly
  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis cancel errors
      }
    }
    setIsSpeaking(false);
  }, []);

  // Speak Vietnamese instruction using Web Speech API (vi-VN)
  const speakVietnamese = useCallback(
    (text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'vi-VN';
        utterance.rate = 0.96;
        utterance.pitch = 1.03;

        const voices = window.speechSynthesis.getVoices();
        const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
        if (viVoice) {
          utterance.voice = viVoice;
        }

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);

        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    []
  );

  const handleToggleSpeak = useCallback(() => {
    if (isSpeaking) {
      stopSpeaking();
    } else {
      speakVietnamese(engineerMessage);
    }
  }, [engineerMessage, isSpeaking, speakVietnamese, stopSpeaking]);

  // Body state, legacy storage cleanup, & cleanup on unmount
  useEffect(() => {
    clearLegacySharedGameStorage();
    document.body.dataset.state = 'playing';
    return () => {
      clearTimers();
      stopSpeaking();
    };
  }, [clearTimers, stopSpeaking]);

  // Hydrate per-student Game 2 progress (`game_progress`), total stars across all games, and AI chat logs (`ai_chat_logs`) from Supabase
  useEffect(() => {
    if (!studentId) return;
    let active = true;

    Promise.all([
      fetchStudentGame2Progress(studentId),
      fetchStudentGame2ChatLogs(studentId),
      fetchStudentTotalStarsFromProgress(studentId),
    ])
      .then(([progressRows, chatLogs, allStarsSummary]) => {
        if (!active) return;

        const hydrated = hydrateGame2ProgressFromRows(progressRows, assignedGame2Level);
        const resolvedTotalStars = allStarsSummary?.hasRows
          ? allStarsSummary.totalStars
          : Math.max(0, Number(student?.totalStars ?? 0) || 0);

        setCompletedLevels(hydrated.completedSpanIds);
        setSpanStats(hydrated.spanStats);
        setStarsTotal(resolvedTotalStars);
        setAiChatLogs((prev) => (prev.length === 0 ? chatLogs : [...chatLogs, ...prev]));

        if (!initialLevel) {
          const nextSpanId = hydrated.initialSpanId;
          const cfg = getBridgeLevel(nextSpanId);
          setLevelId(nextSpanId);
          setState(createInitialBridgeState(nextSpanId));
          setEngineerMessage(cfg.engineerIntro);
          setEngineerMood('guide');
          setLastWrongFeedback(null);
        }

        if (allStarsSummary?.hasRows) {
          onTotalStarsChange?.(resolvedTotalStars);
        }
      })
      .catch((err) => {
        console.error('Hydrate Game 2 student state error:', err);
      });

    return () => {
      active = false;
    };
  }, [studentId, assignedGame2Level, initialLevel]);

  // Sync stars if prop updates from parent
  useEffect(() => {
    if (typeof currentStars === 'number') {
      setStarsTotal(currentStars);
    }
  }, [currentStars]);

  // 6-second Idle Spotlight timer (QoL: gentle breathing glow on next recommended action)
  useEffect(() => {
    if (victoryModal || truckState !== 'idle') {
      setIdleSpotlight(null);
      return;
    }

    const timer = window.setTimeout(() => {
      setIdleSpotlight(getRecommendedNextTarget(state));
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [lastInteractionAt, state, truckState, victoryModal]);

  const markInteraction = useCallback(() => {
    setLastInteractionAt(Date.now());
    setIdleSpotlight(null);
    setLockGuideTarget(null);
  }, []);

  const triggerLockFeedback = useCallback(
    (targetKey: string, reason: string, pointTo?: GuideTargetId) => {
      soundEngine.playMismatchSpark();
      setEngineerMessage(reason);
      setEngineerMood('warn');
      setShakeTarget(targetKey);
      if (pointTo) setLockGuideTarget(pointTo);

      scheduleTimer(() => {
        setShakeTarget((cur) => (cur === targetKey ? null : cur));
      }, 520);
    },
    [scheduleTimer]
  );

  // Switch span (Nhịp 1..9)
  const loadLevel = useCallback(
    (nextId: number) => {
      clearTimers();
      stopSpeaking();
      const clamped = Math.max(1, Math.min(9, nextId));
      const cfg = getBridgeLevel(clamped);
      setLevelId(clamped);
      setState(createInitialBridgeState(clamped));
      setTruckState('idle');
      setEngineerMessage(cfg.engineerIntro);
      setEngineerMood('guide');
      setLastWrongFeedback(null);
      setLockGuideTarget(null);
      setShakeTarget(null);
      setSubdivideFlashId(null);
      setIdleSpotlight(null);
      setVictoryModal(null);
      setLastInteractionAt(Date.now());
    },
    [clearTimers, stopSpeaking]
  );

  // --- Crafting & Interaction Handlers ---

  const handleTapPlankOnBench = useCallback(
    (plankId: string) => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();

      // Always select the tapped plank (important on Nhịp 2 when switching between 1/3 and 1/6)
      const selectedState = selectWorkbenchPlank(state, plankId);
      const lock = checkPlankInstallLock(selectedState, plankId);
      if (lock.locked) {
        setState(selectedState);
        triggerLockFeedback(`plank-${plankId}`, lock.reason ?? 'Cần đồng bộ vạch trước!', lock.pointTo);
        return;
      }

      soundEngine.playSlicePop(1);
      setState(togglePlankPlacement(selectedState, plankId));
      setEngineerMood('guide');
    },
    [markInteraction, state, triggerLockFeedback, truckState, victoryModal]
  );

  const handleReturnPlankFromBridge = useCallback(
    (plankId: string) => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();
      soundEngine.playSlicePop(0);
      setState((prev) => togglePlankPlacement(prev, plankId));
      setEngineerMood('guide');
    },
    [markInteraction, truckState, victoryModal]
  );

  const handleSubdivide = useCallback(() => {
    if (truckState !== 'idle' || victoryModal) return;
    markInteraction();

    const targetPlank =
      state.planks.find((p) => p.id === state.selectedPlankId && p.syncMultiplier && !isPlankSyncedWithGap(p, level)) ??
      state.planks.find((p) => p.syncMultiplier && !isPlankSyncedWithGap(p, level));

    if (!targetPlank) {
      soundEngine.playSyncClick(level.gapDen);
      return;
    }

    const next = subdivideSelectedPlank(state, targetPlank.id);
    if (next === state) return;

    soundEngine.playSyncClick(level.gapDen);
    setState(next);
    setSubdivideFlashId(targetPlank.id);
    setEngineerMood('guide');

    if (level.kind === 'saw_sync_termite') {
      setEngineerMessage(
        'Vạch chia đã đồng bộ thành 6/8 m và Cưa Laser đã mở khóa! Em hãy bật Cưa Laser cắt bỏ phần 1/8 m mối mọt rồi lắp lên cầu nhé.'
      );
    } else {
      const updated = next.planks.find((p) => p.id === targetPlank.id);
      setEngineerMessage(
        `Tuyệt vời! Thanh gỗ đã chia nhỏ thành ${updated?.num}/${updated?.den} m khớp vạch cầu. Chạm vào thanh gỗ để lắp lên cầu nhé!`
      );
    }

    scheduleTimer(() => setSubdivideFlashId(null), 600);
  }, [level, markInteraction, scheduleTimer, state, truckState, victoryModal]);

  const handleDivideWhole = useCallback(
    (parts: number) => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();
      soundEngine.playSyncClick(parts);
      const next = divideWholePlank(state, parts);
      setState(next);
      setSubdivideFlashId(next.planks[0]?.id ?? null);
      setEngineerMood('guide');

      if (parts === level.gapDen) {
        setEngineerMessage(
          `Hay lắm! Thanh gỗ nguyên 1 m đã chia thành ${parts}/${parts} m khớp vạch cầu. Bật Cưa Laser để cắt bỏ phần thừa nhé!`
        );
      } else {
        setEngineerMessage(
          `Em vừa chia thanh gỗ thành ${parts}/${parts} m. Kiểm tra xem khe cầu đang chia thành mấy phần bằng nhau nhé!`
        );
      }
      scheduleTimer(() => setSubdivideFlashId(null), 550);
    },
    [level.gapDen, markInteraction, scheduleTimer, state, truckState, victoryModal]
  );

  const handleToggleSaw = useCallback(() => {
    if (truckState !== 'idle' || victoryModal) return;
    markInteraction();

    const lock = checkSawLock(state);
    if (lock.locked) {
      triggerLockFeedback('btn-saw', lock.reason ?? 'Cưa Laser đang khóa!', lock.pointTo);
      return;
    }

    soundEngine.playLaserCut(4);
    const next = toggleSawMode(state);
    setState(next);
    setEngineerMood('guide');
    if (next.sawMode) {
      setEngineerMessage('Chế độ Cưa Laser đã bật! Chạm vào đoạn màu đỏ ở cuối thanh gỗ để cắt bỏ từng đoạn thừa nhé.');
    }
  }, [markInteraction, state, triggerLockFeedback, truckState, victoryModal]);

  const handleSawSegment = useCallback(
    (plankId: string) => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();
      soundEngine.playLaserCut(6);
      const next = sawOneSegment(state, plankId);
      setState(next);
      const updated = next.planks.find((p) => p.id === plankId);
      if (updated && updated.num === level.gapTargetNum && updated.termiteSegmentsInGapDen === 0) {
        // Automatically turn off saw mode once exact length is reached for smooth Tap-to-Move!
        setState({ ...next, sawMode: false });
        setEngineerMood('guide');
        setEngineerMessage(
          `Cắt chuẩn rồi! Thanh gỗ còn đúng ${updated.num}/${updated.den} m. Giờ chạm vào thanh gỗ để lắp lên khe cầu nhé!`
        );
      }
    },
    [level.gapTargetNum, markInteraction, state, truckState, victoryModal]
  );

  const handleSelectBlueprintSlot = useCallback(
    (slot: 'num' | 'den') => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();
      soundEngine.playSlicePop(2);
      setState((prev) => setBlueprintActiveSlot(prev, slot));
    },
    [markInteraction, truckState, victoryModal]
  );

  const handlePickBlueprintNumber = useCallback(
    (value: number) => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();
      soundEngine.playSlicePop(value);
      setState((prev) => pickBlueprintNumber(prev, value));
      setEngineerMood('guide');
    },
    [markInteraction, truckState, victoryModal]
  );

  const handleClearBlueprintSlot = useCallback(
    (slot: 'num' | 'den') => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();
      soundEngine.playSlicePop(0);
      setState((prev) => clearBlueprintSlot(prev, slot));
    },
    [markInteraction, truckState, victoryModal]
  );

  const handleUpdateAreaGrid = useCallback(
    (patch: { lengthDen?: number; lengthNum?: number; widthDen?: number; widthNum?: number }) => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();
      soundEngine.playSyncClick(4);
      setState((prev) => updateAreaGrid(prev, patch));
      setEngineerMood('guide');
    },
    [markInteraction, truckState, victoryModal]
  );

  const handleToggleAreaBoard = useCallback(() => {
    if (truckState !== 'idle' || victoryModal) return;
    markInteraction();
    soundEngine.playSlicePop(3);
    setState((prev) => toggleAreaBoardPlacement(prev));
    setEngineerMood('guide');
  }, [markInteraction, truckState, victoryModal]);

  const handleConfirmLevel9Step1 = useCallback(() => {
    if (truckState !== 'idle' || victoryModal) return;
    markInteraction();
    const res = confirmLevel9Step1(state);
    if (!res.accepted) {
      soundEngine.playBoing();
      setEngineerMood('warn');
      setEngineerMessage(res.feedback ?? 'Kiểm tra lại kích thước tấm ván trên lưới nhé!');
      return;
    }
    soundEngine.playBonusSparkle();
    setState(res.nextState);
    setEngineerMood('happy');
    setEngineerMessage(level.engineerStep2Intro ?? 'Tuyệt vời! Chuyển sang Bước 2 nhé!');
  }, [level.engineerStep2Intro, markInteraction, state, truckState, victoryModal]);

  const handleSelectLevel9Card = useCallback(
    (card: Fraction) => {
      if (truckState !== 'idle' || victoryModal) return;
      markInteraction();
      soundEngine.playSlicePop(4);
      setState((prev) => selectLevel9ReducedCard(prev, card));
      setEngineerMood('guide');
    },
    [markInteraction, truckState, victoryModal]
  );

  const handleAddSupplyPlank = useCallback(() => {
    if (truckState !== 'idle' || victoryModal) return;
    markInteraction();
    soundEngine.playSlicePop(state.supplyPlacedCount + 1);
    setState((prev) => addSupplyPlankToBridge(prev));
    setEngineerMood('guide');
  }, [markInteraction, state.supplyPlacedCount, truckState, victoryModal]);

  const handleRemoveSupplyPlank = useCallback(() => {
    if (truckState !== 'idle' || victoryModal) return;
    markInteraction();
    soundEngine.playSlicePop(0);
    setState((prev) => removeSupplyPlankFromBridge(prev));
    setEngineerMood('guide');
  }, [markInteraction, truckState, victoryModal]);

  const handleUndo = useCallback(() => {
    if (truckState !== 'idle' || victoryModal || state.history.length === 0) return;
    markInteraction();
    soundEngine.playSlicePop(0);
    setState((prev) => undoBridgeState(prev));
    setEngineerMood('guide');
  }, [markInteraction, state.history.length, truckState, victoryModal]);

  const handleReset = useCallback(() => {
    if (truckState !== 'idle') return;
    clearTimers();
    markInteraction();
    soundEngine.playSlicePop(0);
    setState(resetBridgeState(levelId));
    setVictoryModal(null);
    setEngineerMood('guide');
    setEngineerMessage(level.engineerIntro);
  }, [clearTimers, level.engineerIntro, levelId, markInteraction, truckState]);

  // --- Primary CTA: "Cho xe chạy thử!" ---
  const handleRunTruckTest = useCallback(() => {
    if (truckState !== 'idle' || victoryModal) return;
    markInteraction();

    const result = evaluateBridgeTest(state);

    if (!result.passed) {
      soundEngine.playBoing();
      setTruckState('braking');
      setEngineerMood('warn');
      setEngineerMessage(result.feedback);
      setLastWrongFeedback(result.feedback);
      setSpanStats((prev) => {
        const curr = prev[levelId];
        if (!curr) return prev;
        return {
          ...prev,
          [levelId]: {
            ...curr,
            attemptsCount: curr.attemptsCount + 1,
            wrongCount: curr.wrongCount + 1,
          },
        };
      });
      scheduleTimer(() => {
        setTruckState('idle');
      }, 980);
      return;
    }

    // Success! Drive cargo truck smoothly across canyon bridge!
    if (levelId === 9) {
      soundEngine.playFeverFanfare();
    } else {
      soundEngine.playHappyChime(levelId);
    }

    setTruckState('crossing');
    setEngineerMood('happy');
    setEngineerMessage(result.feedback);
    setLastWrongFeedback(null);

    const existingStat = spanStats[levelId];
    const prevBestStars = Math.max(0, Math.round(existingStat?.starsEarned ?? 0));
    const upsertPayload = buildOrderCompletionUpsertPayload({
      studentId: studentId ?? 'guest',
      gameId: 'game2',
      orderId: levelId,
      existingStat,
      earnedStarsThisRun: level.starsReward,
    });
    const starsDelta = Math.max(0, upsertPayload.stars_earned - prevBestStars);

    setCompletedLevels((prev) => {
      const next = new Set(prev);
      next.add(levelId);
      return next;
    });

    setSpanStats((prev) => {
      const curr = prev[levelId];
      if (!curr) return prev;
      return {
        ...prev,
        [levelId]: {
          ...curr,
          completed: true,
          attemptsCount: curr.attemptsCount + 1,
          wrongCount: upsertPayload.wrong_attempts,
          firstTryCorrect: upsertPayload.first_try_correct,
          starsEarned: upsertPayload.stars_earned,
        },
      };
    });

    if (starsDelta > 0) {
      const optimisticTotal = starsTotal + starsDelta;
      setStarsTotal(optimisticTotal);
      onTotalStarsChange?.(optimisticTotal);
    }

    // Persist span progress to Supabase `game_progress` and recalculate total_stars across ALL games
    if (studentId) {
      void upsertGameOrderProgressAndSyncStars(upsertPayload).then(({ totalStars }) => {
        if (typeof totalStars === 'number') {
          setStarsTotal(totalStars);
          onTotalStarsChange?.(totalStars);
        }
      });
    }

    setLastEarnedStars(starsDelta);
    setBurstKey((k) => k + 1);

    scheduleTimer(() => {
      setVictoryModal({
        levelId,
        title: level.title,
        summaryLines: result.summaryLines ?? level.summaryLines,
        starsAwarded: starsDelta,
      });
    }, 1550);
  }, [
    level,
    levelId,
    markInteraction,
    onTotalStarsChange,
    scheduleTimer,
    spanStats,
    starsTotal,
    state,
    studentId,
    truckState,
    victoryModal,
  ]);

  // --- Engineer Robot AI Chatbot (Gemini 2.5 Flash + Supabase `ai_chat_logs`) ---
  const handleSendToAiTutor = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || aiTutorTyping) return;
      markInteraction();

      const studentMsg: AiChatLogEntry = {
        id: `b-stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: levelId,
        timestamp: new Date().toISOString(),
        sender: 'student',
        text,
        category: null,
      };

      const historyPayload = getRecentHistoryForApi(aiChatLogs, 6);
      setAiChatLogs((prev) => [...prev, studentMsg]);
      setAiTutorTyping(true);

      if (studentId) {
        void insertStudentAiChatLog({
          studentId,
          gameId: 'game2',
          orderId: levelId,
          sender: 'student',
          message: text,
          category: null,
        });
      }

      const contextSummary = buildLiveBridgeContext({
        level,
        state,
        wrongAttemptsOnSpan: spanStats[levelId]?.wrongCount ?? 0,
        lastWrongFeedback,
      });

      try {
        const res = await fetch('/api/tutor/game2', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            contextSummary,
          }),
        });

        const data = (await res.json().catch(() => null)) as {
          reply?: string;
          category?: AiChatLogEntry['category'];
        } | null;

        const rawReply =
          typeof data?.reply === 'string' && data.reply.trim()
            ? data.reply.trim()
            : BRIDGE_BATTERY_FALLBACK_MESSAGE;
        const parsed = parseTutorResponse(rawReply);
        const category = data?.category ?? parsed.category;

        const robotMsg: AiChatLogEntry = {
          id: `b-bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          orderId: levelId,
          timestamp: new Date().toISOString(),
          sender: 'robot',
          text: parsed.text,
          category,
        };

        setAiChatLogs((prev) => [...prev, robotMsg]);

        if (studentId && parsed.text !== BRIDGE_BATTERY_FALLBACK_MESSAGE) {
          void insertStudentAiChatLog({
            studentId,
            gameId: 'game2',
            orderId: levelId,
            sender: 'robot',
            message: parsed.text,
            category,
          });
        }
      } catch {
        const fallbackMsg: AiChatLogEntry = {
          id: `b-err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          orderId: levelId,
          timestamp: new Date().toISOString(),
          sender: 'robot',
          text: BRIDGE_BATTERY_FALLBACK_MESSAGE,
          category: 'GOI_Y',
        };
        setAiChatLogs((prev) => [...prev, fallbackMsg]);
      } finally {
        setAiTutorTyping(false);
      }
    },
    [aiChatLogs, aiTutorTyping, lastWrongFeedback, level, levelId, markInteraction, spanStats, state, studentId]
  );

  // Determine which spotlight/lock arrow is active
  const activeSpotlight = lockGuideTarget ?? idleSpotlight;
  const needsSubdivideBtn =
    level.kind === 'sync_single' ||
    level.kind === 'sync_multi' ||
    level.kind === 'saw_sync_termite';
  const hasUnsyncedPlank = state.planks.some(
    (p) => p.syncMultiplier && !isPlankSyncedWithGap(p, level)
  );
  const needsSawBtn =
    level.kind === 'saw_same_den' ||
    level.kind === 'saw_sync_termite' ||
    level.kind === 'saw_from_whole';
  const sawLockStatus = checkSawLock(state);

  return (
    <div
      className="relative h-screen w-full overflow-hidden flex flex-col bg-[#2B1A12] select-none"
      data-testid="game2-bridge-root"
      data-level={levelId}
    >
      {/* TIER 1: HEADER (Back to Map, Stage & Span Title, Quick 1-9 Selector, Stars) */}
      <header className="shrink-0 z-30 h-14 sm:h-16 px-3 sm:px-5 bg-[#4A2C1A] border-b-[3px] border-[#2B1A12] text-amber-50 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Back to Map + Current Stage & Span */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onBackToMap();
            }}
            data-testid="game2-back-to-map"
            aria-label="Về Bản đồ Đảo Tỉ Lệ"
            className="tactile-btn min-h-[44px] px-3 sm:px-3.5 rounded-xl bg-[#6B4423] hover:bg-[#7C502B] text-amber-100 border-2 border-[#8D5524] shadow-[0_2px_0_#2B1A12] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Về Bản đồ</span>
          </button>

          <div className="min-w-0 hidden md:block">
            <p className="text-[11px] font-bold text-amber-300/95 leading-none truncate">
              Phiêu Lưu Xây Cầu · {level.stageName}
            </p>
            <h1 className="font-display font-extrabold text-sm lg:text-base text-white leading-tight truncate mt-0.5">
              {level.title}
            </h1>
          </div>
        </div>

        {/* Center: Quick Stage/Span Selector (1 to 9) for seamless testing & navigation */}
        <nav
          className="flex items-center gap-1.5 overflow-x-auto py-0.5 max-w-full"
          aria-label="Chọn nhanh Chặng và Nhịp cầu từ 1 đến 9"
          data-testid="bridge-level-selector"
        >
          {BRIDGE_STAGES.map((stage) => (
            <div
              key={stage.id}
              className="flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#2B1A12]/75 border border-[#8D5524]/60 shrink-0"
            >
              <span className="hidden xl:inline text-[10px] font-extrabold text-amber-300/90 px-1 whitespace-nowrap">
                C{stage.id}
              </span>
              {stage.levelIds.map((id) => {
                const active = id === levelId;
                const done = completedLevels.has(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => loadLevel(id)}
                    data-testid={`level-btn-${id}`}
                    aria-label={`Chọn Nhịp ${id}: ${getBridgeLevel(id).title}`}
                    aria-current={active ? 'step' : undefined}
                    className={`tactile-btn min-w-[34px] h-8 sm:min-w-[36px] sm:h-9 rounded-lg font-display font-extrabold text-xs sm:text-sm tabular-nums flex items-center justify-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-400 text-[#3B2314] border-2 border-white shadow-sm'
                        : done
                          ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white border border-emerald-400'
                          : 'bg-[#5C3A21] hover:bg-[#7C502B] text-amber-100 border border-[#8D5524]'
                    }`}
                  >
                    {done && !active ? '✓' : id}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Right: Current Stars */}
        <div
          className="flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-[#2B1A12] border-2 border-amber-400/75 font-display font-extrabold text-sm sm:text-base text-amber-300 tabular-nums whitespace-nowrap shrink-0"
          data-testid="game2-star-counter"
          aria-label={`Số sao hiện tại: ${starsTotal}`}
        >
          <Star className="w-4 h-4 text-amber-300 fill-amber-300 shrink-0" />
          <span>{starsTotal}</span>
        </div>
      </header>

      {/* TIER 2: MIDDLE PLAYFIELD (Upper: Canyon & Bridge Diorama, Lower: Wooden Workbench) */}
      <main className="flex-1 min-h-0 w-full flex flex-col overflow-hidden">
        <BridgeCanyonScene
          level={level}
          state={state}
          truckState={truckState}
          engineerMessage={engineerMessage}
          engineerMood={engineerMood}
          isSpeaking={isSpeaking}
          onSpeakToggle={handleToggleSpeak}
          onReturnPlank={handleReturnPlankFromBridge}
          onReturnSupplyPlank={handleRemoveSupplyPlank}
          onReturnAreaBoard={handleToggleAreaBoard}
        />

        <BridgeWorkbench
          level={level}
          state={state}
          spotlightTarget={activeSpotlight}
          shakeTarget={shakeTarget}
          subdivideFlashId={subdivideFlashId}
          onTapPlank={handleTapPlankOnBench}
          onSawSegment={handleSawSegment}
          onSelectBlueprintSlot={handleSelectBlueprintSlot}
          onPickBlueprintNumber={handlePickBlueprintNumber}
          onClearBlueprintSlot={handleClearBlueprintSlot}
          onUpdateAreaGrid={handleUpdateAreaGrid}
          onToggleAreaBoard={handleToggleAreaBoard}
          onConfirmLevel9Step1={handleConfirmLevel9Step1}
          onSelectLevel9Card={handleSelectLevel9Card}
          onAddSupplyPlank={handleAddSupplyPlank}
        />
      </main>

      {/* TIER 3: BOTTOM TOOLBAR (Undo, Reset, Subdivide/Saw/Divider, "Cho xe chạy thử!", Standby Robot) */}
      <footer
        className="relative shrink-0 z-30 min-h-[72px] sm:min-h-[82px] px-3 sm:px-5 py-2 bg-[#3B2314] border-t-[3px] border-[#2B1A12] flex flex-wrap items-center justify-between gap-2 sm:gap-3"
        aria-label="Thanh công cụ chế tác và chạy thử"
        data-testid="bridge-toolbar"
      >
        {/* Left: Undo (↩) & Reset */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={state.history.length === 0 || truckState !== 'idle'}
            data-testid="bridge-undo-btn"
            aria-label="Lùi 1 bước"
            className="tactile-btn min-w-[44px] min-h-[46px] px-3 rounded-xl bg-[#FFFDF7] hover:bg-amber-100 disabled:opacity-40 text-[#3B2314] border-2 border-[#8D5524] shadow-[0_3px_0_#2B1A12] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Undo2 className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Lùi 1 bước</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={truckState !== 'idle'}
            data-testid="bridge-reset-btn"
            aria-label="Làm lại nhịp này"
            className="tactile-btn min-w-[44px] min-h-[46px] px-3 rounded-xl bg-[#6B4423] hover:bg-[#7C502B] disabled:opacity-40 text-amber-100 border-2 border-[#8D5524] shadow-[0_3px_0_#2B1A12] font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Làm lại</span>
          </button>
        </div>

        {/* Center: Contextual Level Tool Controls */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {/* Subdivide / Sync Button (Nhịp 1, 2, 5) */}
          {needsSubdivideBtn && (
            <div className="relative">
              {lockGuideTarget === 'btn-subdivide' && (
                <div
                  className="absolute -top-11 left-1/2 -translate-x-1/2 bg-amber-300 text-[#3B2314] border-2 border-[#3B2314] rounded-xl px-2.5 py-1 font-display font-extrabold text-xs whitespace-nowrap shadow-md animate-bounce inline-flex items-center gap-1 pointer-events-none z-40"
                  data-testid="lock-guide-arrow"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Bấm nút này trước!</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleSubdivide}
                disabled={!hasUnsyncedPlank || truckState !== 'idle'}
                data-testid="btn-subdivide"
                className={`tactile-btn min-h-[48px] px-4 rounded-xl border-2 font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                  activeSpotlight === 'btn-subdivide'
                    ? 'bg-sky-400 hover:bg-sky-300 text-[#082F49] border-white ring-4 ring-amber-300 animate-idle-spotlight shadow-[0_3px_0_#075985]'
                    : 'bg-sky-500 hover:bg-sky-400 text-white border-sky-800 shadow-[0_3px_0_#075985]'
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {level.kind === 'saw_sync_termite'
                    ? 'Đồng bộ vạch (×2 → /8)'
                    : 'Chia nhỏ vạch (×2)'}
                </span>
              </button>
            </div>
          )}

          {/* Whole Plank Divider Bar 2..8 (Nhịp 6) */}
          {level.kind === 'saw_from_whole' && (
            <div className="relative flex items-center gap-1 bg-[#2B1A12] border border-[#8D5524] rounded-xl px-2 py-1">
              {lockGuideTarget === 'btn-divide-whole' && (
                <div
                  className="absolute -top-11 left-1/2 -translate-x-1/2 bg-amber-300 text-[#3B2314] border-2 border-[#3B2314] rounded-xl px-2.5 py-1 font-display font-extrabold text-xs whitespace-nowrap shadow-md animate-bounce inline-flex items-center gap-1 pointer-events-none z-40"
                  data-testid="lock-guide-arrow"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Chia thanh 1 m trước!</span>
                </div>
              )}
              <span className="text-[11px] font-extrabold text-amber-200 px-1 whitespace-nowrap">
                Chia:
              </span>
              {WHOLE_DIVIDER_OPTIONS.map((parts) => {
                const active =
                  !state.planks[0]?.isWholeUndivided && state.planks[0]?.den === parts;
                return (
                  <button
                    key={parts}
                    type="button"
                    onClick={() => handleDivideWhole(parts)}
                    disabled={state.planks[0]?.placedOnBridge || truckState !== 'idle'}
                    data-testid={`divide-whole-${parts}`}
                    aria-label={`Chia thanh gỗ nguyên thành ${parts} phần bằng nhau`}
                    aria-pressed={active}
                    className={`tactile-btn min-w-[40px] min-h-[44px] rounded-lg font-display font-extrabold text-sm tabular-nums cursor-pointer disabled:opacity-45 ${
                      active
                        ? 'bg-sky-400 text-[#082F49] border-2 border-white'
                        : activeSpotlight === 'btn-divide-whole' && parts === 5
                          ? 'bg-amber-300 text-[#3B2314] border-2 border-white animate-idle-spotlight'
                          : 'bg-[#5C3A21] hover:bg-[#7C502B] text-amber-100 border border-[#8D5524]'
                    }`}
                  >
                    {parts}
                  </button>
                );
              })}
            </div>
          )}

          {/* Laser Saw Toggle Button (Nhịp 4, 5, 6) */}
          {needsSawBtn && (
            <button
              type="button"
              onClick={handleToggleSaw}
              data-testid="btn-saw"
              aria-pressed={state.sawMode}
              className={`tactile-btn min-h-[48px] px-4 rounded-xl border-2 font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                shakeTarget === 'btn-saw' ? 'animate-jug-shake' : ''
              } ${
                sawLockStatus.locked
                  ? 'bg-slate-600/85 text-slate-200 border-slate-400 shadow-[0_3px_0_#1E293B]'
                  : state.sawMode
                    ? 'bg-rose-500 text-white border-white ring-4 ring-rose-300/80 shadow-[0_3px_0_#881337]'
                    : activeSpotlight === 'btn-saw'
                      ? 'bg-rose-500 hover:bg-rose-400 text-white border-amber-300 ring-4 ring-amber-300 animate-idle-spotlight shadow-[0_3px_0_#881337]'
                      : 'bg-amber-400 hover:bg-amber-300 text-[#3B2314] border-[#5C3A21] shadow-[0_3px_0_#2B1A12]'
              }`}
            >
              {sawLockStatus.locked ? (
                <Lock className="w-4 h-4 shrink-0" />
              ) : (
                <Scissors className="w-4 h-4 shrink-0" />
              )}
              <span>{state.sawMode ? 'Đang bật Cưa Laser' : 'Cưa Laser'}</span>
            </button>
          )}

          {/* Quiet Stage Hint for Blueprint / Grid / Multiply when no extra tool button is needed */}
          {!needsSubdivideBtn && !needsSawBtn && (
            <div className="hidden lg:flex items-center gap-1.5 text-xs font-bold text-amber-200/90 px-2">
              <Wrench className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                {level.kind === 'blueprint_equiv'
                  ? 'Điền đủ Tử số và Mẫu số trên Bản Vẽ rồi cho xe chạy thử!'
                  : level.kind === 'area_grid'
                    ? 'Chỉnh lưới 1m × 1m rồi chạm lắp tấm ván lên khe cầu!'
                    : level.kind === 'multiply_natural'
                      ? 'Chạm kho ván để ghép nối tiếp kín khe cầu 6/5 m!'
                      : state.level9Step === 1
                        ? 'Bước 1/2: Tạo tấm ván 3/4 m × 2/3 m rồi bấm Xác nhận tấm ván'
                        : 'Bước 2/2: Chọn thẻ phân số tối giản rồi cho xe chạy thử!'}
              </span>
            </div>
          )}
        </div>

        {/* Right: Primary "Cho xe chạy thử!" CTA + Standby Robot Helper */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRunTruckTest}
            disabled={truckState !== 'idle' || Boolean(victoryModal)}
            data-testid="btn-test-bridge"
            className={`tactile-btn min-h-[50px] px-4 sm:px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white border-[3px] border-emerald-900 shadow-[0_4px_0_#052E16] font-display font-extrabold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeSpotlight === 'btn-test' ? 'ring-4 ring-amber-300 animate-idle-spotlight' : ''
            }`}
          >
            <Truck className="w-5 h-5 shrink-0" />
            <span>Cho xe chạy thử!</span>
          </button>

          {/* Active Engineer Robot AI Drawer Button */}
          <button
            type="button"
            onClick={() => setAiTutorOpen((open) => !open)}
            data-testid="game2-robot-btn"
            aria-label="Mở khung trò chuyện Rô-bốt Kỹ sư Cầu AI"
            aria-expanded={aiTutorOpen}
            className={`tactile-btn min-w-[56px] min-h-[50px] px-2.5 rounded-2xl border-2 flex flex-col items-center justify-center cursor-pointer shrink-0 transition-colors ${
              aiTutorOpen
                ? 'bg-sky-500 border-white text-white shadow-[0_3px_0_#075985]'
                : 'bg-[#0F2942] hover:bg-[#1B4965] border-sky-400 text-sky-100 shadow-[0_3px_0_#091A2B]'
            }`}
            title="Hỏi Rô-bốt Kỹ sư Cầu AI"
          >
            <svg viewBox="0 0 40 34" className="w-7 h-5.5" aria-hidden="true">
              <path d="M 9 10 C 9 4 31 4 31 10 Z" fill="#FBBF24" stroke="#78350F" strokeWidth="1.8" />
              <rect x="7" y="10" width="26" height="19" rx="6" fill="#38BDF8" stroke="#0F172A" strokeWidth="2" />
              <rect x="11" y="14" width="18" height="10" rx="3.5" fill="#0F172A" />
              <circle cx="16" cy="19" r="2.2" fill="#34D399" />
              <circle cx="24" cy="19" r="2.2" fill="#34D399" />
            </svg>
            <span className="text-[10px] font-display font-extrabold leading-none mt-0.5 text-amber-300">
              Hỏi AI
            </span>
          </button>
        </div>
      </footer>

      {/* Engineer Robot AI Side Drawer (~340px, non-blocking) */}
      <BridgeAiTutorDrawer
        open={aiTutorOpen}
        level={level}
        messages={aiChatLogs}
        isTyping={aiTutorTyping}
        onClose={() => setAiTutorOpen(false)}
        onSendToAI={handleSendToAiTutor}
      />

      {/* Confetti Celebration Layer */}
      <CelebrationLayer
        burstKey={burstKey}
        starsEarned={lastEarnedStars}
        formulaFlyText={null}
        conceptPhase="idle"
      />

      {/* Victory 2-Line Summary Modal (Strictly Grade 4 — NO mixed numbers) */}
      {victoryModal && (
        <div
          className="fixed inset-0 z-50 bg-[#1E293B]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Hoàn thành ${victoryModal.title}`}
          data-testid="bridge-victory-modal"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF7] border-[3px] border-[#5C3A21] shadow-2xl p-5 sm:p-6 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-100 border-2 border-emerald-500 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h2 className="font-display font-extrabold text-2xl text-[#3B2314] mt-3">
              {victoryModal.levelId === 9
                ? 'Thông xe toàn tuyến thành công!'
                : `Hoàn thành ${victoryModal.title}!`}
            </h2>

            {victoryModal.starsAwarded > 0 && (
              <p className="inline-flex items-center gap-1.5 mt-1 font-display font-extrabold text-base text-amber-600 tabular-nums">
                <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                <span>+{victoryModal.starsAwarded} sao</span>
              </p>
            )}

            {/* Concise 2-line math summary box */}
            <div
              className="mt-4 rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-3 text-left space-y-1.5"
              data-testid="bridge-victory-summary"
            >
              <p className="font-display font-extrabold text-base sm:text-lg text-[#3B2314]">
                {victoryModal.summaryLines[0]}
              </p>
              <p className="text-sm font-bold text-[#6B4423] leading-relaxed">
                {victoryModal.summaryLines[1]}
              </p>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => loadLevel(victoryModal.levelId)}
                className="tactile-btn w-full sm:w-auto min-h-[48px] px-5 rounded-2xl bg-amber-100 hover:bg-amber-200 text-[#3B2314] border-2 border-[#8D5524] font-display font-extrabold text-sm sm:text-base cursor-pointer whitespace-nowrap"
              >
                Chơi lại nhịp này
              </button>

              {victoryModal.levelId < BRIDGE_LEVELS.length ? (
                <button
                  type="button"
                  onClick={() => loadLevel(victoryModal.levelId + 1)}
                  data-testid="bridge-next-level-btn"
                  className="tactile-btn w-full sm:flex-1 min-h-[48px] px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white border-2 border-emerald-800 shadow-[0_3px_0_#064E3B] font-display font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>Sang Nhịp {victoryModal.levelId + 1}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    onBackToMap();
                  }}
                  data-testid="bridge-finish-to-map-btn"
                  className="tactile-btn w-full sm:flex-1 min-h-[48px] px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white border-2 border-emerald-800 shadow-[0_3px_0_#064E3B] font-display font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>Về Bản đồ Đảo Tỉ Lệ</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
