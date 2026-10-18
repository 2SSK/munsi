/**
 * API Feedback Service
 *
 * Settings → Feedback. Saves one row to `public.feedback`
 * (017_feedback.sql: insert/select own rows, user_id defaults to auth.uid()),
 * then — fire-and-forget — asks the `feedback-notify` Edge Function to email
 * the owner. Email never blocks or fails a submission.
 *
 * @module services/api/feedbackService
 */

import type {
  FeedbackContext,
  FeedbackInput,
  FeedbackNotifyResult,
  FeedbackReceipt,
  FeedbackType,
  IFeedbackService,
} from '@/services/types';
import { ServiceError } from '@/services/types';
import { supabase } from '@/services/supabase/client';
import { toServiceError, type Supabase } from './supabaseUtils';

export const FEEDBACK_TYPES: readonly FeedbackType[] = ['bug', 'idea', 'praise', 'other'];
export const FEEDBACK_MESSAGE_MAX = 4000;
export const FEEDBACK_NOTIFY_FUNCTION = 'feedback-notify';

/** Mirrors the CHECK constraints in 017_feedback.sql. */
const COLUMN_LIMITS = {
  email: 320,
  app_version: 64,
  platform: 32,
  os_version: 64,
  device: 128,
  locale: 35,
} as const;

export type FeedbackValidationError = 'rating' | 'type' | 'messageRequired' | 'messageTooLong';

export interface FeedbackInsertRow {
  rating: number | null;
  type: FeedbackType;
  message: string;
  email: string | null;
  app_version: string | null;
  platform: string | null;
  os_version: string | null;
  device: string | null;
  locale: string | null;
}

/** The first problem with the input, or null when it can be saved. */
export function validateFeedback(input: FeedbackInput): FeedbackValidationError | null {
  const { rating } = input;
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return 'rating';
  if (!FEEDBACK_TYPES.includes(input.type)) return 'type';
  const message = input.message.trim();
  if (message.length === 0) return 'messageRequired';
  if (message.length > FEEDBACK_MESSAGE_MAX) return 'messageTooLong';
  return null;
}

function cap(value: string | null, max: number): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

/** Insert payload. Omits user_id: the column defaults to auth.uid(). */
export function buildFeedbackRow(input: FeedbackInput, context: FeedbackContext): FeedbackInsertRow {
  return {
    rating: input.rating,
    type: input.type,
    message: input.message.trim(),
    email: cap(context.email, COLUMN_LIMITS.email),
    app_version: cap(context.appVersion, COLUMN_LIMITS.app_version),
    platform: cap(context.platform, COLUMN_LIMITS.platform),
    os_version: cap(context.osVersion, COLUMN_LIMITS.os_version),
    device: cap(context.device, COLUMN_LIMITS.device),
    locale: cap(context.locale, COLUMN_LIMITS.locale),
  };
}

export class ApiFeedbackService implements IFeedbackService {
  // Untyped client: `feedback` is not in database.types.ts until 017 is
  // applied and types are regenerated. The row shape is FeedbackInsertRow.
  constructor(private readonly client: Supabase = supabase as unknown as Supabase) {}

  async submit(input: FeedbackInput, context: FeedbackContext): Promise<FeedbackReceipt> {
    const problem = validateFeedback(input);
    if (problem) {
      throw ServiceError.validation(`Invalid feedback: ${problem}`, { field: problem });
    }

    const { data, error } = await this.client
      .from('feedback')
      .insert(buildFeedbackRow(input, context))
      .select('id, created_at')
      .single();
    if (error) throw toServiceError(error, 'Feedback');

    const row = data as { id: string; created_at: string };
    return { id: row.id, createdAt: row.created_at };
  }

  async notify(feedbackId: string): Promise<FeedbackNotifyResult> {
    try {
      const { data, error } = await this.client.functions.invoke(FEEDBACK_NOTIFY_FUNCTION, {
        body: { id: feedbackId },
      });
      if (error) throw error;
      return { emailed: (data as { emailed?: unknown } | null)?.emailed === true };
    } catch (err) {
      // Best-effort: the feedback is already saved.
      console.warn('[Feedback] Notify failed:', err instanceof Error ? err.message : err);
      return { emailed: false };
    }
  }
}

export const apiFeedbackService = new ApiFeedbackService();
