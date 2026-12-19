import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  MessageSquare,
  RotateCcw,
  Star,
  Unlock,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  ISLAND_GAMES,
  resolveGameUnlocked,
  type ClassRecord,
  type GameId,
  type StudentRecord,
} from '../lib/islandLogic';
import {
  AI_CATEGORY_LABELS,
  buildNineOrderRows,
  DASHBOARD_GAME_META,
  filterStudentAiChatLogs,
  isAlertCategory,
  type AiChatFilterOption,
  type DashboardGameId,
  type StudentAnalytics,
} from '../lib/teacherAnalytics';
import type { TutorCategory } from '../game/aiTutor';
import {
  TELEMETRY_STATUS_META,
  TELEMETRY_STATUS_ORDER,
} from '../lib/diagnosticLogic';
import type { StoredDiagnosticRecord } from '../lib/diagnosticService';
import { Award, Compass } from 'lucide-react';

export interface StudentDetailModalProps {
  classRecord: ClassRecord;
  student: StudentRecord;
  diagnosticRecord?: StoredDiagnosticRecord | null;
  analyticsByGame: Record<DashboardGameId, StudentAnalytics>;
  initialGameId?: DashboardGameId;
  savingOverrideKey: string | null;
  onToggleStudentGame: (student: StudentRecord, gameId: GameId) => Promise<boolean>;
  onResetOverrideToClassDefault: (student: StudentRecord) => Promise<boolean>;
  onClose: () => void;
}

type ModalTab = 'progress' | 'chat' | 'diagnostic';

function formatLogTimestamp(raw: string): string {
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} · ${dd}/${mo}`;
}

function getTierTextClass(tier: 'nhan_biet' | 'thong_hieu' | 'van_dung'): string {
  if (tier === 'nhan_biet') return 'text-emerald-800 bg-emerald-50 border-emerald-200';
  if (tier === 'thong_hieu') return 'text-sky-800 bg-sky-50 border-sky-200';
  return 'text-amber-800 bg-amber-50 border-amber-200';
}

function getCategoryStyle(category: TutorCategory | null): {
  container: string;
  labelClass: string;
  labelText: string;
} | null {
  if (!category) return null;
  if (category === 'NGOAI_LE') {
    return {
      container: 'bg-orange-50 border-orange-300',
      labelClass: 'text-orange-800 font-extrabold',
      labelText: 'Ngoài lề (NGOAI_LE)',
    };
  }
  if (category === 'GIAO_TIEP') {
    return {
      container: 'bg-rose-50 border-rose-300',
      labelClass: 'text-rose-800 font-extrabold',
      labelText: 'Giao tiếp (GIAO_TIEP)',
    };
  }
  if (category === 'KIEN_THUC') {
    return {
      container: 'bg-sky-50/60 border-sky-200',
      labelClass: 'text-sky-800 font-bold',
      labelText: 'Kiến thức (KIEN_THUC)',
    };
  }
  return {
    container: 'bg-[#FFFDF7] border-[#E5D5C0]',
    labelClass: 'text-emerald-800 font-bold',
    labelText: 'Gợi ý (GOI_Y)',
  };
}

export function StudentDetailModal({
  classRecord,
  student,
  diagnosticRecord = null,
  analyticsByGame,
  initialGameId = 'game1',
  savingOverrideKey,
  onToggleStudentGame,
  onResetOverrideToClassDefault,
  onClose,
}: StudentDetailModalProps) {
  const [activeGameId, setActiveGameId] = useState<DashboardGameId>(initialGameId);
  const [activeTab, setActiveTab] = useState<ModalTab>('progress');
  const [chatFilter, setChatFilter] = useState<AiChatFilterOption>('ALL');
  const [overrideNotice, setOverrideNotice] = useState<string | null>(null);

  useEffect(() => {
    setActiveGameId(initialGameId);
    setChatFilter('ALL');
  }, [student.id, initialGameId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const analytics = analyticsByGame[activeGameId];
  const gameMeta = DASHBOARD_GAME_META[activeGameId];

  const orderRows = useMemo(
    () => buildNineOrderRows(analytics.progressByOrder, activeGameId),
    [analytics.progressByOrder, activeGameId]
  );

  const filteredChats = useMemo(
    () => filterStudentAiChatLogs(analytics.chatLogs, chatFilter),
    [analytics.chatLogs, chatFilter]
  );

  const hasCustomOverride =
    student.unlocked_games_override !== null &&
    student.unlocked_games_override !== undefined;

  const isResettingOverride = savingOverrideKey === `${student.id}-reset`;

  const filterButtons: Array<{ key: AiChatFilterOption; label: string; count: number; isAlert?: boolean }> = [
    { key: 'ALL', label: 'Tất cả', count: analytics.chatLogs.length },
    { key: 'GOI_Y', label: 'Gợi ý (GOI_Y)', count: analytics.ai.GOI_Y },
    { key: 'KIEN_THUC', label: 'Kiến thức (KIEN_THUC)', count: analytics.ai.KIEN_THUC },
    { key: 'NGOAI_LE', label: 'Ngoài lề (NGOAI_LE)', count: analytics.ai.NGOAI_LE, isAlert: true },
    { key: 'GIAO_TIEP', label: 'Giao tiếp (GIAO_TIEP)', count: analytics.ai.GIAO_TIEP, isAlert: true },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#23140B]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      data-testid="student-detail-modal-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-detail-modal-title"
        onClick={(e) => e.stopPropagation()}
        data-testid="student-detail-modal"
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#FFFDF9] border border-[#D8C3A5] rounded-2xl shadow-xl flex flex-col text-[#3B2314] select-text"
      >
        {/* Modal Header & Tabs (Sticky while scrolling) */}
        <div className="sticky top-0 z-10 shrink-0">
          <div className="px-5 py-4 bg-[#3B2314] text-amber-50 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="student-detail-modal-title"
              className="font-display font-extrabold text-lg sm:text-xl leading-snug truncate"
            >
              {student.full_name}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-semibold text-amber-200/90 tabular-nums">
              <span>{classRecord.class_name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Mã lớp: {classRecord.class_code}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                {student.total_stars} sao
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {gameMeta.shortLabel}: Hoàn thành {analytics.completedCount}/9 {gameMeta.unitSingular}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ chi tiết học sinh"
            data-testid="close-student-detail-btn"
            className="w-9 h-9 rounded-xl bg-[#5C3A21] hover:bg-[#6E472A] text-amber-100 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2-Tab Navigation Bar + Quick Trò 1 / Trò 2 Switcher */}
        <div className="shrink-0 px-5 pt-2.5 bg-[#FBF7F0] border-b border-[#E5D5C0] flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Chi tiết báo cáo học sinh"
            className="flex items-center gap-2 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'progress'}
              onClick={() => setActiveTab('progress')}
              data-testid="student-modal-tab-progress"
              className={`px-3.5 py-2.5 text-sm font-display font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'progress'
                  ? 'border-[#3B2314] text-[#3B2314]'
                  : 'border-transparent text-[#8B5A2B] hover:text-[#3B2314]'
              }`}
            >
              Kết quả 9 nhiệm vụ &amp; Quyền riêng
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
              data-testid="student-modal-tab-chat"
              className={`px-3.5 py-2.5 text-sm font-display font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer ${
                activeTab === 'chat'
                  ? 'border-[#3B2314] text-[#3B2314]'
                  : 'border-transparent text-[#8B5A2B] hover:text-[#3B2314]'
              }`}
            >
              <span>Nhật ký chat Rô-bốt AI ({analytics.chatLogs.length})</span>
              {analytics.ai.alertCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-rose-700 tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-rose-600" aria-hidden="true" />
                  {analytics.ai.alertCount} cảnh báo
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'diagnostic'}
              onClick={() => setActiveTab('diagnostic')}
              data-testid="student-modal-tab-diagnostic"
              className={`px-3.5 py-2.5 text-sm font-display font-extrabold border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'diagnostic'
                  ? 'border-[#3B2314] text-[#3B2314]'
                  : 'border-transparent text-[#8B5A2B] hover:text-[#3B2314]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>Chẩn đoán đầu vào</span>
            </button>
          </div>

          {/* Quick Trò 1 / Trò 2 / Trò 3 Switcher usable across both tabs */}
          <div
            role="group"
            aria-label="Chuyển đổi giữa Trò 1, Trò 2 và Trò 3"
            data-testid="student-modal-game-switcher"
            className="inline-flex items-center gap-1 bg-white p-1 mb-2 rounded-xl border border-[#DFCCB4]"
          >
            {(['game1', 'game2', 'game3'] as DashboardGameId[]).map((gid) => {
              const active = activeGameId === gid;
              const gAnalytics = analyticsByGame[gid];
              return (
                <button
                  key={gid}
                  type="button"
                  onClick={() => {
                    setActiveGameId(gid);
                    setChatFilter('ALL');
                  }}
                  data-testid={`student-modal-switch-${gid}`}
                  aria-pressed={active}
                  className={`h-8 px-3 rounded-lg text-xs font-display font-extrabold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#3B2314] text-amber-100 shadow-sm'
                      : 'text-[#6B4423] hover:bg-amber-50'
                  }`}
                >
                  <span>{DASHBOARD_GAME_META[gid].shortLabel}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-amber-300' : 'text-[#8B5A2B]'
                    }`}
                  >
                    ({gAnalytics.completedCount}/9)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        </div>

        {/* Modal Body */}
        <div className="p-5">
          {activeTab === 'progress' ? (
            <div className="space-y-6">
              {/* Section 1: 9-Mission Results Table */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-display font-extrabold text-base text-[#3B2314]">
                    Kết quả chi tiết 9{' '}
                    {activeGameId === 'game3'
                      ? 'vòng đua'
                      : activeGameId === 'game2'
                      ? 'nhịp cầu'
                      : 'đơn hàng'}{' '}
                    – {gameMeta.fullName}
                  </h3>
                  <div className="text-xs font-semibold text-[#7C4D27] tabular-nums">
                    Đúng lần đầu:{' '}
                    <strong className="text-[#3B2314]">{analytics.firstTryCorrectCount}</strong>{' '}
                    {gameMeta.unitSingular}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Tổng thử sai:{' '}
                    <strong className="text-[#3B2314]">{analytics.totalWrongAttempts}</strong> lần
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#E5D5C0] bg-white">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#FBF7F0] border-b border-[#E5D5C0] text-xs font-bold text-[#6B4423]">
                        <th className="py-2.5 px-3 whitespace-nowrap">
                          {activeGameId === 'game3'
                            ? 'Vòng đua'
                            : activeGameId === 'game2'
                            ? 'Nhịp cầu'
                            : 'Đơn hàng'}
                        </th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Mức độ</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Đúng lần đầu</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Số lần thử sai</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Số sao</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1E6D6]">
                      {orderRows.map((row) => (
                        <tr key={row.orderId} className="hover:bg-[#FFFBF2]">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-[#3B2314]">
                              {gameMeta.unitCapitalized} {row.orderId}
                            </div>
                            <div className="text-xs text-[#7C4D27]">{row.orderTitle}</div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md border text-xs font-bold ${getTierTextClass(
                                row.levelTier
                              )}`}
                            >
                              {row.levelTierLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {row.completed ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                Hoàn thành
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                Chưa hoàn thành
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {!row.completed ? (
                              <span className="text-xs text-slate-400">—</span>
                            ) : row.firstTryCorrect ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Có
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                                <XCircle className="w-3.5 h-3.5" />
                                Không
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs font-bold tabular-nums text-[#5C3A21]">
                            {row.wrongAttempts}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs font-bold tabular-nums text-amber-700">
                            <span className="inline-flex items-center justify-end gap-1">
                              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                              {row.starsEarned}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 2: Per-Student Game Unlock Override */}
              <div className="pt-4 border-t border-[#E5D5C0]">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <h3 className="font-display font-extrabold text-base text-[#3B2314]">
                      Quyền mở khóa trò chơi riêng của học sinh
                    </h3>
                    <p className="text-xs font-semibold text-[#7C4D27] mt-0.5">
                      {hasCustomOverride
                        ? 'Đang áp dụng thiết lập riêng (ưu tiên cao hơn cấu hình của lớp).'
                        : 'Đang dùng mặc định theo lớp. Bấm vào bất kỳ trò chơi nào bên dưới để tùy chỉnh riêng.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!hasCustomOverride || isResettingOverride}
                    onClick={async () => {
                      setOverrideNotice(null);
                      const ok = await onResetOverrideToClassDefault(student);
                      if (ok) {
                        setOverrideNotice('Đã đặt lại quyền trò chơi về mặc định theo lớp.');
                      }
                    }}
                    data-testid="reset-student-override-btn"
                    className="h-9 px-3 rounded-xl border border-[#D6B28D] bg-white hover:bg-amber-50 disabled:opacity-50 disabled:cursor-not-allowed text-[#5C3A21] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    {isResettingOverride ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                    <span>Dùng mặc định theo lớp</span>
                  </button>
                </div>

                {overrideNotice && (
                  <div
                    role="status"
                    data-testid="student-override-notice"
                    className="mb-3 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5 w-full"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{overrideNotice}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {ISLAND_GAMES.map((game) => {
                    const effectiveOpen = resolveGameUnlocked(
                      game.id,
                      classRecord.unlocked_games,
                      student.unlocked_games_override
                    );
                    const busy = savingOverrideKey === `${student.id}-${game.id}`;

                    return (
                      <button
                        key={game.id}
                        type="button"
                        disabled={busy || isResettingOverride}
                        onClick={async () => {
                          setOverrideNotice(null);
                          const ok = await onToggleStudentGame(student, game.id);
                          if (ok) {
                            setOverrideNotice(
                              `Đã lưu: ${effectiveOpen ? 'Khóa' : 'Mở khóa'} Trò ${game.orderIndex} cho ${student.full_name}.`
                            );
                          }
                        }}
                        data-testid={`student-override-toggle-${game.id}`}
                        aria-pressed={effectiveOpen}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-60 flex flex-col justify-between gap-2 ${
                          effectiveOpen
                            ? 'bg-emerald-50/90 border-emerald-400 hover:bg-emerald-100/80'
                            : 'bg-slate-50 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-extrabold text-sm text-[#3B2314]">
                            Trò {game.orderIndex}
                          </span>
                          {busy ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#7C4D27]" />
                          ) : effectiveOpen ? (
                            <Unlock className="w-4 h-4 text-emerald-700" />
                          ) : (
                            <Lock className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#5C3A21] truncate">
                            {game.title}
                          </div>
                          <div
                            className={`text-[11px] font-extrabold mt-0.5 ${
                              effectiveOpen ? 'text-emerald-700' : 'text-slate-600'
                            }`}
                          >
                            {effectiveOpen ? 'Đang mở khóa' : 'Đang khóa'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : activeTab === 'chat' ? (
            /* TAB 2: AI CHAT LOGS */
            <div className="space-y-4">
              {/* 5 Quick Filter Buttons */}
              <div
                role="group"
                aria-label="Lọc nhật ký chat theo nhãn AI"
                className="flex flex-wrap items-center gap-1.5"
              >
                {filterButtons.map((btn) => {
                  const active = chatFilter === btn.key;
                  return (
                    <button
                      key={btn.key}
                      type="button"
                      onClick={() => setChatFilter(btn.key)}
                      data-testid={`chat-filter-${btn.key}`}
                      className={`h-8 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                        active
                          ? btn.isAlert
                            ? 'bg-rose-700 border-rose-700 text-white'
                            : 'bg-[#3B2314] border-[#3B2314] text-amber-50'
                          : btn.isAlert && btn.count > 0
                          ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                          : 'bg-white border-[#DFCCB4] text-[#5C3A21] hover:bg-amber-50'
                      }`}
                    >
                      {btn.label} ({btn.count})
                    </button>
                  );
                })}
              </div>

              {/* Conversation Timeline */}
              {analytics.chatLogs.length === 0 ? (
                <div className="py-12 text-center rounded-xl border border-dashed border-[#DFCCB4] bg-[#FBF7F0]/60">
                  <MessageSquare className="w-7 h-7 mx-auto text-[#B08A64] mb-2" />
                  <p className="text-sm font-bold text-[#6B4423]">
                    Học sinh này chưa có lượt trò chuyện nào với Rô-bốt AI.
                  </p>
                </div>
              ) : filteredChats.length === 0 ? (
                <div className="py-10 text-center rounded-xl border border-dashed border-[#DFCCB4] bg-[#FBF7F0]/60">
                  <p className="text-sm font-bold text-[#6B4423]">
                    Không có tin nhắn nào thuộc nhóm lọc này.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5" data-testid="student-chat-log-list">
                  {filteredChats.map((item) => {
                    const isRobot = item.sender === 'robot';
                    const catStyle = isRobot ? getCategoryStyle(item.category) : null;
                    const alertFlag = isRobot && isAlertCategory(item.category);
                    const formattedTime = formatLogTimestamp(item.createdAt);

                    return (
                      <div
                        key={item.id}
                        data-testid={`chat-log-item-${item.sender}-${item.category ?? 'NONE'}`}
                        className={`rounded-xl border p-3.5 ${
                          isRobot
                            ? catStyle?.container ?? 'bg-[#FFFDF7] border-[#E5D5C0]'
                            : 'bg-white border-[#E5D5C0]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                          <div className="flex items-center gap-2 font-bold">
                            {isRobot ? (
                              <span className="inline-flex items-center gap-1 text-[#3B2314]">
                                <Bot className="w-3.5 h-3.5 text-amber-700" />
                                Rô-bốt AI
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#5C3A21]">
                                <User className="w-3.5 h-3.5 text-[#8B5A2B]" />
                                {student.full_name}
                              </span>
                            )}
                            <span className="text-[#A07A55]" aria-hidden="true">·</span>
                            <span className="font-mono font-bold text-[#6B4423]">
                              {gameMeta.unitCapitalized} {item.orderId}
                            </span>
                            {isRobot && item.category && (
                              <>
                                <span className="text-[#A07A55]" aria-hidden="true">·</span>
                                <span
                                  className={`inline-flex items-center gap-1 ${
                                    catStyle?.labelClass ?? 'text-[#5C3A21]'
                                  }`}
                                >
                                  {alertFlag && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                                  {AI_CATEGORY_LABELS[item.category]} ({item.category})
                                </span>
                              </>
                            )}
                          </div>

                          {formattedTime && (
                            <span className="font-mono text-[11px] font-semibold text-[#8B5A2B] tabular-nums">
                              {formattedTime}
                            </span>
                          )}
                        </div>

                        <p className="text-sm leading-relaxed text-[#2C1A0E] whitespace-pre-wrap">
                          {item.message}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* TAB 3: ENTRY DIAGNOSTIC REPORT (TIER 1 & TIER 2) */
            <div className="space-y-5" data-testid="student-diagnostic-report">
              {!diagnosticRecord ? (
                <div className="py-12 text-center rounded-xl border border-dashed border-[#DFCCB4] bg-[#FBF7F0]/60">
                  <Compass className="w-8 h-8 mx-auto text-[#B08A64] mb-2" />
                  <p className="text-sm font-bold text-[#6B4423]">
                    Học sinh này chưa hoàn thành bài kiểm tra chẩn đoán đầu vào.
                  </p>
                </div>
              ) : (
                <>
                  {/* Tier 2 Competency Summary */}
                  <div className="rounded-2xl border border-[#E5D5C0] bg-[#FFF8EB] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 font-display font-extrabold text-base text-[#3B2314]">
                        <Award className="w-5 h-5 text-amber-600 shrink-0" />
                        <span>
                          Mức {diagnosticRecord.ai_diagnosis.competency_level} ·{' '}
                          {diagnosticRecord.ai_diagnosis.explorer_title}
                        </span>
                      </div>
                      {diagnosticRecord.created_at && (
                        <span className="font-mono text-[11px] font-semibold text-[#8B5A2B] tabular-nums">
                          {formatLogTimestamp(diagnosticRecord.created_at)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#4A2C1A] leading-relaxed">
                      {diagnosticRecord.ai_diagnosis.teacher_diagnosis}
                    </p>
                    {diagnosticRecord.ai_diagnosis.knowledge_gaps.length > 0 && (
                      <div className="text-xs font-bold text-rose-800 pt-1">
                        Kiến thức cần củng cố:{' '}
                        <span className="font-semibold text-[#5C3A21]">
                          {diagnosticRecord.ai_diagnosis.knowledge_gaps.join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 5 Status Counts */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {TELEMETRY_STATUS_ORDER.map((st) => {
                      const meta = TELEMETRY_STATUS_META[st];
                      const val = diagnosticRecord.status_summary[st] ?? 0;
                      return (
                        <div
                          key={st}
                          className={`rounded-xl border p-2.5 text-center ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                        >
                          <div className="font-display font-extrabold text-xl tabular-nums">
                            {val}
                          </div>
                          <div className="text-[11px] font-bold leading-tight mt-0.5">
                            {meta.label}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Per-Question Telemetry Table */}
                  <div className="overflow-x-auto rounded-xl border border-[#E5D5C0] bg-white">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FBF7F0] border-b border-[#E5D5C0] font-bold text-[#6B4423]">
                          <th className="py-2 px-3 whitespace-nowrap">Câu</th>
                          <th className="py-2 px-3">Mạch kiến thức</th>
                          <th className="py-2 px-2 text-center whitespace-nowrap">Bậc</th>
                          <th className="py-2 px-2 text-right whitespace-nowrap">Thời gian</th>
                          <th className="py-2 px-3 whitespace-nowrap">Trạng thái cuối</th>
                          <th className="py-2 px-3">Ghi chú lỗi sai</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1E6D6]">
                        {diagnosticRecord.telemetry_labeled.map((item) => {
                          const meta = TELEMETRY_STATUS_META[item.final_status];
                          return (
                            <tr key={item.question_id} className="hover:bg-[#FFFBF2]">
                              <td className="py-2 px-3 font-mono font-bold text-[#3B2314] whitespace-nowrap">
                                {item.question_id}
                                {item.verified_by_id ? ` (${item.verified_by_id})` : ''}
                              </td>
                              <td className="py-2 px-3 font-semibold text-[#5C3A21]">
                                {item.knowledge_unit}
                              </td>
                              <td className="py-2 px-2 text-center font-mono font-bold tabular-nums">
                                M{item.cognitive_level}
                              </td>
                              <td className="py-2 px-2 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                                {item.student_time_sec}s
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                                >
                                  {meta.label}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-[#6B4423]">
                                {item.detected_error ?? '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
