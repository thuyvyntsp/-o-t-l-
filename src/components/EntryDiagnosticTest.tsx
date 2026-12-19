import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  HelpCircle,
  Lightbulb,
  Loader2,
  Lock,
  RefreshCw,
  Square,
  Unlock,
  Volume2,
  Zap,
} from 'lucide-react';
import { ISLAND_GAMES, type StudentSession } from '../lib/islandLogic';
import {
  MAIN_DIAGNOSTIC_QUESTIONS,
  VERIFICATION_BANK,
  type DiagnosticGameId,
  type DiagnosticOptionKey,
  type DiagnosticQuestion,
} from '../data/diagnosticQuestions';
import {
  TELEMETRY_STATUS_META,
  TELEMETRY_STATUS_ORDER,
  applyVerificationResults,
  buildDiagnosticInsertPayload,
  classifyTelemetryItem,
  computeStatusSummary,
  resolveVerificationAttempt,
  roundTimeSec,
  selectVerificationQueue,
  type DiagnosticTestInsertPayload,
  type RawResponseItem,
  type TelemetryLabeledItem,
  type TelemetryStatus,
  type VerificationResultItem,
} from '../lib/diagnosticLogic';
import {
  requestTier2Diagnosis,
  saveDiagnosticAndAutoUnlock,
} from '../lib/diagnosticService';
import type {
  GameStartLevelRecommendation,
  GameUnlockRecommendation,
  Tier2DiagnosisResult,
} from '../lib/diagnosticTier2Logic';
import { DiagnosticMathText, DiagnosticVisual } from './DiagnosticVisual';

const ISLAND_BG = '/src/assets/images/island_map_backdrop_1797581210912.jpg';

const GAME_STATION_NAMES: Record<DiagnosticGameId, string> = {
  game1: 'Trạm 1 · Quán Ăn Siêu Tốc',
  game2: 'Trạm 2 · Phiêu Lưu Xây Cầu',
  game3: 'Trạm 3 · Đường Đua Tỉ Lệ',
  game4: 'Trạm 4 · Xưởng Pha Chế Dây Chuyền',
};

type DiagnosticPhase =
  | 'main'
  | 'verify_intro'
  | 'verify'
  | 'saving'
  | 'summary';

export interface DiagnosticCompletionRouting {
  unlockedGames: GameUnlockRecommendation;
  startLevels: GameStartLevelRecommendation;
}

export interface EntryDiagnosticTestProps {
  student: StudentSession;
  onComplete: (routing?: DiagnosticCompletionRouting) => void;
}

function StatusGlyph({ status, className = 'w-5 h-5' }: { status: TelemetryStatus; className?: string }) {
  switch (status) {
    case 'MASTERED':
      return <CheckCircle2 className={className} />;
    case 'SLOW_MASTERY':
      return <Clock className={className} />;
    case 'SUSPECTED_GUESS':
      return <HelpCircle className={className} />;
    case 'CARELESS_RUSH':
      return <Zap className={className} />;
    case 'COGNITIVE_STRUGGLE':
      return <AlertCircle className={className} />;
  }
}

function FriendlyRobotMascot() {
  return (
    <svg
      viewBox="0 0 96 96"
      className="w-20 h-20 sm:w-24 sm:h-24 mx-auto drop-shadow-[0_6px_10px_rgba(43,26,18,0.18)]"
      aria-hidden="true"
    >
      {/* Antenna */}
      <line x1="48" y1="16" x2="48" y2="26" stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="48" cy="13" r="5" fill="#FBBF24" stroke="#1E293B" strokeWidth="2.5" />
      {/* Head */}
      <rect x="20" y="26" width="56" height="40" rx="14" fill="#38BDF8" stroke="#1E293B" strokeWidth="3.2" />
      {/* Visor */}
      <rect x="27" y="34" width="42" height="23" rx="8" fill="#0F172A" />
      {/* Smiling Eyes */}
      <path d="M 35 46 Q 39 40 43 46" fill="none" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M 53 46 Q 57 40 61 46" fill="none" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" />
      {/* Torso */}
      <rect x="28" y="69" width="40" height="20" rx="9" fill="#E0F2FE" stroke="#1E293B" strokeWidth="3" />
      <circle cx="48" cy="79" r="4.5" fill="#10B981" />
      {/* Waving arms */}
      <path d="M 28 76 L 14 66" stroke="#1E293B" strokeWidth="5" strokeLinecap="round" />
      <path d="M 68 76 L 82 60" stroke="#1E293B" strokeWidth="5" strokeLinecap="round" />
      <circle cx="83" cy="59" r="4" fill="#FBBF24" stroke="#1E293B" strokeWidth="2" />
    </svg>
  );
}

export function EntryDiagnosticTest({ student, onComplete }: EntryDiagnosticTestProps) {
  const [phase, setPhase] = useState<DiagnosticPhase>('main');
  const [mainIndex, setMainIndex] = useState(0);
  const [verifyIndex, setVerifyIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<DiagnosticOptionKey | null>(null);

  const [rawResponses, setRawResponses] = useState<RawResponseItem[]>([]);
  const [labeledItems, setLabeledItems] = useState<TelemetryLabeledItem[]>([]);
  const [verifyQueue, setVerifyQueue] = useState<DiagnosticQuestion[]>([]);
  const [verifyResults, setVerifyResults] = useState<VerificationResultItem[]>([]);
  const [finalPayload, setFinalPayload] = useState<DiagnosticTestInsertPayload | null>(null);
  const [tier2Diagnosis, setTier2Diagnosis] = useState<Tier2DiagnosisResult | null>(null);
  const [revealedHints, setRevealedHints] = useState<Partial<Record<string, 1 | 2>>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Hidden timing ref — NEVER rendered in UI
  const questionShownAtRef = useRef<number>(Date.now());

  const currentQuestion: DiagnosticQuestion | null = useMemo(() => {
    if (phase === 'main') return MAIN_DIAGNOSTIC_QUESTIONS[mainIndex] ?? null;
    if (phase === 'verify') return verifyQueue[verifyIndex] ?? null;
    return null;
  }, [phase, mainIndex, verifyIndex, verifyQueue]);

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const handleToggleSpeak = useCallback(() => {
    if (!speechSupported || !currentQuestion) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }

    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(currentQuestion.speech_text);
    utterance.lang = 'vi-VN';
    utterance.rate = 0.92;

    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
    if (viVoice) {
      utterance.voice = viVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, [currentQuestion, isSpeaking, speechSupported, stopSpeech]);

  // Reset hidden timer & stop speech whenever a new question appears
  useEffect(() => {
    if (phase === 'main' || phase === 'verify') {
      questionShownAtRef.current = Date.now();
    }
    stopSpeech();
    return () => {
      stopSpeech();
    };
  }, [phase, mainIndex, verifyIndex, stopSpeech]);

  const persistFinalPayload = useCallback(
    async (payload: DiagnosticTestInsertPayload, existingDiagnosis?: Tier2DiagnosisResult) => {
      setFinalPayload(payload);
      setSaveError(null);
      setPhase('saving');

      let diagnosis = existingDiagnosis;
      if (!diagnosis) {
        const aiRes = await requestTier2Diagnosis({
          studentName: student.fullName,
          telemetryLabeled: payload.telemetry_labeled,
          verificationResults: payload.verification_results,
          statusSummary: payload.status_summary,
        });
        diagnosis = aiRes.diagnosis;
        setTier2Diagnosis(diagnosis);
      }

      // Guest preview mode (?autostart=diagnostic without studentId)
      if (!payload.student_id || payload.student_id.startsWith('demo-')) {
        setPhase('summary');
        return;
      }

      const res = await saveDiagnosticAndAutoUnlock(payload, diagnosis);
      if (!res.ok) {
        setSaveError(
          res.error
            ? `Chưa lưu được kết quả lên máy chủ (${res.error}). Em có thể thử lưu lại trước khi vào đảo nhé.`
            : 'Chưa lưu được kết quả lên máy chủ. Em có thể thử lưu lại nhé.'
        );
      }
      setPhase('summary');
    },
    [student.fullName]
  );

  const handleConfirmAnswer = useCallback(() => {
    if (!currentQuestion || !selectedOption) return;
    stopSpeech();

    const elapsedMs = Date.now() - questionShownAtRef.current;
    const studentTimeSec = roundTimeSec(elapsedMs);
    const isCorrect = selectedOption === currentQuestion.correct_option;

    if (phase === 'main') {
      const nextRaw: RawResponseItem[] = [
        ...rawResponses,
        {
          question_id: currentQuestion.question_id,
          selected_option: selectedOption,
          correct_option: currentQuestion.correct_option,
          is_correct: isCorrect,
          student_time_sec: studentTimeSec,
          answered_at: new Date().toISOString(),
        },
      ];
      const nextLabeled: TelemetryLabeledItem[] = [
        ...labeledItems,
        classifyTelemetryItem(currentQuestion, selectedOption, studentTimeSec),
      ];

      setRawResponses(nextRaw);
      setLabeledItems(nextLabeled);
      setSelectedOption(null);

      if (mainIndex < MAIN_DIAGNOSTIC_QUESTIONS.length - 1) {
        setMainIndex((i) => i + 1);
      } else {
        // Step 2: Check if any SUSPECTED_GUESS needs Step 3 verification (max 3, lowest level first)
        const queue = selectVerificationQueue(nextLabeled, VERIFICATION_BANK);
        if (queue.length > 0) {
          setVerifyQueue(queue);
          setVerifyIndex(0);
          setPhase('verify_intro');
        } else {
          const payload = buildDiagnosticInsertPayload({
            studentId: student.studentId,
            rawResponses: nextRaw,
            telemetryLabeled: nextLabeled,
            verificationResults: [],
          });
          void persistFinalPayload(payload);
        }
      }
      return;
    }

    if (phase === 'verify') {
      const attempt = resolveVerificationAttempt(
        currentQuestion,
        selectedOption,
        studentTimeSec
      );
      const nextVerifyResults = [...verifyResults, attempt];
      setVerifyResults(nextVerifyResults);
      setSelectedOption(null);

      if (verifyIndex < verifyQueue.length - 1) {
        setVerifyIndex((i) => i + 1);
      } else {
        const updatedLabeled = applyVerificationResults(labeledItems, nextVerifyResults);
        setLabeledItems(updatedLabeled);
        const payload = buildDiagnosticInsertPayload({
          studentId: student.studentId,
          rawResponses,
          telemetryLabeled: labeledItems,
          verificationResults: nextVerifyResults,
        });
        void persistFinalPayload(payload);
      }
    }
  }, [
    currentQuestion,
    labeledItems,
    mainIndex,
    persistFinalPayload,
    phase,
    rawResponses,
    selectedOption,
    stopSpeech,
    student.studentId,
    verifyIndex,
    verifyQueue.length,
    verifyResults,
  ]);

  const progressCurrent = phase === 'main' ? mainIndex + 1 : verifyIndex + 1;
  const progressTotal = phase === 'main' ? MAIN_DIAGNOSTIC_QUESTIONS.length : verifyQueue.length;
  const progressPct =
    phase === 'summary' || phase === 'saving'
      ? 100
      : progressTotal > 0
      ? Math.round((progressCurrent / progressTotal) * 100)
      : 0;

  const summary = useMemo(() => {
    if (finalPayload) return finalPayload.status_summary;
    return computeStatusSummary(labeledItems);
  }, [finalPayload, labeledItems]);

  return (
    <div
      className="relative w-full h-[100dvh] flex flex-col bg-[#FFFBF2] overflow-y-auto"
      data-testid="entry-diagnostic-test"
      data-phase={phase}
    >
      {/* Subtle warm island backdrop behind the parchment stage */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={ISLAND_BG}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-[0.14]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFF8EB]/90 via-[#FFFBF2]/95 to-[#F7EBD5]/95" />
      </div>

      {/* Clean Top Bar — Strictly NO Timer / NO Seconds */}
      <header className="relative z-10 shrink-0 h-14 sm:h-16 px-4 sm:px-6 bg-[#4A2C1A] border-b-[3px] border-[#2B1A12] text-amber-50 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-400 border-2 border-[#2B1A12] flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5 text-[#3B2314]" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-sm sm:text-base text-amber-100 leading-tight truncate">
              Thử thách Khởi hành Đảo Tỉ Lệ
            </h1>
            <p className="text-xs font-bold text-amber-200/90 truncate">
              {student.fullName}
            </p>
          </div>
        </div>

        {(phase === 'main' || phase === 'verify') && (
          <div
            className="flex flex-col items-end gap-1 shrink-0 min-w-[136px] sm:min-w-[190px]"
            data-testid="diagnostic-progress"
          >
            <span className="font-display font-extrabold text-xs sm:text-sm text-amber-100 whitespace-nowrap tabular-nums">
              {phase === 'main'
                ? `Câu ${progressCurrent} / ${progressTotal}`
                : `Câu xác thực nhanh ${progressCurrent} / ${progressTotal}`}
            </span>
            <div
              className="w-full h-2 rounded-full bg-[#2B1A12] overflow-hidden border border-amber-300/40"
              role="progressbar"
              aria-valuenow={progressCurrent}
              aria-valuemin={1}
              aria-valuemax={progressTotal}
            >
              <div
                className="h-full bg-amber-400 transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>
          </div>
        )}
      </header>

      {/* Main Content Stage */}
      <main className="relative z-10 flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col justify-center">
        {/* Main & Verification Question Card */}
        {(phase === 'main' || phase === 'verify') && currentQuestion && (
          <section
            className="bg-white border-[3px] border-[#8D5524] rounded-3xl p-4 sm:p-7 shadow-[0_8px_0_rgba(92,58,33,0.16)] flex flex-col gap-4 sm:gap-5"
            aria-labelledby="diagnostic-question-prompt"
            data-testid={`question-card-${currentQuestion.question_id}`}
          >
            {/* Unboxed Metadata + Voice Narration Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE0CC]">
              <div className="text-xs sm:text-sm font-bold text-[#7C4D27]">
                <span>{GAME_STATION_NAMES[currentQuestion.game_id]}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{currentQuestion.knowledge_unit}</span>
              </div>

              <button
                type="button"
                onClick={handleToggleSpeak}
                disabled={!speechSupported}
                data-testid="speak-question-btn"
                title={
                  speechSupported
                    ? isSpeaking
                      ? 'Dừng đọc đề'
                      : 'Nghe đọc đề bằng tiếng Việt'
                    : 'Trình duyệt chưa hỗ trợ đọc giọng nói'
                }
                className={`tactile-btn h-10 px-3.5 rounded-xl border-2 font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  isSpeaking
                    ? 'bg-sky-500 text-white border-sky-800 shadow-[0_2px_0_#075985]'
                    : 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-300 shadow-[0_2px_0_#7DD3FC] disabled:opacity-50'
                }`}
              >
                {isSpeaking ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>Dừng đọc</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>Nghe đọc đề</span>
                  </>
                )}
              </button>
            </div>

            {/* Question Prompt */}
            <h2
              id="diagnostic-question-prompt"
              className="font-display font-extrabold text-lg sm:text-[22px] text-[#3B2314] leading-relaxed"
            >
              <DiagnosticMathText text={currentQuestion.prompt} fractionSize="md" />
            </h2>

            {/* Optional Crisp SVG Illustration */}
            {currentQuestion.visualType && (
              <DiagnosticVisual visualType={currentQuestion.visualType} />
            )}

            {/* 4 Large Tactile Options (A, B, C, D) — min 56px height */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              role="radiogroup"
              aria-label="Chọn một đáp án đúng"
            >
              {currentQuestion.options.map((opt) => {
                const isSelected = selectedOption === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-testid={`option-${opt.key}`}
                    onClick={() => setSelectedOption(opt.key)}
                    className={`tactile-btn min-h-[60px] px-4 py-3 rounded-2xl border-[2.5px] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300 ${
                      isSelected
                        ? 'bg-amber-200/80 border-[#5C3A21] shadow-[0_4px_0_#5C3A21] text-[#2B1A12]'
                        : 'bg-[#FFFDF7] hover:bg-amber-50 border-[#D6B28D] shadow-[0_3px_0_#D6B28D] text-[#3B2314]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl border-2 font-display font-extrabold text-base flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-[#5C3A21] text-amber-100 border-[#3B2314]'
                            : 'bg-[#F3E5D0] text-[#5C3A21] border-[#C49A74]'
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span className="font-display font-extrabold text-lg sm:text-xl leading-snug">
                        <DiagnosticMathText text={opt.label} fractionSize="md" />
                      </span>
                    </div>
                    {isSelected && (
                      <Check className="w-5 h-5 text-[#3B2314] shrink-0" strokeWidth={3} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Single Primary Action: Chốt đáp án */}
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                disabled={!selectedOption}
                onClick={handleConfirmAnswer}
                data-testid="confirm-answer-btn"
                className="tactile-btn w-full sm:w-auto min-w-[200px] h-13 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-200 disabled:border-slate-300 disabled:text-slate-500 disabled:shadow-none text-white border-2 border-emerald-800 shadow-[0_4px_0_#14532D] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <span>Chốt đáp án</span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </button>
            </div>
          </section>
        )}

        {/* Step 3 Transition Screen: Friendly Robot Verification Banner */}
        {phase === 'verify_intro' && (
          <section
            className="bg-white border-[3px] border-[#8D5524] rounded-3xl p-6 sm:p-8 shadow-[0_8px_0_rgba(92,58,33,0.16)] text-center flex flex-col items-center gap-4"
            data-testid="verify-intro-panel"
          >
            <FriendlyRobotMascot />
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#3B2314] text-balance">
              Xác thực nhanh cùng Rô-bốt!
            </h2>
            <p className="max-w-lg text-base sm:text-lg font-bold text-[#5C3A21] leading-relaxed">
              &ldquo;Ồ, bạn trả lời nhanh như chớp! Thử thêm vài câu tương tự để Rô-bốt xác nhận siêu năng lực của bạn nhé!&rdquo;
            </p>
            <p className="text-xs sm:text-sm font-bold text-[#8B5A2B]">
              Gồm {verifyQueue.length} câu xác thực nhanh · Làm bình tĩnh và chắc chắn em nhé!
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedOption(null);
                setPhase('verify');
              }}
              data-testid="start-verify-btn"
              className="tactile-btn mt-2 min-w-[220px] h-13 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#3B2314] border-2 border-[#5C3A21] shadow-[0_4px_0_#5C3A21] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>Bắt đầu ngay</span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          </section>
        )}

        {/* Tier 2 AI Analyzing & Saving Screen */}
        {phase === 'saving' && (
          <section
            className="bg-white border-[3px] border-[#8D5524] rounded-3xl p-8 sm:p-10 shadow-[0_8px_0_rgba(92,58,33,0.16)] text-center flex flex-col items-center gap-4"
            data-testid="diagnostic-saving"
          >
            <FriendlyRobotMascot />
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#3B2314] max-w-lg text-balance">
              Rô-bốt AI đang phân tích siêu năng lực và mở khóa lộ trình cho em...
            </h2>
            <div className="inline-flex items-center justify-center gap-2 text-sm font-bold text-[#7C4D27]">
              <Loader2 className="w-4 h-4 text-amber-500 animate-spin shrink-0" />
              <span>Chỉ vài giây thôi, bản đồ phù hợp nhất với em đang được mở ra!</span>
            </div>
          </section>
        )}

        {/* Upgraded Summary Screen (Tier 1 Telemetry + Tier 2 AI Diagnosis + AS Learning Cards) */}
        {phase === 'summary' && (
          <section
            className="bg-white border-[3px] border-[#8D5524] rounded-3xl p-5 sm:p-7 shadow-[0_8px_0_rgba(92,58,33,0.16)] flex flex-col gap-5 my-auto"
            data-testid="diagnostic-summary"
          >
            {/* Header + Explorer Title */}
            <div className="text-center flex flex-col items-center">
              <FriendlyRobotMascot />
              {tier2Diagnosis && (
                <div
                  data-testid="explorer-title-badge"
                  className="mt-2 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 border-2 border-amber-400 text-[#4A2C1A] font-display font-extrabold text-sm sm:text-base"
                >
                  <Award className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Mức {tier2Diagnosis.competency_level} · {tier2Diagnosis.explorer_title}
                  </span>
                </div>
              )}
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#3B2314] mt-2 text-balance">
                Hoàn thành thử thách khởi hành!
              </h2>
              {tier2Diagnosis ? (
                <p
                  data-testid="student-ai-feedback"
                  className="max-w-2xl text-sm sm:text-base font-bold text-[#5C3A21] mt-2 leading-relaxed bg-[#FFF8EB] border border-[#E7D2B6] rounded-2xl px-4 py-3 text-balance"
                >
                  &ldquo;{tier2Diagnosis.student_feedback}&rdquo;
                </p>
              ) : (
                <p className="text-sm sm:text-base font-bold text-[#6B4423] mt-1 text-balance">
                  Cảm ơn {student.fullName}! Đây là bức tranh phân số ban đầu của em trên Đảo Tỉ Lệ:
                </p>
              )}
            </div>

            {/* 5 Telemetry Status Summary Cards (Icon + Label + Count, no hue-only) */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5"
              data-testid="status-summary-grid"
            >
              {TELEMETRY_STATUS_ORDER.map((status, idx) => {
                const meta = TELEMETRY_STATUS_META[status];
                const count = summary[status] ?? 0;
                const spanClass = idx < 3 ? 'lg:col-span-2' : 'lg:col-span-3';
                return (
                  <div
                    key={status}
                    data-testid={`summary-status-${status}`}
                    className={`${spanClass} rounded-2xl border-2 p-3 flex items-center justify-between gap-2.5 ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StatusGlyph status={status} className="w-5 h-5 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-display font-extrabold text-[13px] leading-tight text-balance">
                          {meta.label}
                        </p>
                        <p className="text-[11px] font-bold opacity-80 leading-tight mt-0.5 text-balance">
                          {meta.shortDesc}
                        </p>
                      </div>
                    </div>
                    <span className="font-display font-extrabold text-2xl tabular-nums shrink-0">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Recommended Auto-Unlock Roadmap */}
            {tier2Diagnosis && (
              <div className="pt-3 border-t border-[#EFE0CC]" data-testid="recommended-unlocks-panel">
                <h3 className="font-display font-extrabold text-base text-[#3B2314] mb-2.5 text-balance">
                  Lộ trình trạm chơi đã mở cho {student.fullName}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ISLAND_GAMES.map((game) => {
                    const isOpen = tier2Diagnosis.recommended_unlocks[game.id];
                    const startLv = tier2Diagnosis.recommended_start_levels[game.id];
                    return (
                      <div
                        key={game.id}
                        data-testid={`unlock-preview-${game.id}`}
                        className={`rounded-2xl border-2 p-3 flex flex-col justify-between gap-1.5 ${
                          isOpen
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display font-extrabold text-xs">
                            Trạm {game.orderIndex}
                          </span>
                          {isOpen ? (
                            <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                        </div>
                        <div className="font-display font-extrabold text-xs leading-tight text-balance">
                          {game.title}
                        </div>
                        <div className="text-[11px] font-bold">
                          {isOpen ? `Mở sẵn · Từ Mức ${startLv}` : 'Mở sau'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Self-Correction Cards (AS Learning) */}
            {tier2Diagnosis && tier2Diagnosis.self_correction_hints.length > 0 && (
              <div className="pt-3 border-t border-[#EFE0CC]" data-testid="self-correction-section">
                <div className="flex items-center gap-2 mb-2.5">
                  <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                  <h3 className="font-display font-extrabold text-base text-[#3B2314]">
                    Thẻ Tự Sửa Lỗi cùng Rô-bốt
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {tier2Diagnosis.self_correction_hints.map((hint) => {
                    const stepShown: 0 | 1 | 2 = revealedHints[hint.question_id] ?? 0;
                    const qMeta = MAIN_DIAGNOSTIC_QUESTIONS.find(
                      (q) => q.question_id === hint.question_id
                    );
                    return (
                      <div
                        key={hint.question_id}
                        data-testid={`hint-card-${hint.question_id}`}
                        className="rounded-2xl border-2 border-amber-200 bg-[#FFFDF7] p-3.5 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#7C4D27]">
                          <span>
                            Câu {hint.question_id} · {qMeta?.knowledge_unit ?? 'Phân số'}
                          </span>
                        </div>

                        {stepShown === 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedHints((prev) => ({
                                ...prev,
                                [hint.question_id]: 1,
                              }))
                            }
                            data-testid={`reveal-hint1-${hint.question_id}`}
                            className="tactile-btn h-9 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-400 text-[#4A2C1A] font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <span>Xem gợi ý bước 1</span>
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="space-y-2 text-xs sm:text-[13px] font-bold text-[#4A2C1A] leading-relaxed">
                            <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
                              <strong>Bước 1:</strong> {hint.hint_step_1}
                            </p>
                            {stepShown === 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedHints((prev) => ({
                                    ...prev,
                                    [hint.question_id]: 2,
                                  }))
                                }
                                data-testid={`reveal-hint2-${hint.question_id}`}
                                className="tactile-btn w-full h-9 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <span>Xem thêm gợi ý bước 2</span>
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <p className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-sky-950">
                                <strong>Bước 2:</strong> {hint.hint_step_2}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {saveError && (
              <div
                role="alert"
                className="rounded-2xl bg-rose-50 border-2 border-rose-300 p-3.5 flex flex-wrap items-center justify-between gap-3 text-rose-900"
              >
                <p className="text-xs sm:text-sm font-bold flex-1 min-w-[200px]">
                  {saveError}
                </p>
                {finalPayload && (
                  <button
                    type="button"
                    onClick={() => void persistFinalPayload(finalPayload, tier2Diagnosis ?? undefined)}
                    className="tactile-btn h-9 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Lưu lại</span>
                  </button>
                )}
              </div>
            )}

            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() =>
                  onComplete(
                    tier2Diagnosis
                      ? {
                          unlockedGames: tier2Diagnosis.recommended_unlocks,
                          startLevels: tier2Diagnosis.recommended_start_levels,
                        }
                      : undefined
                  )
                }
                data-testid="enter-island-map-btn"
                className="tactile-btn w-full sm:w-auto min-w-[260px] h-14 px-8 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white border-2 border-emerald-800 shadow-[0_4px_0_#14532D] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <span>Vào Bản Đồ Đảo Tỉ Lệ</span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
