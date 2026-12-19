import { supabase } from './supabase';
import type {
  DiagnosticTestInsertPayload,
  RawResponseItem,
  StatusSummary,
  TelemetryLabeledItem,
  VerificationResultItem,
} from './diagnosticLogic';
import {
  buildRuleBasedTier2Fallback,
  parseAndValidateTier2Json,
  type Tier2DiagnosisResult,
} from './diagnosticTier2Logic';

export interface StoredDiagnosticRecord {
  id: string;
  student_id: string;
  topic: string;
  raw_responses: RawResponseItem[];
  telemetry_labeled: TelemetryLabeledItem[];
  verification_results: VerificationResultItem[];
  status_summary: StatusSummary;
  ai_diagnosis: Tier2DiagnosisResult;
  created_at?: string;
}

/**
 * Checks whether the student already has a completed, active diagnostic test record.
 * Returns { completed: boolean, error: string | null }.
 */
export async function hasCompletedDiagnosticTest(
  studentId: string
): Promise<{ completed: boolean; error: string | null }> {
  if (!studentId) {
    return { completed: false, error: null };
  }

  try {
    const { data, error } = await supabase
      .from('diagnostic_tests')
      .select('id')
      .eq('student_id', studentId)
      .eq('is_active', true)
      .eq('completed', true)
      .limit(1);

    if (error) {
      console.error('hasCompletedDiagnosticTest error:', error.message);
      return { completed: false, error: error.message };
    }

    return { completed: Boolean(data && data.length > 0), error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error';
    console.error('hasCompletedDiagnosticTest exception:', message);
    return { completed: false, error: message };
  }
}

/**
 * Calls server-side Gemini Tier 2 endpoint (`/api/diagnostic/analyze`) with
 * guaranteed safe rule-based fallback so the student flow never blocks.
 */
export async function requestTier2Diagnosis(params: {
  studentName: string;
  telemetryLabeled: TelemetryLabeledItem[];
  verificationResults: VerificationResultItem[];
  statusSummary: StatusSummary;
}): Promise<{ diagnosis: Tier2DiagnosisResult; source: 'gemini' | 'fallback' }> {
  const fallback = buildRuleBasedTier2Fallback(
    params.telemetryLabeled,
    params.statusSummary,
    params.verificationResults
  );

  try {
    const response = await fetch('/api/diagnostic/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_name: params.studentName,
        telemetry_labeled: params.telemetryLabeled,
        verification_results: params.verificationResults,
        status_summary: params.statusSummary,
      }),
    });

    if (!response.ok) {
      return { diagnosis: fallback, source: 'fallback' };
    }

    const data = (await response.json()) as {
      diagnosis?: unknown;
      source?: 'gemini' | 'fallback';
    };

    if (!data?.diagnosis) {
      return { diagnosis: fallback, source: 'fallback' };
    }

    const validated = parseAndValidateTier2Json(
      JSON.stringify(data.diagnosis),
      fallback
    );
    return {
      diagnosis: validated,
      source: data.source === 'gemini' ? 'gemini' : 'fallback',
    };
  } catch {
    return { diagnosis: fallback, source: 'fallback' };
  }
}

/**
 * Persists Tier 1 telemetry payload to `diagnostic_tests` using exact column names.
 */
export async function insertDiagnosticTestResult(
  payload: DiagnosticTestInsertPayload
): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!payload.student_id) {
    return { ok: false, error: 'Thiếu mã học sinh để lưu kết quả chẩn đoán.' };
  }

  try {
    const { data, error } = await supabase
      .from('diagnostic_tests')
      .insert({
        student_id: payload.student_id,
        topic: payload.topic,
        raw_responses: payload.raw_responses,
        telemetry_labeled: payload.telemetry_labeled,
        verification_results: payload.verification_results,
        status_summary: payload.status_summary,
        completed: payload.completed,
        is_active: payload.is_active,
      })
      .select('id')
      .single();

    if (error) {
      console.error('insertDiagnosticTestResult error:', error.message);
      return { ok: false, error: error.message };
    }

    return { ok: true, id: data?.id ? String(data.id) : undefined };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Không thể kết nối máy chủ.';
    console.error('insertDiagnosticTestResult exception:', message);
    return { ok: false, error: message };
  }
}

/**
 * Saves Tier 1 + best-effort Tier 2 AI report to `diagnostic_tests` and
 * automatically applies `recommended_unlocks` and `recommended_start_levels`
 * to the student's `students` row in Supabase.
 */
export async function saveDiagnosticAndAutoUnlock(
  payload: DiagnosticTestInsertPayload,
  diagnosis: Tier2DiagnosisResult
): Promise<{
  ok: boolean;
  id?: string;
  studentUpdated: boolean;
  error?: string;
}> {
  const tier1Res = await insertDiagnosticTestResult(payload);
  if (!tier1Res.ok) {
    return { ok: false, studentUpdated: false, error: tier1Res.error };
  }

  // Best-effort save of ai_diagnosis JSON (non-fatal if column isn't added yet)
  if (tier1Res.id) {
    try {
      await supabase
        .from('diagnostic_tests')
        .update({ ai_diagnosis: diagnosis })
        .eq('id', tier1Res.id);
    } catch {
      // Ignore schema mismatch if optional column is absent
    }
  }

  // Automatically unlock games and assign adaptive starting levels on `students`
  let studentUpdated = false;
  try {
    const { error: stuErr } = await supabase
      .from('students')
      .update({
        unlocked_games_override: diagnosis.recommended_unlocks,
        assigned_start_level: diagnosis.recommended_start_levels,
      })
      .eq('id', payload.student_id);

    if (stuErr) {
      console.error('auto-unlock students update error:', stuErr.message);
    } else {
      studentUpdated = true;
    }
  } catch (err) {
    console.error('auto-unlock exception:', err instanceof Error ? err.message : err);
  }

  return {
    ok: true,
    id: tier1Res.id,
    studentUpdated,
  };
}

/**
 * Fetches the latest active completed diagnostic test for each student in a class.
 */
export async function fetchClassDiagnosticTests(
  studentIds: string[]
): Promise<Record<string, StoredDiagnosticRecord>> {
  const map: Record<string, StoredDiagnosticRecord> = {};
  if (studentIds.length === 0) return map;

  try {
    const { data, error } = await supabase
      .from('diagnostic_tests')
      .select('*')
      .in('student_id', studentIds)
      .eq('is_active', true)
      .eq('completed', true)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('fetchClassDiagnosticTests error:', error.message);
      return map;
    }

    for (const raw of data ?? []) {
      const rec = raw as Record<string, unknown>;
      const studentId = String(rec.student_id ?? '');
      if (!studentId || map[studentId]) continue;

      const telemetryLabeled = Array.isArray(rec.telemetry_labeled)
        ? (rec.telemetry_labeled as TelemetryLabeledItem[])
        : [];
      const verificationResults = Array.isArray(rec.verification_results)
        ? (rec.verification_results as VerificationResultItem[])
        : [];
      const rawSummary =
        rec.status_summary && typeof rec.status_summary === 'object'
          ? (rec.status_summary as Partial<StatusSummary>)
          : {};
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
      const aiDiagnosis =
        rec.ai_diagnosis && typeof rec.ai_diagnosis === 'object'
          ? parseAndValidateTier2Json(JSON.stringify(rec.ai_diagnosis), fallback)
          : fallback;

      map[studentId] = {
        id: String(rec.id ?? ''),
        student_id: studentId,
        topic: String(rec.topic ?? ''),
        raw_responses: Array.isArray(rec.raw_responses)
          ? (rec.raw_responses as RawResponseItem[])
          : [],
        telemetry_labeled: telemetryLabeled,
        verification_results: verificationResults,
        status_summary: statusSummary,
        ai_diagnosis: aiDiagnosis,
        created_at: rec.created_at ? String(rec.created_at) : undefined,
      };
    }
  } catch (err) {
    console.error('fetchClassDiagnosticTests exception:', err instanceof Error ? err.message : err);
  }

  return map;
}
