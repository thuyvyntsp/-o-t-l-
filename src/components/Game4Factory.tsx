import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { StudentSession } from '../lib/islandLogic';
import {
  FACTORY_STAGES,
  getFactoryLevel,
  getFactoryStage,
  type SimpleFraction,
} from '../game/factoryLevels';
import {
  applyFactorySimplifyDivisor,
  clearSlot,
  createInitialFactoryState,
  divideTankIntoParts,
  evaluateFactoryPrimaryAction,
  flipInvertValve,
  getFactorySpotlightTarget,
  pickNumberTile,
  selectFractionChoice,
  selectWholeChoice,
  setActiveSlot,
  toggleBottlePour,
  toggleHoneyJar,
  toggleOrangeTray,
  toggleTankTier,
  undoFactoryAction,
  type FactorySpotlightTarget,
  type FactoryState,
  type SlotPart,
} from '../game/factoryLogic';
import { soundEngine } from '../game/soundEngine';
import { CelebrationLayer } from './CelebrationLayer';
import { FactoryLineScene, type FactoryMachinePhase } from './FactoryLineScene';
import { FactoryControlPanel } from './FactoryControlPanel';

export interface Game4FactoryProps {
  student?: StudentSession | null;
  currentStars?: number;
  initialLevel?: number;
  onBackToMap: () => void;
}

const IDLE_SPOTLIGHT_MS = 6000;

export function Game4Factory({
  student,
  currentStars = 0,
  initialLevel,
  onBackToMap,
}: Game4FactoryProps) {
  const startBatch =
    initialLevel && initialLevel >= 1 && initialLevel <= 9 ? initialLevel : 1;

  const [state, setState] = useState<FactoryState>(() => createInitialFactoryState(startBatch));
  const [completedBatches, setCompletedBatches] = useState<number[]>([]);
  const [displayStars, setDisplayStars] = useState<number>(currentStars);
  const [soundOn, setSoundOn] = useState<boolean>(soundEngine.isEnabled());

  const [machinePhase, setMachinePhase] = useState<FactoryMachinePhase>('idle');
  const [message, setMessage] = useState<string>(() => getFactoryLevel(startBatch).foremanIntro);
  const [isErrorTone, setIsErrorTone] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  // QoL: Lock Guide, Shake feedback, 6s Idle Spotlight
  const [lockGuideTarget, setLockGuideTarget] = useState<FactorySpotlightTarget | null>(null);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [idleSpotlightActive, setIdleSpotlightActive] = useState<boolean>(false);
  const [lastActivityTs, setLastActivityTs] = useState<number>(() => Date.now());

  // Celebration & Victory modal
  const [burstKey, setBurstKey] = useState<number>(0);
  const [victoryOpen, setVictoryOpen] = useState<boolean>(false);
  const [victoryStars, setVictoryStars] = useState<number>(0);

  // Standby tooltip for Rô-bốt AI (Step 5.2 will activate Gemini tutor)
  const [robotStandbyNotice, setRobotStandbyNotice] = useState<boolean>(false);

  const phaseTimerRef = useRef<number | null>(null);
  const victoryTimerRef = useRef<number | null>(null);

  const spec = getFactoryLevel(state.levelId);
  const stageInfo = getFactoryStage(spec.stage);

  useEffect(() => {
    setDisplayStars(currentStars);
  }, [currentStars]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const clearTimers = useCallback(() => {
    if (phaseTimerRef.current) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
    if (victoryTimerRef.current) {
      window.clearTimeout(victoryTimerRef.current);
      victoryTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopSpeech();
      clearTimers();
    };
  }, [stopSpeech, clearTimers]);

  // 6-second Idle Spotlight timer
  useEffect(() => {
    if (victoryOpen || machinePhase === 'running') {
      setIdleSpotlightActive(false);
      return;
    }
    setIdleSpotlightActive(false);
    const id = window.setTimeout(() => {
      setIdleSpotlightActive(true);
    }, IDLE_SPOTLIGHT_MS);
    return () => window.clearTimeout(id);
  }, [lastActivityTs, victoryOpen, machinePhase, state.levelId]);

  const touchActivity = useCallback(() => {
    setLastActivityTs(Date.now());
    setIdleSpotlightActive(false);
    setLockGuideTarget(null);
  }, []);

  const triggerShake = useCallback((targetId: string) => {
    setShakingId(targetId);
    setShakeKey((k) => k + 1);
    window.setTimeout(() => {
      setShakingId((curr) => (curr === targetId ? null : curr));
    }, 520);
  }, []);

  const handleToggleSpeak = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(message);
    utter.lang = 'vi-VN';
    utter.rate = 0.96;
    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
    if (viVoice) utter.voice = viVoice;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  }, [isSpeaking, message, stopSpeech]);

  const switchBatch = useCallback(
    (batchId: number) => {
      stopSpeech();
      clearTimers();
      const lvl = getFactoryLevel(batchId);
      setState(createInitialFactoryState(lvl.id));
      setMachinePhase('idle');
      setMessage(lvl.foremanIntro);
      setIsErrorTone(false);
      setVictoryOpen(false);
      setRobotStandbyNotice(false);
      setLockGuideTarget(null);
      setLastActivityTs(Date.now());
      setIdleSpotlightActive(false);
      soundEngine.playSlicePop(1);
    },
    [stopSpeech, clearTimers]
  );

  const handleUndo = useCallback(() => {
    touchActivity();
    stopSpeech();
    setState((prev) => undoFactoryAction(prev));
    setIsErrorTone(false);
    setMachinePhase('idle');
    soundEngine.playSlicePop(0);
  }, [touchActivity, stopSpeech]);

  const handleReset = useCallback(() => {
    touchActivity();
    stopSpeech();
    clearTimers();
    const lvl = getFactoryLevel(state.levelId);
    setState(createInitialFactoryState(lvl.id));
    setMachinePhase('idle');
    setMessage(lvl.foremanIntro);
    setIsErrorTone(false);
    soundEngine.playSlicePop(0);
  }, [touchActivity, stopSpeech, clearTimers, state.levelId]);

  const handleToggleSound = () => {
    const next = !soundOn;
    soundEngine.setEnabled(next);
    setSoundOn(next);
    if (next) soundEngine.playSlicePop(2);
  };

  // =========================================================================
  // INTERACTIVE CONTROL HANDLERS
  // =========================================================================

  const handleSetActiveSlot = (slot: SlotPart) => {
    touchActivity();
    setState((prev) => setActiveSlot(prev, slot));
    soundEngine.playSlicePop(0);
  };

  const handlePickNumberTile = (val: number) => {
    touchActivity();
    const res = pickNumberTile(state, val);
    if (res.blockedByLock) {
      soundEngine.playMismatchSpark();
      setLockGuideTarget('flip-valve');
      triggerShake(`tile-${val}`);
      setMessage(res.feedback ?? 'Hãy lật van đảo ngược trước nhé!');
      setIsErrorTone(true);
      return;
    }
    setState(res.state);
    setIsErrorTone(false);
    soundEngine.playSlicePop(val);
  };

  const handleClearSlot = (slot: SlotPart) => {
    touchActivity();
    setState((prev) => clearSlot(prev, slot));
    setIsErrorTone(false);
    soundEngine.playSlicePop(0);
  };

  const handleApplyDivisor = (divisor: number) => {
    touchActivity();
    const res = applyFactorySimplifyDivisor(state, divisor);
    setMessage(res.feedback);
    if (res.blockedByLock) {
      soundEngine.playMismatchSpark();
      setIsErrorTone(true);
      setLockGuideTarget(
        spec.kind === 'div_fraction_whole' && !state.valveFlipped ? 'flip-valve' : 'number-tile'
      );
      triggerShake(`div-${divisor}`);
      return;
    }
    if (!res.ok) {
      soundEngine.playMismatchSpark();
      setIsErrorTone(true);
      triggerShake(`div-${divisor}`);
      return;
    }
    soundEngine.playHappyChime(2);
    setIsErrorTone(false);
    setState(res.state);
  };

  const handleToggleBottle = (bottleIdx: number) => {
    touchActivity();
    const next = toggleBottlePour(state, bottleIdx);
    setState(next);
    setIsErrorTone(false);
    soundEngine.playLiquidPour();
    const numFifths = next.pouredBottles.length * 2;
    if (next.pouredBottles.length === 3) {
      setMessage('Đã đổ đủ 3 chai si-rô dâu (6/5 lít)! Hãy chạm chọn thẻ kết quả 6/5 lít bên dưới nhé!');
    } else {
      setMessage(`Mực si-rô dâu trong bồn đang là ${numFifths}/5 lít. Tiếp tục đưa đủ 3 chai vào bồn nhé!`);
    }
  };

  const handleSelectFractionChoice = (choice: SimpleFraction) => {
    touchActivity();
    const res = selectFractionChoice(state, choice);
    if (res.blockedByLock) {
      soundEngine.playMismatchSpark();
      setLockGuideTarget('bottle-pour');
      triggerShake(`frac-${choice.num}-${choice.den}`);
      setMessage(res.feedback ?? 'Hãy đổ đủ 3 chai vào bồn trước nhé!');
      setIsErrorTone(true);
      return;
    }
    setState(res.state);
    setIsErrorTone(false);
    soundEngine.playSlicePop(2);
  };

  const handleFlipValve = () => {
    touchActivity();
    setState((prev) => flipInvertValve(prev));
    setIsErrorTone(false);
    soundEngine.playSyncClick(4);
    if (spec.kind === 'div_same_den') {
      setMessage('Tuyệt lắm! Van đã lật thành 3/4 × 4/1 = 12/4. Giờ bạn chạm đặt đủ số lọ 1/4 lít lên băng chuyền nhé!');
    } else if (spec.kind === 'div_diff_den') {
      setMessage('Đã lật van thành 2/3 × 5/3! Bạn chạm thẻ số điền Tử số và Mẫu số vào đồng hồ kết quả nhé!');
    } else if (spec.kind === 'div_fraction_whole') {
      setMessage('Đẹp quá! 4/5 : 2 đã biến đổi thành 4/5 × 1/2. Điền kết quả nhân rồi rút gọn về tối giản nhé!');
    } else if (spec.kind === 'finale_two_step') {
      setMessage('Bước 2: Van đã lật thành 6 × 4/3 = 24/3! Bạn chọn số chai nước chanh tương ứng nhé!');
    }
  };

  const handleToggleJar = (jarIdx: number) => {
    touchActivity();
    const res = toggleHoneyJar(state, jarIdx);
    if (res.blockedByLock) {
      soundEngine.playMismatchSpark();
      setLockGuideTarget('flip-valve');
      triggerShake(`jar-${jarIdx}`);
      setMessage(res.feedback ?? 'Hãy bấm Lật van đảo ngược trước nhé!');
      setIsErrorTone(true);
      return;
    }
    setState(res.state);
    setIsErrorTone(false);
    soundEngine.playSlicePop(jarIdx + 1);
  };

  const handleToggleTray = (trayIdx: number) => {
    touchActivity();
    const next = toggleOrangeTray(state, trayIdx);
    setState(next);
    setIsErrorTone(false);
    soundEngine.playSlicePop(trayIdx + 2);
    const count = next.selectedTrays.length * 4;
    setMessage(
      `Bạn đang chọn ${next.selectedTrays.length} khay cam (${count} quả). Chọn đúng 2 khay rồi chạm thẻ số xác nhận nhé!`
    );
  };

  const handleDivideTank = () => {
    touchActivity();
    setState((prev) => divideTankIntoParts(prev));
    setIsErrorTone(false);
    soundEngine.playSyncClick(5);
    if (spec.kind === 'fraction_of_number_tank') {
      setMessage('Bồn 20 lít đã chia đều thành 5 tầng (mỗi tầng 4 lít)! Chạm chọn 3 tầng rồi chọn thẻ số lít nhé!');
    } else {
      setMessage('Bước 1: Bồn 15 lít đã chia thành 5 phần bằng nhau (mỗi phần 3 lít)! Hãy chọn 2 phần nhé!');
    }
  };

  const handleToggleTier = (tierIdx: number) => {
    touchActivity();
    const res = toggleTankTier(state, tierIdx);
    if (res.blockedByLock) {
      soundEngine.playMismatchSpark();
      setLockGuideTarget('divide-tank');
      triggerShake(`tier-${tierIdx}`);
      setMessage(res.feedback ?? 'Hãy chia bồn làm 5 phần bằng nhau trước nhé!');
      setIsErrorTone(true);
      return;
    }
    setState(res.state);
    setIsErrorTone(false);
    soundEngine.playLiquidPour();
  };

  const handleSelectWholeChoice = (val: number) => {
    touchActivity();
    const res = selectWholeChoice(state, val);
    if (res.blockedByLock) {
      soundEngine.playMismatchSpark();
      if (spec.kind === 'fraction_of_number_trays') {
        setLockGuideTarget('tray-toggle');
      } else if (spec.kind === 'fraction_of_number_tank') {
        setLockGuideTarget(state.tankDivided ? 'tier-toggle' : 'divide-tank');
      } else {
        setLockGuideTarget('flip-valve');
      }
      triggerShake(`whole-${val}`);
      setMessage(res.feedback ?? 'Hãy hoàn thành bước phía trên trước nhé!');
      setIsErrorTone(true);
      return;
    }
    setState(res.state);
    setIsErrorTone(false);
    soundEngine.playSlicePop(3);
  };

  // =========================================================================
  // PRIMARY CTA: "Khởi động Dây chuyền!" / Batch 9 Step 1 Transfer
  // =========================================================================

  const handlePrimaryAction = () => {
    touchActivity();
    stopSpeech();
    clearTimers();

    const evalRes = evaluateFactoryPrimaryAction(state);

    if (evalRes.isFinaleStep1Advance && evalRes.nextState) {
      soundEngine.playHappyChime(3);
      setState(evalRes.nextState);
      setMessage(evalRes.feedback);
      setIsErrorTone(false);
      setMachinePhase('idle');
      return;
    }

    setMessage(evalRes.feedback);

    if (!evalRes.passed) {
      soundEngine.playMismatchSpark();
      setIsErrorTone(true);
      setMachinePhase('warning');
      if (evalRes.lockGuideTarget) {
        setLockGuideTarget(evalRes.lockGuideTarget);
      }
      phaseTimerRef.current = window.setTimeout(() => {
        setMachinePhase('idle');
      }, 1100);
      return;
    }

    // Passed! Run conveyor line & sparkle bottles
    setIsErrorTone(false);
    setMachinePhase('running');
    setBurstKey((k) => k + 1);

    const alreadyDone = completedBatches.includes(spec.id);
    const earned = alreadyDone ? 0 : spec.starsReward;
    setVictoryStars(earned);

    if (spec.id === 9) {
      soundEngine.playFeverFanfare();
    } else {
      soundEngine.playHappyChime(3);
    }

    if (!alreadyDone) {
      setCompletedBatches((prev) => [...prev, spec.id]);
      setDisplayStars((prev) => prev + spec.starsReward);
    }

    victoryTimerRef.current = window.setTimeout(() => {
      setVictoryOpen(true);
    }, 850);
  };

  const spotlightTarget: FactorySpotlightTarget | null = idleSpotlightActive
    ? getFactorySpotlightTarget(state)
    : null;

  const isFinaleStep1 = spec.kind === 'finale_two_step' && state.finaleStep === 1;
  const primaryLabel = isFinaleStep1
    ? 'Chuyển 6 lít sang máy đóng chai'
    : 'Khởi động Dây chuyền!';
  const primarySpotlight =
    spotlightTarget === 'launch-btn' || spotlightTarget === 'finale-transfer';

  return (
    <div
      className="h-screen w-full overflow-hidden flex flex-col bg-gradient-to-b from-teal-100 via-amber-50/70 to-amber-100/80 text-slate-900 select-none"
      data-testid="game4-factory"
    >
      {/* Celebration Confetti Layer */}
      <CelebrationLayer
        burstKey={burstKey}
        starsEarned={victoryStars}
        formulaFlyText={null}
        conceptPhase="idle"
      />

      {/* ===================================================================== */}
      {/* TIER 1: HEADER                                                        */}
      {/* ===================================================================== */}
      <header className="shrink-0 bg-white/95 border-b-2 border-teal-200 px-3 py-1.5 shadow-xs z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 flex-wrap">
          {/* Left: Back to Map + Stage & Batch Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onBackToMap();
              }}
              data-testid="factory-back-to-map"
              className="tactile-btn min-h-[44px] px-3 rounded-xl bg-teal-50 hover:bg-teal-100 border-2 border-teal-300 text-teal-900 font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Về Bản đồ</span>
            </button>

            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-teal-700 truncate">
                {stageInfo.code} · {stageInfo.title}
              </div>
              <h1
                className="font-display font-extrabold text-sm sm:text-base text-slate-900 truncate leading-tight"
                data-testid="factory-batch-title"
              >
                {spec.title}
              </h1>
            </div>
          </div>

          {/* Center: Quick Batch 1–9 Selector */}
          <nav
            aria-label="Chọn nhanh Mẻ pha chế 1 đến 9"
            className="hidden lg:flex items-center gap-2 bg-teal-50/80 border border-teal-200 rounded-xl px-2 py-1"
          >
            {FACTORY_STAGES.map((st) => (
              <div key={st.id} className="flex items-center gap-1">
                <span className="text-[10px] font-extrabold text-teal-700 mr-0.5">C{st.id}:</span>
                {st.batchIds.map((batchId) => {
                  const active = state.levelId === batchId;
                  const done = completedBatches.includes(batchId);
                  return (
                    <button
                      key={batchId}
                      type="button"
                      onClick={() => switchBatch(batchId)}
                      data-testid={`factory-batch-btn-${batchId}`}
                      aria-label={`Chuyển đến Mẻ ${batchId}`}
                      className={`min-w-[32px] h-8 rounded-lg font-display font-extrabold text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-600 text-white border-teal-800 shadow-xs'
                          : done
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-400 hover:bg-emerald-200'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-teal-100'
                      }`}
                    >
                      {done && !active ? '✓' : batchId}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Right: Student Name + Total Stars + Sound Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {student && (
              <span className="hidden xl:inline text-xs font-extrabold text-slate-600 max-w-[110px] truncate">
                {student.fullName}
              </span>
            )}
            <div
              className="flex items-center gap-1.5 bg-amber-100 border-2 border-amber-400 text-amber-950 rounded-xl px-3 min-h-[40px] font-display font-extrabold text-sm tabular-nums"
              data-testid="factory-stars-count"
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

        {/* Compact Batch 1-9 bar on smaller screens */}
        <div className="lg:hidden mt-1.5 flex items-center justify-center gap-1 overflow-x-auto pb-0.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((batchId) => {
            const active = state.levelId === batchId;
            const done = completedBatches.includes(batchId);
            return (
              <button
                key={batchId}
                type="button"
                onClick={() => switchBatch(batchId)}
                className={`min-w-[30px] h-7 rounded-lg font-display font-extrabold text-xs border cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white border-teal-800'
                    : done
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                      : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {batchId}
              </button>
            );
          })}
        </div>
      </header>

      {/* ===================================================================== */}
      {/* TIER 2: FACTORY CONVEYOR SCENE + INTERACTIVE CONTROL BENCH            */}
      {/* ===================================================================== */}
      <main className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-3 py-1.5 flex flex-col gap-2 overflow-hidden">
        {/* Upper Half: Sunlit Factory Conveyor SVG + Foreman Speech */}
        <section className="flex-[49] min-h-0 w-full">
          <FactoryLineScene
            state={state}
            machinePhase={machinePhase}
            message={message}
            isErrorTone={isErrorTone}
            isSpeaking={isSpeaking}
            onToggleSpeak={handleToggleSpeak}
          />
        </section>

        {/* Lower Half: Interactive Control Bench */}
        <section className="flex-[51] min-h-0 w-full">
          <FactoryControlPanel
            state={state}
            spotlightTarget={spotlightTarget}
            lockGuideTarget={lockGuideTarget}
            shakeKey={shakeKey}
            shakingId={shakingId}
            onSetActiveSlot={handleSetActiveSlot}
            onPickNumberTile={handlePickNumberTile}
            onClearSlot={handleClearSlot}
            onApplyDivisor={handleApplyDivisor}
            onToggleBottle={handleToggleBottle}
            onSelectFractionChoice={handleSelectFractionChoice}
            onFlipValve={handleFlipValve}
            onToggleJar={handleToggleJar}
            onToggleTray={handleToggleTray}
            onDivideTank={handleDivideTank}
            onToggleTier={handleToggleTier}
            onSelectWholeChoice={handleSelectWholeChoice}
          />
        </section>
      </main>

      {/* ===================================================================== */}
      {/* TIER 3: BOTTOM ACTION TOOLBAR + STANDBY AI ROBOT BUTTON               */}
      {/* ===================================================================== */}
      <footer className="shrink-0 bg-white/95 border-t-2 border-teal-200 px-3 py-2 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          {/* Left: Undo & Reset */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={state.history.length === 0 || machinePhase === 'running'}
              data-testid="factory-undo-btn"
              className="tactile-btn min-h-[46px] px-3.5 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed text-slate-800 font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
              <span>Lùi 1 bước</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={machinePhase === 'running'}
              data-testid="factory-reset-btn"
              className="tactile-btn min-h-[46px] px-3.5 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-45 text-slate-800 font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Làm lại</span>
            </button>
          </div>

          {/* Center: Big Primary Conveyor CTA */}
          <button
            type="button"
            onClick={handlePrimaryAction}
            disabled={machinePhase === 'running'}
            data-testid="factory-launch-btn"
            className={`tactile-btn min-h-[50px] px-6 sm:px-9 rounded-2xl border-2 font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-65 ${
              isFinaleStep1
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-700'
                : 'bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white border-emerald-800'
            } ${primarySpotlight ? 'animate-idle-spotlight' : ''}`}
          >
            {isFinaleStep1 ? (
              <ArrowRight className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5 fill-amber-300 text-amber-200" />
            )}
            <span>{primaryLabel}</span>
          </button>

          {/* Right: Standby Rô-bốt AI Button (Step 5.2 will activate Gemini tutor) */}
          <div className="relative">
            {robotStandbyNotice && (
              <div
                role="status"
                data-testid="factory-robot-standby-tip"
                className="absolute bottom-full right-0 mb-2 w-64 rounded-xl bg-slate-900 text-amber-100 border border-teal-400 px-3 py-2 text-xs font-bold shadow-lg"
              >
                Rô-bốt Quản đốc AI cho Xưởng Pha Chế đang sạc pin và sẽ sẵn sàng ngay ở bước tiếp theo nhé!
              </div>
            )}
            <button
              type="button"
              onClick={() => setRobotStandbyNotice((v) => !v)}
              data-testid="factory-robot-ai-btn"
              aria-label="Rô-bốt AI (đang ở trạng thái chờ)"
              className="tactile-btn min-h-[46px] px-3.5 rounded-xl border-2 border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-600 font-display font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bot className="w-5 h-5 text-teal-600" />
              <span className="hidden sm:inline">Rô-bốt AI</span>
            </button>
          </div>
        </div>
      </footer>

      {/* ===================================================================== */}
      {/* BATCH COMPLETION VICTORY MODAL (2-LINE GRADE 4 RULE SUMMARY)          */}
      {/* ===================================================================== */}
      {victoryOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Hoàn thành mẻ pha chế"
          data-testid="factory-victory-modal"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF9] border-[3px] border-teal-600 shadow-2xl p-6 text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-400 flex items-center justify-center mb-3">
              <Trophy className="w-9 h-9 text-amber-500" />
            </div>

            <h2 className="font-display font-extrabold text-2xl text-slate-900">
              {spec.id === 9 ? 'Hoàn thành Xưởng Pha Chế!' : `Hoàn thành Mẻ ${spec.id}/9!`}
            </h2>
            <p className="text-sm font-extrabold text-teal-700 mt-0.5">{spec.title}</p>

            {victoryStars > 0 && (
              <div className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-100 border-2 border-amber-400 text-amber-900 font-display font-extrabold text-base">
                <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                <span>+{victoryStars} sao thưởng!</span>
              </div>
            )}

            {/* Concise 2-line Grade 4 mathematical rule summary (strictly NO mixed numbers) */}
            <div
              className="mt-4 rounded-2xl bg-teal-50/85 border-2 border-teal-200 p-3.5 text-left space-y-1.5"
              data-testid="factory-victory-summary"
            >
              <div className="text-xs font-extrabold uppercase tracking-wide text-teal-800">
                Ghi nhớ quy tắc Toán lớp 4
              </div>
              <p className="text-sm font-bold text-slate-800 leading-relaxed">
                • {spec.summaryLines[0]}
              </p>
              <p className="text-sm font-bold text-slate-800 leading-relaxed">
                • {spec.summaryLines[1]}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => switchBatch(spec.id)}
                className="tactile-btn min-h-[48px] px-4 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-display font-extrabold text-sm cursor-pointer"
              >
                Làm lại mẻ này
              </button>

              {spec.id < 9 ? (
                <button
                  type="button"
                  onClick={() => switchBatch(spec.id + 1)}
                  data-testid="factory-next-batch-btn"
                  className="tactile-btn min-h-[48px] px-6 rounded-xl bg-emerald-500 hover:bg-emerald-600 border-2 border-emerald-800 text-white font-display font-extrabold text-base inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <span>Sang Mẻ {spec.id + 1}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    onBackToMap();
                  }}
                  data-testid="factory-finish-map-btn"
                  className="tactile-btn min-h-[48px] px-6 rounded-xl bg-teal-600 hover:bg-teal-700 border-2 border-teal-900 text-white font-display font-extrabold text-base inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <span>Về Bản đồ Đảo Tỉ Lệ</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
