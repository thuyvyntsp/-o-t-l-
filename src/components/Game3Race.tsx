import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Flag,
  RotateCcw,
  Star,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { StudentSession } from '../lib/islandLogic';
import {
  fetchStudentGame3ChatLogs,
  fetchStudentGame3Progress,
  fetchStudentTotalStarsFromProgress,
  insertStudentAiChatLog,
  upsertGameOrderProgressAndSyncStars,
} from '../lib/supabaseService';
import { createInitialOrderStats } from '../game/fractionMath';
import type { OrderAttemptStats } from '../game/types';
import {
  buildOrderCompletionUpsertPayload,
  hydrateGame3ProgressFromRows,
} from '../game/game1SyncLogic';
import {
  parseTutorResponse,
  type AiChatLogEntry,
  type TutorCategory,
  type TutorHistoryMessage,
} from '../game/aiTutor';
import {
  buildLiveRaceContext,
  RACE_BATTERY_FALLBACK_MESSAGE,
} from '../game/raceAiTutor';
import {
  getRaceLevel,
  getRaceStage,
  RACE_STAGES,
} from '../game/raceLevels';
import {
  applyFuelDivisor,
  chooseGateForCurrentCard,
  clearInspectionSlot,
  clearReciprocalSlot,
  confirmFinaleStep1,
  createInitialRaceState,
  evaluateRaceLaunch,
  flipReciprocalCard,
  getRecommendedRaceTarget,
  pickInspectionNumber,
  pickReciprocalNumber,
  removeCarFromPodiumSlot,
  resetRaceState,
  selectCompareLane,
  selectCompareSign,
  setInspectionSlot,
  setReciprocalSlot,
  syncCompareLaneA,
  syncSortCarsToEighths,
  toggleCarOnPodium,
  undoRaceState,
  type CarId,
  type CompareGate,
  type CompareSign,
  type LaneId,
  type RaceSpotlightTarget,
  type RaceState,
  type SlotPart,
} from '../game/raceLogic';
import { soundEngine } from '../game/soundEngine';
import { CelebrationLayer } from './CelebrationLayer';
import { RaceTrackScene, type RaceCarPhase } from './RaceTrackScene';
import { RaceControlPanel } from './RaceControlPanel';
import { RaceAiTutorDrawer } from './RaceAiTutorDrawer';

interface Game3RaceProps {
  student: StudentSession | null;
  currentStars: number;
  initialLevel?: number;
  onTotalStarsChange?: (totalStars: number) => void;
  onBackToMap: () => void;
}

const IDLE_SPOTLIGHT_DELAY_MS = 6000;

export function Game3Race({
  student,
  currentStars,
  initialLevel,
  onTotalStarsChange,
  onBackToMap,
}: Game3RaceProps) {
  const startLevelId = initialLevel && initialLevel >= 1 && initialLevel <= 9 ? initialLevel : 1;

  const [state, setState] = useState<RaceState>(() => createInitialRaceState(startLevelId));
  const [message, setMessage] = useState<string>(() => getRaceLevel(startLevelId).technicianIntro);
  const [isErrorTone, setIsErrorTone] = useState(false);
  const [carPhase, setCarPhase] = useState<RaceCarPhase>('idle');

  // Isolated per-student progress & stats (hydrated directly from Supabase, never shared localStorage)
  const [completedLaps, setCompletedLaps] = useState<number[]>([]);
  const [lapStats, setLapStats] = useState<Record<number, OrderAttemptStats>>(() =>
    createInitialOrderStats()
  );
  const [displayStars, setDisplayStars] = useState<number>(currentStars);
  const [lastWrongFeedback, setLastWrongFeedback] = useState<string | null>(null);

  // QoL: Lock Guide, Shake feedback, 6-second Idle Spotlight
  const [lockGuideTarget, setLockGuideTarget] = useState<string | null>(null);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [idleSpotlightActive, setIdleSpotlightActive] = useState(false);

  // Victory Modal & Celebration
  const [victorySummary, setVictorySummary] = useState<[string, string] | null>(null);
  const [victoryStars, setVictoryStars] = useState(0);
  const [burstKey, setBurstKey] = useState(0);

  // Audio & Vietnamese TTS
  const [soundOn, setSoundOn] = useState(() => soundEngine.isEnabled());
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Live Gemini AI Technician Side Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<AiChatLogEntry[]>([]);
  const [isAiTyping, setIsAiTyping] = useState(false);

  const idleTimerRef = useRef<number | null>(null);
  const launchTimerRef = useRef<number | null>(null);

  const spec = getRaceLevel(state.levelId);
  const stageInfo = getRaceStage(spec.stage);

  // Keep displayStars synchronized when currentStars prop updates for guests
  useEffect(() => {
    if (!student?.studentId) {
      setDisplayStars(currentStars);
    }
  }, [currentStars, student?.studentId]);

  // Hydrate per-student Game 3 progress, AI chat logs, total stars, and assigned_start_level.game3 from Supabase
  useEffect(() => {
    if (!student?.studentId) return;
    let active = true;

    const assignedStart = student.assignedStartLevel?.game3 ?? 1;

    Promise.all([
      fetchStudentGame3Progress(student.studentId),
      fetchStudentGame3ChatLogs(student.studentId),
      fetchStudentTotalStarsFromProgress(student.studentId),
    ])
      .then(([progressRows, chatLogs, starsInfo]) => {
        if (!active) return;

        const hydrated = hydrateGame3ProgressFromRows(progressRows, assignedStart);
        setCompletedLaps(hydrated.completedLapIds);
        setLapStats(hydrated.lapStats);
        setChatMessages(chatLogs);

        if (starsInfo && starsInfo.hasRows) {
          setDisplayStars(starsInfo.totalStars);
          onTotalStarsChange?.(starsInfo.totalStars);
        } else {
          setDisplayStars(student.totalStars);
        }

        // Only jump to assigned start / first uncompleted lap if no explicit ?level= test override
        if (!initialLevel) {
          const targetLapSpec = getRaceLevel(hydrated.initialLapId);
          setState(createInitialRaceState(hydrated.initialLapId));
          setMessage(targetLapSpec.technicianIntro);
          setIsErrorTone(false);
          setCarPhase('idle');
          setVictorySummary(null);
          setLastWrongFeedback(null);
        }
      })
      .catch((err) => {
        console.error('Hydrate Game 3 Supabase error:', err);
      });

    return () => {
      active = false;
    };
  }, [student?.studentId, student?.assignedStartLevel?.game3, student?.totalStars, initialLevel, onTotalStarsChange]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const clearTimers = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (launchTimerRef.current !== null) {
      window.clearTimeout(launchTimerRef.current);
      launchTimerRef.current = null;
    }
  }, []);

  // Reset 6-second Idle Spotlight on every interaction
  const touchActivity = useCallback(() => {
    setIdleSpotlightActive(false);
    setLockGuideTarget(null);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setIdleSpotlightActive(true);
    }, IDLE_SPOTLIGHT_DELAY_MS);
  }, []);

  useEffect(() => {
    touchActivity();
    return () => {
      clearTimers();
      stopSpeech();
    };
  }, [state.levelId, touchActivity, clearTimers, stopSpeech]);

  const triggerShake = useCallback((id: string) => {
    setShakingId(id);
    setShakeKey((k) => k + 1);
  }, []);

  const switchLap = useCallback(
    (levelId: number) => {
      clearTimers();
      stopSpeech();
      const targetSpec = getRaceLevel(levelId);
      setState(createInitialRaceState(levelId));
      setMessage(targetSpec.technicianIntro);
      setIsErrorTone(false);
      setCarPhase('idle');
      setVictorySummary(null);
      setLockGuideTarget(null);
      setShakingId(null);
      setLastWrongFeedback(null);
      setIdleSpotlightActive(false);
      touchActivity();
    },
    [clearTimers, stopSpeech, touchActivity]
  );

  const handleToggleSpeak = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = 'vi-VN';
    utterance.rate = 0.96;
    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
    if (viVoice) utterance.voice = viVoice;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [isSpeaking, message, stopSpeech]);

  const handleToggleSound = useCallback(() => {
    const next = !soundOn;
    soundEngine.setEnabled(next);
    setSoundOn(next);
  }, [soundOn]);

  // --- INTERACTION HANDLERS ---

  const handleUndo = useCallback(() => {
    if (state.history.length === 0 || carPhase === 'racing') return;
    touchActivity();
    soundEngine.playSlicePop(1);
    setState((prev) => undoRaceState(prev));
    setIsErrorTone(false);
    setMessage('Đã lùi lại 1 bước! Em tiếp tục tinh chỉnh nhé.');
  }, [state.history.length, carPhase, touchActivity]);

  const handleReset = useCallback(() => {
    if (carPhase === 'racing') return;
    touchActivity();
    soundEngine.playSlicePop(0);
    setState(resetRaceState(state.levelId));
    setMessage(spec.technicianIntro);
    setIsErrorTone(false);
    setCarPhase('idle');
    setVictorySummary(null);
  }, [carPhase, state.levelId, spec.technicianIntro, touchActivity]);

  const handleApplyDivisor = useCallback(
    (divisor: number) => {
      if (carPhase === 'racing') return;
      touchActivity();
      const res = applyFuelDivisor(state, divisor);
      setState(res.nextState);
      setMessage(res.message);
      setIsErrorTone(!res.accepted);
      if (res.accepted) {
        soundEngine.playSyncClick(divisor);
      } else {
        soundEngine.playMismatchSpark();
        triggerShake(`div-${divisor}`);
        setLastWrongFeedback(res.message);
      }
    },
    [carPhase, state, touchActivity, triggerShake]
  );

  const handleSetInspectionSlot = useCallback(
    (slot: SlotPart) => {
      touchActivity();
      setState((prev) => setInspectionSlot(prev, slot));
    },
    [touchActivity]
  );

  const handlePickInspectionNumber = useCallback(
    (val: number) => {
      if (carPhase === 'racing') return;
      touchActivity();
      soundEngine.playSlicePop(val);
      setState((prev) => pickInspectionNumber(prev, val));
      setIsErrorTone(false);
    },
    [carPhase, touchActivity]
  );

  const handleClearInspectionSlot = useCallback(
    (slot: SlotPart) => {
      if (carPhase === 'racing') return;
      touchActivity();
      soundEngine.playSlicePop(0);
      setState((prev) => clearInspectionSlot(prev, slot));
    },
    [carPhase, touchActivity]
  );

  const handleSelectCompareSign = useCallback(
    (sign: CompareSign) => {
      if (carPhase === 'racing') return;
      touchActivity();
      soundEngine.playSlicePop(2);
      setState((prev) => selectCompareSign(prev, sign));
      setIsErrorTone(false);
    },
    [carPhase, touchActivity]
  );

  const handleSyncLaneA = useCallback(() => {
    if (carPhase === 'racing') return;
    touchActivity();
    soundEngine.playSyncClick(6);
    setState((prev) => syncCompareLaneA(prev));
    setIsErrorTone(false);
    setMessage('Đã đồng bộ Làn A thành 4/6 cùng mẫu số 6 với Làn B (5/6)! Giờ hãy chạm chọn làn mạnh hơn nhé!');
  }, [carPhase, touchActivity]);

  const handleSelectLane = useCallback(
    (lane: LaneId) => {
      if (carPhase === 'racing') return;
      touchActivity();
      const res = selectCompareLane(state, lane);
      setState(res.nextState);
      setMessage(res.message);
      setIsErrorTone(!res.accepted);
      if (res.locked) {
        soundEngine.playMismatchSpark();
        triggerShake(`lane-${lane}`);
        setLockGuideTarget('lane-sync');
        setLastWrongFeedback(res.message);
      } else {
        soundEngine.playSlicePop(lane === 'A' ? 3 : 4);
      }
    },
    [carPhase, state, touchActivity, triggerShake]
  );

  const handleChooseGate = useCallback(
    (gate: CompareGate) => {
      if (carPhase === 'racing') return;
      touchActivity();
      const res = chooseGateForCurrentCard(state, gate);
      setState(res.nextState);
      setMessage(res.message);
      setIsErrorTone(!res.accepted);
      if (res.accepted) {
        soundEngine.playHappyChime(res.nextState.compareOneIndex);
      } else {
        soundEngine.playBoing();
        triggerShake(`gate-${gate}`);
        setLastWrongFeedback(res.message);
      }
    },
    [carPhase, state, touchActivity, triggerShake]
  );

  const handleFlipReciprocal = useCallback(() => {
    if (carPhase === 'racing') return;
    touchActivity();
    soundEngine.playSyncClick(5);
    setState((prev) => flipReciprocalCard(prev));
    setIsErrorTone(false);
    setMessage('Xoay lật xong rồi! Tử số và mẫu số đã đổi chỗ cho nhau. Sẵn sàng thì bấm ga nhé!');
  }, [carPhase, touchActivity]);

  const handleSetReciprocalSlot = useCallback(
    (slot: SlotPart) => {
      touchActivity();
      setState((prev) => setReciprocalSlot(prev, slot));
    },
    [touchActivity]
  );

  const handlePickReciprocalNumber = useCallback(
    (val: number) => {
      if (carPhase === 'racing') return;
      touchActivity();
      soundEngine.playSlicePop(val);
      setState((prev) => pickReciprocalNumber(prev, val));
      setIsErrorTone(false);
    },
    [carPhase, touchActivity]
  );

  const handleClearReciprocalSlot = useCallback(
    (slot: SlotPart) => {
      if (carPhase === 'racing') return;
      touchActivity();
      soundEngine.playSlicePop(0);
      setState((prev) => clearReciprocalSlot(prev, slot));
    },
    [carPhase, touchActivity]
  );

  const handleSyncSortEighths = useCallback(() => {
    if (carPhase === 'racing') return;
    touchActivity();
    soundEngine.playSyncClick(8);
    setState((prev) => syncSortCarsToEighths(prev));
    setIsErrorTone(false);
    setMessage('Cả 3 xe đã chia cùng 8 vạch (/8)! Hãy chạm từng xe để xếp từ bé đến lớn vào 3 ô xuất phát nhé!');
  }, [carPhase, touchActivity]);

  const handleToggleSortCar = useCallback(
    (carId: CarId) => {
      if (carPhase === 'racing') return;
      touchActivity();
      soundEngine.playSlicePop(3);
      setState((prev) => toggleCarOnPodium(prev, carId));
      setIsErrorTone(false);
    },
    [carPhase, touchActivity]
  );

  const handleRemovePodiumSlot = useCallback(
    (slotIdx: 0 | 1 | 2) => {
      if (carPhase === 'racing') return;
      touchActivity();
      soundEngine.playSlicePop(1);
      setState((prev) => removeCarFromPodiumSlot(prev, slotIdx));
    },
    [carPhase, touchActivity]
  );

  // --- RECORD WRONG ATTEMPT ON LAUNCH ---

  const recordWrongAttempt = useCallback((lapId: number, feedbackText: string) => {
    setLastWrongFeedback(feedbackText);
    setLapStats((prev) => {
      const existing = prev[lapId] ?? {
        orderId: lapId,
        completed: false,
        attemptsCount: 0,
        wrongCount: 0,
        firstTryCorrect: false,
        starsEarned: 0,
      };
      return {
        ...prev,
        [lapId]: {
          ...existing,
          wrongCount: existing.wrongCount + 1,
          attemptsCount: existing.attemptsCount + 1,
        },
      };
    });
  }, []);

  // --- PRIMARY CTA ("Xác nhận động cơ" on Lap 9 Step 1, or "Bấm Ga Xuất Phát!" / "Bấm Ga Về Đích!") ---

  const handlePrimaryAction = useCallback(() => {
    if (carPhase === 'racing') return;
    touchActivity();

    // Lap 9 Step 1 -> Step 2 transition
    if (spec.kind === 'finale_two_step' && state.finaleStep === 1) {
      const stepRes = confirmFinaleStep1(state);
      setState(stepRes.nextState);
      setMessage(stepRes.message);
      setIsErrorTone(!stepRes.advanced);
      if (stepRes.advanced) {
        soundEngine.playHappyChime(2);
      } else {
        soundEngine.playBoing();
        recordWrongAttempt(spec.id, stepRes.message);
        setCarPhase('rev_fail');
        launchTimerRef.current = window.setTimeout(() => setCarPhase('idle'), 750);
      }
      return;
    }

    const result = evaluateRaceLaunch(state);
    setMessage(result.feedback);
    setIsErrorTone(!result.passed);

    if (!result.passed) {
      recordWrongAttempt(spec.id, result.feedback);
      if (result.locked && result.lockTargetId) {
        setLockGuideTarget(result.lockTargetId);
        soundEngine.playMismatchSpark();
      } else {
        soundEngine.playBoing();
      }
      setCarPhase('rev_fail');
      launchTimerRef.current = window.setTimeout(() => setCarPhase('idle'), 760);
      return;
    }

    // Passed! Launch race car across checkered finish line
    setCarPhase('racing');
    setBurstKey((k) => k + 1);

    const existingStat = lapStats[spec.id];
    const alreadyDone = completedLaps.includes(spec.id) || Boolean(existingStat?.completed);
    const earnedForBadge = alreadyDone ? 0 : spec.starsReward;
    setVictoryStars(earnedForBadge);

    if (spec.id === 9) {
      soundEngine.playFeverFanfare();
    } else {
      soundEngine.playHappyChime(3);
    }

    // Build exact Supabase payload (preserves first_try_correct & highest stars_earned on replay)
    const upsertPayload = buildOrderCompletionUpsertPayload({
      studentId: student?.studentId ?? '',
      gameId: 'game3',
      orderId: spec.id,
      existingStat,
      earnedStarsThisRun: spec.starsReward,
    });

    setLapStats((prev) => ({
      ...prev,
      [spec.id]: {
        orderId: spec.id,
        shift: spec.stage,
        completed: true,
        wrongCount: upsertPayload.wrong_attempts,
        attemptsCount: Math.max(1, upsertPayload.wrong_attempts + 1),
        firstTryCorrect: upsertPayload.first_try_correct,
        starsEarned: upsertPayload.stars_earned,
        robotHintsUsed: prev[spec.id]?.robotHintsUsed ?? 0,
      },
    }));

    if (!alreadyDone) {
      setCompletedLaps((prev) => (prev.includes(spec.id) ? prev : [...prev, spec.id]));
      setDisplayStars((prev) => prev + spec.starsReward);
    }

    // Sync to Supabase `game_progress` & sum ALL games' stars into `students.total_stars`
    if (student?.studentId) {
      upsertGameOrderProgressAndSyncStars(upsertPayload)
        .then(({ totalStars }) => {
          if (typeof totalStars === 'number' && Number.isFinite(totalStars)) {
            setDisplayStars(totalStars);
            onTotalStarsChange?.(totalStars);
          }
        })
        .catch((err) => {
          console.error('Sync Game 3 lap progress error:', err);
        });
    }

    launchTimerRef.current = window.setTimeout(() => {
      setVictorySummary(result.summaryLines ?? spec.summaryLines);
    }, 950);
  }, [
    carPhase,
    completedLaps,
    lapStats,
    onTotalStarsChange,
    recordWrongAttempt,
    spec,
    state,
    student?.studentId,
    touchActivity,
  ]);

  // --- GEMINI AI TECHNICIAN CHAT HANDLER (SAVES TO SUPABASE `ai_chat_logs` WITH `game_id: 'game3'`) ---

  const handleSendToAI = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isAiTyping) return;
      touchActivity();

      const activeLapId = spec.id;
      const nowIso = new Date().toISOString();

      const studentEntry: AiChatLogEntry = {
        id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: activeLapId,
        timestamp: nowIso,
        sender: 'student',
        text: trimmed,
        category: null,
      };

      const historyPayload: TutorHistoryMessage[] = chatMessages
        .filter((m) => m.orderId === activeLapId)
        .slice(-6)
        .map((m) => ({
          role: m.sender === 'student' ? 'user' : 'assistant',
          text: m.text,
        }));

      setChatMessages((prev) => [...prev, studentEntry]);
      setIsAiTyping(true);

      // Persist student message to Supabase `ai_chat_logs` (game_id: 'game3', category: null)
      if (student?.studentId) {
        insertStudentAiChatLog({
          studentId: student.studentId,
          gameId: 'game3',
          orderId: activeLapId,
          sender: 'student',
          message: trimmed,
          category: null,
        }).catch(() => undefined);
      }

      const contextSummary = buildLiveRaceContext({
        level: spec,
        state,
        wrongAttemptsOnLap: lapStats[activeLapId]?.wrongCount ?? 0,
        lastWrongFeedback,
      });

      let replyText = RACE_BATTERY_FALLBACK_MESSAGE;
      let replyCategory: TutorCategory = 'GOI_Y';

      try {
        const res = await fetch('/api/tutor/game3', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            contextSummary,
            history: historyPayload,
          }),
        });

        const data = (await res.json().catch(() => null)) as
          | { reply?: string; category?: TutorCategory }
          | null;

        if (data?.reply && typeof data.reply === 'string' && data.reply.trim().length > 0) {
          const parsed = parseTutorResponse(data.reply);
          replyText = parsed.text;
          replyCategory = data.category ?? parsed.category;
        }
      } catch {
        replyText = RACE_BATTERY_FALLBACK_MESSAGE;
        replyCategory = 'GOI_Y';
      }

      const robotEntry: AiChatLogEntry = {
        id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: activeLapId,
        timestamp: new Date().toISOString(),
        sender: 'robot',
        text: replyText,
        category: replyCategory,
      };

      setChatMessages((prev) => [...prev, robotEntry]);
      setIsAiTyping(false);

      // Persist robot reply + category tag into Supabase `ai_chat_logs` (game_id: 'game3')
      if (student?.studentId) {
        insertStudentAiChatLog({
          studentId: student.studentId,
          gameId: 'game3',
          orderId: activeLapId,
          sender: 'robot',
          message: replyText,
          category: replyCategory,
        }).catch(() => undefined);
      }
    },
    [chatMessages, isAiTyping, lapStats, lastWrongFeedback, spec, state, student?.studentId, touchActivity]
  );

  const spotlightTarget: RaceSpotlightTarget | null = idleSpotlightActive
    ? getRecommendedRaceTarget(state)
    : null;

  const isFinaleStep1 = spec.kind === 'finale_two_step' && state.finaleStep === 1;
  const isFinaleStep2 = spec.kind === 'finale_two_step' && state.finaleStep === 2;
  const primaryLabel = isFinaleStep1
    ? 'Xác nhận động cơ'
    : isFinaleStep2
      ? 'Bấm Ga Về Đích!'
      : 'Bấm Ga Xuất Phát!';
  const primarySpotlight =
    spotlightTarget === 'launch-btn' || spotlightTarget === 'finale-confirm';

  return (
    <div className="h-screen w-full overflow-hidden flex flex-col bg-gradient-to-b from-sky-100 via-amber-50/70 to-amber-100/80 text-slate-900 select-none">
      {/* Confetti Celebration Layer */}
      <CelebrationLayer
        burstKey={burstKey}
        starsEarned={victoryStars}
        formulaFlyText={null}
        conceptPhase="idle"
      />

      {/* ===================================================================== */}
      {/* TIER 1: HEADER                                                        */}
      {/* ===================================================================== */}
      <header className="shrink-0 bg-white/95 border-b-2 border-sky-200 px-3 py-1.5 shadow-xs z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 flex-wrap">
          {/* Left: Back to Map + Stage & Lap Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onBackToMap();
              }}
              data-testid="race-back-to-map"
              className="tactile-btn min-h-[44px] px-3 rounded-xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-300 text-sky-900 font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Về Bản đồ</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-sky-700">
                  {stageInfo.code} · {stageInfo.title}
                </span>
              </div>
              <h1
                className="font-display font-extrabold text-sm sm:text-base text-slate-900 truncate leading-tight"
                data-testid="race-lap-title"
              >
                {spec.title}
              </h1>
            </div>
          </div>

          {/* Center: Quick 1–9 Stage/Lap Selector for easy testing */}
          <nav
            aria-label="Chọn nhanh Vòng đua 1 đến 9"
            className="hidden lg:flex items-center gap-2 bg-sky-50/80 border border-sky-200 rounded-xl px-2 py-1"
          >
            {RACE_STAGES.map((st) => (
              <div key={st.id} className="flex items-center gap-1">
                <span className="text-[10px] font-extrabold text-sky-700 mr-0.5">C{st.id}:</span>
                {st.lapIds.map((lapId) => {
                  const active = state.levelId === lapId;
                  const done = completedLaps.includes(lapId);
                  return (
                    <button
                      key={lapId}
                      type="button"
                      onClick={() => switchLap(lapId)}
                      data-testid={`race-lap-btn-${lapId}`}
                      aria-label={`Chuyển đến Vòng ${lapId}`}
                      className={`min-w-[32px] h-8 rounded-lg font-display font-extrabold text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-600 text-white border-sky-800 shadow-xs'
                          : done
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-400 hover:bg-emerald-200'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-100'
                      }`}
                    >
                      {done && !active ? '✓' : lapId}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Right: Student name + Star Counter + Sound Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {student && (
              <span className="hidden xl:inline text-xs font-extrabold text-slate-600 max-w-[110px] truncate">
                {student.fullName}
              </span>
            )}
            <div
              className="flex items-center gap-1.5 bg-amber-100 border-2 border-amber-400 text-amber-950 rounded-xl px-3 min-h-[40px] font-display font-extrabold text-sm tabular-nums"
              data-testid="race-stars-count"
            >
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              <span>{displayStars}</span>
            </div>
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="tactile-btn min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 flex items-center justify-center cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Compact Lap 1-9 bar on smaller screens (< lg) */}
        <div className="lg:hidden mt-1.5 flex items-center justify-center gap-1 overflow-x-auto pb-0.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lapId) => {
            const active = state.levelId === lapId;
            const done = completedLaps.includes(lapId);
            return (
              <button
                key={lapId}
                type="button"
                onClick={() => switchLap(lapId)}
                className={`min-w-[30px] h-7 rounded-lg font-display font-extrabold text-xs border cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white border-sky-800'
                    : done
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                      : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {lapId}
              </button>
            );
          })}
        </div>
      </header>

      {/* ===================================================================== */}
      {/* TIER 2: RACETRACK SCENE + INTERACTIVE CONTROL BENCH                   */}
      {/* ===================================================================== */}
      <main className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-3 py-1.5 flex flex-col gap-2 overflow-hidden">
        {/* Upper Half: Coastal SVG Racetrack + Technician Speech (height adapts to 1/2/3 lanes) */}
        <section
          className={`${
            spec.kind === 'sort_three_cars'
              ? 'flex-[55]'
              : spec.kind === 'compare_same_den' || spec.kind === 'compare_diff_den'
                ? 'flex-[52]'
                : 'flex-[48]'
          } min-h-0 w-full`}
        >
          <RaceTrackScene
            state={state}
            carPhase={carPhase}
            message={message}
            isErrorTone={isErrorTone}
            isSpeaking={isSpeaking}
            onToggleSpeak={handleToggleSpeak}
          />
        </section>

        {/* Lower Half: Interactive Tuning Bench */}
        <section
          className={`${
            spec.kind === 'sort_three_cars'
              ? 'flex-[45]'
              : spec.kind === 'compare_same_den' || spec.kind === 'compare_diff_den'
                ? 'flex-[48]'
                : 'flex-[52]'
          } min-h-0 w-full`}
        >
          <RaceControlPanel
            state={state}
            spotlightTarget={spotlightTarget}
            lockGuideTarget={lockGuideTarget}
            shakeKey={shakeKey}
            shakingId={shakingId}
            onApplyDivisor={handleApplyDivisor}
            onSetInspectionSlot={handleSetInspectionSlot}
            onPickInspectionNumber={handlePickInspectionNumber}
            onClearInspectionSlot={handleClearInspectionSlot}
            onSelectCompareSign={handleSelectCompareSign}
            onSyncLaneA={handleSyncLaneA}
            onSelectLane={handleSelectLane}
            onChooseGate={handleChooseGate}
            onFlipReciprocal={handleFlipReciprocal}
            onSetReciprocalSlot={handleSetReciprocalSlot}
            onPickReciprocalNumber={handlePickReciprocalNumber}
            onClearReciprocalSlot={handleClearReciprocalSlot}
            onSyncSortEighths={handleSyncSortEighths}
            onToggleSortCar={handleToggleSortCar}
            onRemovePodiumSlot={handleRemovePodiumSlot}
          />
        </section>
      </main>

      {/* ===================================================================== */}
      {/* TIER 3: BOTTOM ACTION TOOLBAR + LIVE AI ROBOT BUTTON                  */}
      {/* ===================================================================== */}
      <footer className="shrink-0 bg-white/95 border-t-2 border-sky-200 px-3 py-2 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          {/* Left: Undo & Reset */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={state.history.length === 0 || carPhase === 'racing'}
              data-testid="race-undo-btn"
              className="tactile-btn min-h-[46px] px-3.5 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed text-slate-800 font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
              <span>Lùi 1 bước</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={carPhase === 'racing'}
              data-testid="race-reset-btn"
              className="tactile-btn min-h-[46px] px-3.5 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 text-slate-800 font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Làm lại</span>
            </button>
          </div>

          {/* Center: Big Primary Launch CTA */}
          <button
            type="button"
            onClick={handlePrimaryAction}
            disabled={carPhase === 'racing'}
            data-testid="race-launch-btn"
            className={`tactile-btn min-h-[50px] px-6 sm:px-9 rounded-2xl border-2 font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-65 ${
              isFinaleStep1
                ? 'bg-sky-600 hover:bg-sky-500 text-white border-sky-800'
                : 'bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white border-emerald-800'
            } ${primarySpotlight ? 'animate-idle-spotlight' : ''}`}
          >
            {isFinaleStep1 ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <Zap className="w-5 h-5 fill-amber-300 text-amber-200" />
            )}
            <span>{primaryLabel}</span>
          </button>

          {/* Right: Live AI Robot Technician Drawer Trigger */}
          <button
            type="button"
            onClick={() => {
              touchActivity();
              setDrawerOpen(true);
            }}
            data-testid="race-robot-ai-btn"
            aria-label="Mở trợ lý Rô-bốt Kỹ thuật viên AI"
            className="tactile-btn min-h-[46px] px-3.5 rounded-xl border-2 border-sky-500 bg-gradient-to-b from-sky-500 to-sky-600 hover:from-sky-400 hover:to-sky-500 text-white font-display font-extrabold text-sm inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Bot className="w-5 h-5 text-amber-200" />
            <span className="hidden sm:inline">Rô-bốt AI</span>
          </button>
        </div>
      </footer>

      {/* ===================================================================== */}
      {/* LIVE AI ROBOT TECHNICIAN SIDE DRAWER                                  */}
      {/* ===================================================================== */}
      <RaceAiTutorDrawer
        open={drawerOpen}
        level={spec}
        messages={chatMessages}
        isTyping={isAiTyping}
        onClose={() => setDrawerOpen(false)}
        onSendToAI={handleSendToAI}
      />

      {/* ===================================================================== */}
      {/* VICTORY MODAL WITH CONCISE 2-LINE GRADE 4 MATH SUMMARY                */}
      {/* ===================================================================== */}
      {victorySummary && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="race-victory-modal"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF9] border-4 border-amber-400 shadow-2xl p-6 flex flex-col items-center text-center gap-4">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center border-2 ${
                spec.id === 9
                  ? 'bg-amber-100 border-amber-500 text-amber-600'
                  : 'bg-emerald-100 border-emerald-500 text-emerald-600'
              }`}
            >
              {spec.id === 9 ? <Trophy className="w-9 h-9" /> : <Flag className="w-8 h-8" />}
            </div>

            <div>
              <h2 className="font-display font-extrabold text-2xl text-slate-900">
                {spec.id === 9
                  ? 'Cúp Vô Địch Đường Đua Tỉ Lệ!'
                  : `Về đích xuất sắc Vòng ${spec.id}!`}
              </h2>
              {victoryStars > 0 && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 bg-amber-100 text-amber-900 border border-amber-400 px-3 py-0.5 rounded-xl font-display font-extrabold text-sm">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                  <span>+{victoryStars} sao thưởng</span>
                </div>
              )}
            </div>

            {/* Concise 2-line Grade 4 Math Summary */}
            <div
              className="w-full rounded-2xl bg-sky-50 border-2 border-sky-200 px-4 py-3 text-left flex flex-col gap-1.5"
              data-testid="race-victory-summary"
            >
              <p className="text-sm font-extrabold text-slate-800 leading-snug">
                • {victorySummary[0]}
              </p>
              <p className="text-sm font-bold text-sky-900 leading-snug">
                • {victorySummary[1]}
              </p>
            </div>

            <div className="w-full flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleReset}
                className="tactile-btn min-h-[48px] px-4 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-display font-extrabold text-sm cursor-pointer"
              >
                Chơi lại vòng này
              </button>

              {spec.id < 9 ? (
                <button
                  type="button"
                  onClick={() => switchLap(spec.id + 1)}
                  data-testid="race-next-lap-btn"
                  className="tactile-btn min-h-[48px] px-6 rounded-xl border-2 border-emerald-800 bg-emerald-500 hover:bg-emerald-600 text-white font-display font-extrabold text-base inline-flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <span>Vòng {spec.id + 1}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    onBackToMap();
                  }}
                  data-testid="race-finish-map-btn"
                  className="tactile-btn min-h-[48px] px-6 rounded-xl border-2 border-amber-700 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base inline-flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Trophy className="w-4 h-4" />
                  <span>Về Bản đồ Đảo Tỉ Lệ</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
