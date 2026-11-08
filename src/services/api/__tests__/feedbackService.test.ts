/**
 * Tests for ApiFeedbackService: validation, the insert payload sent to
 * public.feedback (017_feedback.sql), and the fire-and-forget notify call.
 */
import {
  ApiFeedbackService,
  FEEDBACK_MESSAGE_MAX,
  buildFeedbackRow,
  validateFeedback,
} from '../feedbackService';
import { ServiceError, type FeedbackContext, type FeedbackInput } from '@/services/types';

jest.mock('@/services/supabase/client', () => ({
  supabase: { from: jest.fn(), functions: { invoke: jest.fn() } },
}));

const context: FeedbackContext = {
  email: 'me@example.com',
  appVersion: '1.2.0',
  platform: 'android',
  osVersion: '14',
  device: 'Google Pixel 8',
  locale: 'hi',
};

const valid: FeedbackInput = { rating: 4, type: 'bug', message: '  Totals look wrong  ' };

describe('validateFeedback', () => {
  it('accepts a valid input, with or without a rating', () => {
    expect(validateFeedback(valid)).toBeNull();
    expect(validateFeedback({ ...valid, rating: null })).toBeNull();
    expect(validateFeedback({ ...valid, rating: 1 })).toBeNull();
    expect(validateFeedback({ ...valid, rating: 5 })).toBeNull();
  });

  it.each([0, 6, 2.5, -1, Number.NaN])('rejects rating %p', (rating) => {
    expect(validateFeedback({ ...valid, rating })).toBe('rating');
  });

  it('rejects an unknown type', () => {
    expect(validateFeedback({ ...valid, type: 'general' as FeedbackInput['type'] })).toBe('type');
  });

  it('rejects an empty or whitespace-only message', () => {
    expect(validateFeedback({ ...valid, message: '' })).toBe('messageRequired');
    expect(validateFeedback({ ...valid, message: ' \n\t ' })).toBe('messageRequired');
  });

  it('limits the trimmed message to FEEDBACK_MESSAGE_MAX characters', () => {
    expect(validateFeedback({ ...valid, message: 'x'.repeat(FEEDBACK_MESSAGE_MAX) })).toBeNull();
    expect(validateFeedback({ ...valid, message: ` ${'x'.repeat(FEEDBACK_MESSAGE_MAX)} ` })).toBeNull();
    expect(validateFeedback({ ...valid, message: 'x'.repeat(FEEDBACK_MESSAGE_MAX + 1) })).toBe(
      'messageTooLong'
    );
  });
});

describe('buildFeedbackRow', () => {
  it('maps input + context to snake_case columns and trims the message', () => {
    expect(buildFeedbackRow(valid, context)).toEqual({
      rating: 4,
      type: 'bug',
      message: 'Totals look wrong',
      email: 'me@example.com',
      app_version: '1.2.0',
      platform: 'android',
      os_version: '14',
      device: 'Google Pixel 8',
      locale: 'hi',
    });
  });

  it('never sends user_id (the column defaults to auth.uid())', () => {
    expect(buildFeedbackRow(valid, context)).not.toHaveProperty('user_id');
  });

  it('caps context strings to the column limits and nulls blanks', () => {
    const row = buildFeedbackRow(valid, {
      ...context,
      device: 'd'.repeat(500),
      appVersion: '   ',
      email: null,
    });
    expect(row.device).toHaveLength(128);
    expect(row.app_version).toBeNull();
    expect(row.email).toBeNull();
  });
});

function makeClient(insertResult: { data: unknown; error: unknown }, invokeResult?: unknown) {
  const single = jest.fn(async () => insertResult);
  const select = jest.fn(() => ({ single }));
  const insert = jest.fn(() => ({ select }));
  const from = jest.fn(() => ({ insert }));
  const invoke = jest.fn(async () => invokeResult ?? { data: { emailed: true }, error: null });
  return { client: { from, functions: { invoke } }, from, insert, select, invoke };
}

describe('ApiFeedbackService.submit', () => {
  it('inserts the row into feedback and returns id + createdAt', async () => {
    const { client, from, insert, select } = makeClient({
      data: { id: 'f1', created_at: '2026-10-18T10:00:00Z' },
      error: null,
    });
    const service = new ApiFeedbackService(client as never);

    await expect(service.submit(valid, context)).resolves.toEqual({
      id: 'f1',
      createdAt: '2026-10-18T10:00:00Z',
    });
    expect(from).toHaveBeenCalledWith('feedback');
    expect(insert).toHaveBeenCalledWith(buildFeedbackRow(valid, context));
    expect(select).toHaveBeenCalledWith('id, created_at');
  });

  it('throws a VALIDATION_ERROR without touching the database', async () => {
    const { client, from } = makeClient({ data: null, error: null });
    const service = new ApiFeedbackService(client as never);

    await expect(service.submit({ ...valid, message: ' ' }, context)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: { field: 'messageRequired' },
    });
    expect(from).not.toHaveBeenCalled();
  });

  it('maps a database error to a ServiceError', async () => {
    const { client } = makeClient({ data: null, error: { code: '42501', message: 'rls' } });
    const service = new ApiFeedbackService(client as never);

    const err = await service.submit(valid, context).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ServiceError);
    expect((err as ServiceError).code).toBe('FORBIDDEN');
  });
});

describe('ApiFeedbackService.notify', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));

  it('invokes feedback-notify with the id and reports emailed', async () => {
    const { client, invoke } = makeClient({ data: null, error: null });
    const service = new ApiFeedbackService(client as never);

    await expect(service.notify('f1')).resolves.toEqual({ emailed: true });
    expect(invoke).toHaveBeenCalledWith('feedback-notify', { body: { id: 'f1' } });
  });

  it('reports emailed: false when the function says so', async () => {
    const { client } = makeClient({ data: null, error: null }, { data: { emailed: false }, error: null });
    await expect(new ApiFeedbackService(client as never).notify('f1')).resolves.toEqual({ emailed: false });
  });

  it('never throws: function errors and rejections resolve to emailed: false', async () => {
    const errored = makeClient({ data: null, error: null }, { data: null, error: new Error('429') });
    await expect(new ApiFeedbackService(errored.client as never).notify('f1')).resolves.toEqual({
      emailed: false,
    });

    const rejected = makeClient({ data: null, error: null });
    rejected.invoke.mockRejectedValueOnce(new Error('offline'));
    await expect(new ApiFeedbackService(rejected.client as never).notify('f1')).resolves.toEqual({
      emailed: false,
    });
  });
});
