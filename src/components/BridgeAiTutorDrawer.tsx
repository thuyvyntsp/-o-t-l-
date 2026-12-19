import { useEffect, useRef, useState } from 'react';
import { Send, Square, Volume2, X } from 'lucide-react';
import type { BridgeLevelConfig } from '../game/bridgeLevels';
import type { AiChatLogEntry } from '../game/aiTutor';
import { BRIDGE_QUICK_ASK_PROMPTS, formatBridgeLevelTarget } from '../game/bridgeAiTutor';

export interface BridgeAiTutorDrawerProps {
  open: boolean;
  level: BridgeLevelConfig;
  messages: AiChatLogEntry[];
  isTyping: boolean;
  onClose: () => void;
  onSendToAI: (text: string) => void;
}

export function BridgeAiTutorDrawer({
  open,
  level,
  messages,
  isTyping,
  onClose,
  onSendToAI,
}: BridgeAiTutorDrawerProps) {
  const [draft, setDraft] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const visibleMessages = messages.filter((m) => m.orderId === level.id);

  // Stop Web Speech API when drawer closes or unmounts
  useEffect(() => {
    if (!open && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cancel error
      }
      setSpeakingMsgId(null);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore browser speech cancel error
        }
      }
    };
  }, []);

  // Auto-scroll to newest message
  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, visibleMessages.length, isTyping]);

  const handleSpeak = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    if (speakingMsgId === msgId) {
      synth.cancel();
      setSpeakingMsgId(null);
      return;
    }

    try {
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'vi-VN';
      utterance.rate = 0.98;

      const voices = synth.getVoices();
      const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi'));
      if (viVoice) {
        utterance.voice = viVoice;
      }

      utterance.onend = () => {
        setSpeakingMsgId((curr) => (curr === msgId ? null : curr));
      };
      utterance.onerror = () => {
        setSpeakingMsgId((curr) => (curr === msgId ? null : curr));
      };

      setSpeakingMsgId(msgId);
      synth.speak(utterance);
    } catch {
      setSpeakingMsgId(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isTyping) return;
    setDraft('');
    onSendToAI(trimmed);
  };

  const handleQuickAsk = (promptText: string) => {
    if (isTyping) return;
    onSendToAI(promptText);
  };

  if (!open) return null;

  const welcomeText = `Chào bạn! Mình là Rô-bốt Kỹ sư Cầu. Bạn đang xây Nhịp ${level.id}/9 (${formatBridgeLevelTarget(level)}). Cần mình gợi ý bước tiếp theo hay giải thích phân số thì bấm nút bên dưới hoặc nhắn cho mình nhé!`;

  return (
    <aside
      role="dialog"
      aria-label="Khung trò chuyện Rô-bốt Kỹ sư Cầu AI"
      data-testid="bridge-ai-tutor-drawer"
      className="fixed top-0 right-0 z-50 h-[100dvh] w-[min(92vw,340px)] bg-[#F7FBFA] border-l-[4px] border-[#1E3A5F] shadow-[-10px_0_28px_rgba(15,23,42,0.3)] flex flex-col overflow-hidden select-text"
    >
      {/* Canyon Engineer Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 bg-gradient-to-r from-[#0F2942] via-[#1B4965] to-[#0F2942] border-b-[3px] border-[#38BDF8]/70 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-sky-100 border-2 border-amber-400 flex items-center justify-center shrink-0 shadow-sm">
            <svg viewBox="0 0 60 54" className="w-8 h-7" aria-hidden="true">
              {/* Engineer Hard Hat */}
              <path d="M 14 17 C 14 7 46 7 46 17 Z" fill="#FBBF24" stroke="#78350F" strokeWidth="2.4" />
              <rect x="10" y="15" width="40" height="4.5" rx="2.2" fill="#F59E0B" stroke="#78350F" strokeWidth="1.8" />
              {/* Robot Head */}
              <rect x="12" y="19" width="36" height="27" rx="9" fill="#38BDF8" stroke="#0F172A" strokeWidth="2.5" />
              <rect x="17" y="24" width="26" height="15" rx="4.5" fill="#0F172A" />
              <circle cx="25" cy="31.5" r="3" fill="#34D399" />
              <circle cx="35" cy="31.5" r="3" fill="#34D399" />
            </svg>
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-extrabold text-base text-white leading-tight truncate">
              Rô-bốt Kỹ sư Cầu
            </h2>
            <p className="text-[11px] font-bold text-sky-200 truncate">
              Nhịp {level.id}/9 · {level.stageName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng khung trò chuyện Rô-bốt Kỹ sư Cầu"
          data-testid="bridge-close-tutor-btn"
          className="tactile-btn min-w-[44px] min-h-[44px] rounded-2xl bg-white/95 hover:bg-rose-50 text-[#0F2942] hover:text-rose-700 border-2 border-sky-300 flex items-center justify-center cursor-pointer shadow-sm shrink-0"
        >
          <X className="w-5 h-5 stroke-[3]" />
        </button>
      </div>

      {/* Chat Messages Scroll Area */}
      <div
        className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-3 bg-gradient-to-b from-[#EFF8F7] to-[#F8F6F0]"
        data-testid="bridge-ai-messages"
      >
        {/* Welcome Greeting for Active Span */}
        <div className="flex items-start gap-2">
          <div className="bg-white border-2 border-[#94C5CC] rounded-2xl rounded-tl-md px-3 py-2 shadow-sm max-w-[86%]">
            <p className="text-xs sm:text-[13px] font-bold text-[#1E293B] leading-relaxed">
              {welcomeText}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSpeak(`bridge-welcome-${level.id}`, welcomeText)}
            aria-label={
              speakingMsgId === `bridge-welcome-${level.id}`
                ? 'Dừng đọc lời chào của Rô-bốt'
                : 'Đọc to lời chào của Rô-bốt'
            }
            data-testid="bridge-tutor-speak-welcome"
            className={`mt-0.5 w-8 h-8 rounded-xl border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              speakingMsgId === `bridge-welcome-${level.id}`
                ? 'bg-emerald-500 border-emerald-800 text-white'
                : 'bg-white border-[#94C5CC] text-[#1B4965] hover:bg-sky-50'
            }`}
          >
            {speakingMsgId === `bridge-welcome-${level.id}` ? (
              <Square className="w-3 h-3 fill-current" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Conversation Messages */}
        {visibleMessages.map((msg) => {
          const isStudent = msg.sender === 'student';
          const isSpeaking = speakingMsgId === msg.id;

          if (isStudent) {
            return (
              <div
                key={msg.id}
                className="flex justify-end"
                data-testid="bridge-tutor-msg-student"
              >
                <div className="bg-amber-400 border-2 border-[#8D5524] rounded-2xl rounded-tr-md px-3 py-2 shadow-sm max-w-[85%]">
                  <p className="text-xs sm:text-[13px] font-extrabold text-[#3B2314] leading-snug break-words">
                    {msg.text}
                  </p>
                </div>
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              className="flex items-start gap-2"
              data-testid="bridge-tutor-msg-robot"
              data-category={msg.category ?? 'GOI_Y'}
            >
              <div className="bg-white border-2 border-sky-400/80 rounded-2xl rounded-tl-md px-3 py-2 shadow-sm max-w-[86%]">
                <p className="text-xs sm:text-[13px] font-bold text-[#0F172A] leading-relaxed break-words">
                  {msg.text}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSpeak(msg.id, msg.text)}
                aria-label={isSpeaking ? 'Dừng đọc giọng nói' : 'Đọc to câu trả lời của Rô-bốt'}
                data-testid="bridge-tutor-speak-btn"
                className={`mt-0.5 w-8 h-8 rounded-xl border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isSpeaking
                    ? 'bg-emerald-500 border-emerald-800 text-white'
                    : 'bg-white border-sky-300 text-[#1B4965] hover:bg-sky-50'
                }`}
              >
                {isSpeaking ? (
                  <Square className="w-3 h-3 fill-current" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          );
        })}

        {/* Typing Indicator */}
        {isTyping && (
          <div
            className="flex items-center gap-2"
            data-testid="bridge-tutor-typing"
            role="status"
            aria-label="Rô-bốt Kỹ sư đang suy nghĩ"
          >
            <div className="bg-white border-2 border-sky-300 rounded-2xl rounded-tl-md px-3.5 py-2.5 shadow-sm inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce [animation-delay:-0.24s]" />
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce [animation-delay:-0.12s]" />
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce" />
            </div>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* 4 Quick-Ask Prompt Buttons (Directly above text input) */}
      <div className="shrink-0 px-3 pt-2 pb-1.5 bg-[#EDF6F5] border-t-2 border-[#B8D8DA]">
        <div
          className="grid grid-cols-1 gap-1.5"
          data-testid="bridge-tutor-quick-prompts"
        >
          {BRIDGE_QUICK_ASK_PROMPTS.map((promptText, idx) => (
            <button
              key={promptText}
              type="button"
              disabled={isTyping}
              onClick={() => handleQuickAsk(promptText)}
              data-testid={`bridge-quick-btn-${idx}`}
              className="min-h-[36px] text-left px-2.5 py-1.5 rounded-xl bg-white hover:bg-sky-50 active:bg-sky-100 disabled:opacity-50 border-2 border-[#8EC3C8] font-display font-bold text-xs text-[#0F2942] cursor-pointer transition-colors leading-snug"
            >
              {promptText}
            </button>
          ))}
        </div>
      </div>

      {/* Free-Text Input + Send Button */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 p-2.5 bg-[#DFEFEF] border-t-2 border-[#9DC8CC] flex items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isTyping}
          maxLength={400}
          placeholder="Nhập câu hỏi cho Rô-bốt Kỹ sư..."
          aria-label="Nhập câu hỏi cho Rô-bốt Kỹ sư Cầu"
          data-testid="bridge-tutor-input"
          className="flex-1 min-w-0 h-11 px-3 rounded-xl bg-white border-2 border-[#1B4965] font-sans font-bold text-xs sm:text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isTyping || draft.trim().length === 0}
          aria-label="Gửi tin nhắn cho Rô-bốt Kỹ sư Cầu"
          data-testid="bridge-tutor-send-btn"
          className="tactile-btn min-h-[44px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-45 text-white border-2 border-emerald-800 font-display font-extrabold text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer shadow-[0_2px_0_#064E3B] shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Gửi</span>
        </button>
      </form>
    </aside>
  );
}
