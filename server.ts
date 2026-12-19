import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import {
  BATTERY_FALLBACK_MESSAGE,
  parseTutorResponse,
  TUTOR_SYSTEM_INSTRUCTION,
  type TutorHistoryMessage,
} from './src/game/aiTutor';
import {
  BRIDGE_BATTERY_FALLBACK_MESSAGE,
  BRIDGE_TUTOR_SYSTEM_INSTRUCTION,
} from './src/game/bridgeAiTutor';
import {
  RACE_BATTERY_FALLBACK_MESSAGE,
  RACE_TUTOR_SYSTEM_INSTRUCTION,
} from './src/game/raceAiTutor';
import {
  buildRuleBasedTier2Fallback,
  computeCognitiveLevelStats,
  DIAGNOSTIC_TIER2_JSON_SCHEMA,
  DIAGNOSTIC_TIER2_SYSTEM_INSTRUCTION,
  parseAndValidateTier2Json,
} from './src/lib/diagnosticTier2Logic';
import type {
  StatusSummary,
  TelemetryLabeledItem,
  VerificationResultItem,
} from './src/lib/diagnosticLogic';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;
const GAME2_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;
const GAME3_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;
const DIAGNOSTIC_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;
const unavailableModels = new Set<string>();

function resolveGeminiApiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return raw;
}

function sanitizeHistory(raw: unknown): TutorHistoryMessage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: TutorHistoryMessage[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const role = rec.role === 'user' || rec.role === 'assistant' ? rec.role : null;
    const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 800) : '';
    if (role && text) {
      cleaned.push({ role, text });
    }
  }
  return cleaned;
}

function isRetryableStatus(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = (err as { status?: number }).status;
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function isNotFoundStatus(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  return (err as { status?: number }).status === 404;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateTutorText(
  ai: GoogleGenAI,
  promptText: string,
  models: readonly string[] = GEMINI_MODELS,
  systemInstruction: string = TUTOR_SYSTEM_INSTRUCTION
): Promise<string | null> {
  let lastError: unknown = null;

  for (const model of models) {
    if (unavailableModels.has(model)) continue;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: promptText,
          system_instruction: systemInstruction,
          store: false,
        });
        const text = interaction.output_text?.trim();
        if (text) return text;
        return null;
      } catch (err) {
        lastError = err;
        if (isNotFoundStatus(err)) {
          unavailableModels.add(model);
          break;
        }
        if (attempt === 0 && isRetryableStatus(err)) {
          await sleep(400);
          continue;
        }
        break;
      }
    }
  }

  if (lastError) {
    throw lastError;
  }
  return null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // =========================================================================
  // GEMINI AI TUTOR ROUTE — GAME 1 (QUÁN ĂN SIÊU TỐC)
  // =========================================================================

  app.post('/api/tutor', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const message =
        typeof body.message === 'string' ? body.message.trim().slice(0, 600) : '';
      const contextSummary =
        typeof body.contextSummary === 'string'
          ? body.contextSummary.trim().slice(0, 2000)
          : '';
      const history = sanitizeHistory(body.history);

      if (!message) {
        res.status(400).json({ error: 'Tin nhắn không được để trống.' });
        return;
      }

      const apiKey = resolveGeminiApiKey();
      if (!apiKey) {
        res.status(503).json({
          error: 'missing_api_key',
          reply: BATTERY_FALLBACK_MESSAGE,
          category: 'GOI_Y',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const historyBlock =
        history.length > 0
          ? history
              .map((h) => `${h.role === 'user' ? 'Học sinh' : 'Rô-bốt Phụ Bếp'}: ${h.text}`)
              .join('\n')
          : '(Chưa có hội thoại trước đó)';

      const promptText = [
        '=== NGỮ CẢNH BÀN BẾP HIỆN TẠI (CHỈ ĐỂ RÔ-BỐT QUAN SÁT, CẤM LỘ ĐÁP ÁN) ===',
        contextSummary || 'Đang ở gian bếp Quán Ăn Siêu Tốc.',
        '',
        '=== LỊCH SỬ TRÒ CHUYỆN GẦN NHẤT ===',
        historyBlock,
        '',
        '=== CÂU HỎI MỚI NHẤT CỦA HỌC SINH ===',
        message,
      ].join('\n');

      const rawOutput = await generateTutorText(ai, promptText);
      if (!rawOutput) {
        res.status(502).json({
          error: 'empty_response',
          reply: BATTERY_FALLBACK_MESSAGE,
          category: 'GOI_Y',
        });
        return;
      }

      const parsed = parseTutorResponse(rawOutput);
      res.json({
        reply: parsed.text,
        category: parsed.category,
      });
    } catch (err) {
      console.error('Gemini tutor error:', err instanceof Error ? err.message : err);
      res.status(502).json({
        error: 'upstream_error',
        reply: BATTERY_FALLBACK_MESSAGE,
        category: 'GOI_Y',
      });
    }
  });

  // =========================================================================
  // GEMINI AI TUTOR ROUTE — GAME 2 (PHIÊU LƯU XÂY CẦU · gemini-2.5-flash)
  // =========================================================================

  app.post('/api/tutor/game2', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const message =
        typeof body.message === 'string' ? body.message.trim().slice(0, 600) : '';
      const contextSummary =
        typeof body.contextSummary === 'string'
          ? body.contextSummary.trim().slice(0, 2200)
          : '';
      const history = sanitizeHistory(body.history);

      if (!message) {
        res.status(400).json({ error: 'Tin nhắn không được để trống.' });
        return;
      }

      const apiKey = resolveGeminiApiKey();
      if (!apiKey) {
        res.status(503).json({
          error: 'missing_api_key',
          reply: BRIDGE_BATTERY_FALLBACK_MESSAGE,
          category: 'GOI_Y',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const historyBlock =
        history.length > 0
          ? history
              .map((h) => `${h.role === 'user' ? 'Học sinh' : 'Rô-bốt Kỹ sư Cầu'}: ${h.text}`)
              .join('\n')
          : '(Chưa có hội thoại trước đó)';

      const promptText = [
        '=== NGỮ CẢNH CÔNG TRƯỜNG CẦU HIỆN TẠI (CHỈ ĐỂ RÔ-BỐT QUAN SÁT, CẤM LỘ ĐÁP ÁN) ===',
        contextSummary || 'Đang ở công trường xây cầu Hẻm Núi Thác Nước.',
        '',
        '=== LỊCH SỬ TRÒ CHUYỆN GẦN NHẤT (TỐI ĐA 6 TIN) ===',
        historyBlock,
        '',
        '=== CÂU HỎI MỚI NHẤT CỦA HỌC SINH ===',
        message,
      ].join('\n');

      const rawOutput = await generateTutorText(
        ai,
        promptText,
        GAME2_GEMINI_MODELS,
        BRIDGE_TUTOR_SYSTEM_INSTRUCTION
      );
      if (!rawOutput) {
        res.status(502).json({
          error: 'empty_response',
          reply: BRIDGE_BATTERY_FALLBACK_MESSAGE,
          category: 'GOI_Y',
        });
        return;
      }

      const parsed = parseTutorResponse(rawOutput);
      const cleanReply = parsed.text.replace(/\$([0-9]+\s*\/\s*[0-9]+)\$/g, '$1');
      res.json({
        reply: cleanReply,
        category: parsed.category,
      });
    } catch (err) {
      console.error('Gemini Game 2 tutor error:', err instanceof Error ? err.message : err);
      res.status(502).json({
        error: 'upstream_error',
        reply: BRIDGE_BATTERY_FALLBACK_MESSAGE,
        category: 'GOI_Y',
      });
    }
  });

  // =========================================================================
  // GEMINI AI TUTOR ROUTE — GAME 3 (ĐƯỜNG ĐUA TỈ LỆ · gemini-2.5-flash)
  // =========================================================================

  app.post('/api/tutor/game3', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const message =
        typeof body.message === 'string' ? body.message.trim().slice(0, 600) : '';
      const contextSummary =
        typeof body.contextSummary === 'string'
          ? body.contextSummary.trim().slice(0, 2200)
          : '';
      const history = sanitizeHistory(body.history);

      if (!message) {
        res.status(400).json({ error: 'Tin nhắn không được để trống.' });
        return;
      }

      const apiKey = resolveGeminiApiKey();
      if (!apiKey) {
        res.status(503).json({
          error: 'missing_api_key',
          reply: RACE_BATTERY_FALLBACK_MESSAGE,
          category: 'GOI_Y',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const historyBlock =
        history.length > 0
          ? history
              .map(
                (h) =>
                  `${h.role === 'user' ? 'Học sinh' : 'Rô-bốt Kỹ thuật viên Đường đua'}: ${h.text}`
              )
              .join('\n')
          : '(Chưa có hội thoại trước đó)';

      const promptText = [
        '=== NGỮ CẢNH ĐƯỜNG ĐUA HIỆN TẠI (CHỈ ĐỂ RÔ-BỐT QUAN SÁT, CẤM LỘ ĐÁP ÁN) ===',
        contextSummary || 'Đang ở Trường Đua Tỉ Lệ Vịnh Biển Nắng Vàng.',
        '',
        '=== LỊCH SỬ TRÒ CHUYỆN GẦN NHẤT (TỐI ĐA 6 TIN) ===',
        historyBlock,
        '',
        '=== CÂU HỎI MỚI NHẤT CỦA HỌC SINH ===',
        message,
      ].join('\n');

      const rawOutput = await generateTutorText(
        ai,
        promptText,
        GAME3_GEMINI_MODELS,
        RACE_TUTOR_SYSTEM_INSTRUCTION
      );
      if (!rawOutput) {
        res.status(502).json({
          error: 'empty_response',
          reply: RACE_BATTERY_FALLBACK_MESSAGE,
          category: 'GOI_Y',
        });
        return;
      }

      const parsed = parseTutorResponse(rawOutput);
      const cleanReply = parsed.text.replace(/\$([0-9]+\s*\/\s*[0-9]+)\$/g, '$1');
      res.json({
        reply: cleanReply,
        category: parsed.category,
      });
    } catch (err) {
      console.error('Gemini Game 3 tutor error:', err instanceof Error ? err.message : err);
      res.status(502).json({
        error: 'upstream_error',
        reply: RACE_BATTERY_FALLBACK_MESSAGE,
        category: 'GOI_Y',
      });
    }
  });

  // =========================================================================
  // GEMINI DIAGNOSTIC AGENT ROUTE — TẦNG 2 (gemini-2.5-flash · JSON Schema)
  // =========================================================================

  app.post('/api/diagnostic/analyze', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawLabeled = Array.isArray(body.telemetry_labeled) ? body.telemetry_labeled : [];
    const rawVerification = Array.isArray(body.verification_results)
      ? body.verification_results
      : [];
    const rawSummary =
      body.status_summary && typeof body.status_summary === 'object'
        ? (body.status_summary as Partial<StatusSummary>)
        : {};
    const studentName =
      typeof body.student_name === 'string' ? body.student_name.trim().slice(0, 80) : 'bạn';

    if (rawLabeled.length === 0) {
      res.status(400).json({ error: 'Thiếu dữ liệu telemetry_labeled để phân tích.' });
      return;
    }

    const telemetryLabeled = rawLabeled.slice(0, 20) as TelemetryLabeledItem[];
    const verificationResults = rawVerification.slice(0, 10) as VerificationResultItem[];
    const statusSummary: StatusSummary = {
      MASTERED: Number(rawSummary.MASTERED ?? 0) || 0,
      SLOW_MASTERY: Number(rawSummary.SLOW_MASTERY ?? 0) || 0,
      SUSPECTED_GUESS: Number(rawSummary.SUSPECTED_GUESS ?? 0) || 0,
      CARELESS_RUSH: Number(rawSummary.CARELESS_RUSH ?? 0) || 0,
      COGNITIVE_STRUGGLE: Number(rawSummary.COGNITIVE_STRUGGLE ?? 0) || 0,
    };

    const fallback = buildRuleBasedTier2Fallback(
      telemetryLabeled,
      statusSummary,
      verificationResults
    );
    const cognitiveStats = computeCognitiveLevelStats(telemetryLabeled, statusSummary);

    const apiKey = resolveGeminiApiKey();
    if (!apiKey) {
      res.json({
        diagnosis: fallback,
        source: 'fallback',
        cognitive_stats: cognitiveStats,
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const promptInput = JSON.stringify(
        {
          student_name: studentName,
          cognitive_stats: cognitiveStats,
          status_summary: statusSummary,
          telemetry_labeled: telemetryLabeled,
          verification_results: verificationResults,
        },
        null,
        2
      );

      let rawJsonText: string | null = null;
      let lastError: unknown = null;

      for (const model of DIAGNOSTIC_GEMINI_MODELS) {
        if (unavailableModels.has(model)) continue;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const interaction = await ai.interactions.create({
              model,
              input: `Phân tích kết quả chẩn đoán đầu vào Toán lớp 4 (phân số) dưới đây và trả về JSON đúng schema:\n${promptInput}`,
              system_instruction: DIAGNOSTIC_TIER2_SYSTEM_INSTRUCTION,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: DIAGNOSTIC_TIER2_JSON_SCHEMA,
              },
              store: false,
            });
            const text = interaction.output_text?.trim();
            if (text) {
              rawJsonText = text;
              break;
            }
            break;
          } catch (err) {
            lastError = err;
            if (isNotFoundStatus(err)) {
              unavailableModels.add(model);
              break;
            }
            if (attempt === 0 && isRetryableStatus(err)) {
              await sleep(450);
              continue;
            }
            break;
          }
        }
        if (rawJsonText) break;
      }

      if (!rawJsonText) {
        if (lastError) {
          console.error(
            'Gemini diagnostic error:',
            lastError instanceof Error ? lastError.message : lastError
          );
        }
        res.json({
          diagnosis: fallback,
          source: 'fallback',
          cognitive_stats: cognitiveStats,
        });
        return;
      }

      const diagnosis = parseAndValidateTier2Json(rawJsonText, fallback);
      res.json({
        diagnosis,
        source: 'gemini',
        cognitive_stats: cognitiveStats,
      });
    } catch (err) {
      console.error('Gemini diagnostic exception:', err instanceof Error ? err.message : err);
      res.json({
        diagnosis: fallback,
        source: 'fallback',
        cognitive_stats: cognitiveStats,
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Chưa build ứng dụng.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Quán Ăn Siêu Tốc server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
