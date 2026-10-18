/**
 * Tests for the transaction-attachment sync helpers used by the form:
 * diffAttachments (what to upload/remove) and syncTransactionAttachments
 * (runs the plan, never throws, reports failures).
 */
import { diffAttachments, syncTransactionAttachments } from '../attachmentSync';
import type { AttachmentEntity } from '@/services/types';

function entity(id: string, url: string): AttachmentEntity {
  return {
    id,
    transactionId: 't1',
    bucket: 'attachments',
    objectKey: `u1/t1/${id}.jpg`,
    mimeType: 'image/jpeg',
    fileSize: 10,
    createdAt: '2026-10-18T10:00:00Z',
    url,
  };
}

describe('diffAttachments', () => {
  it('uploads local URIs and removes existing ones no longer shown', () => {
    const existing = [entity('a1', 'https://s/a1'), entity('a2', 'https://s/a2')];

    const plan = diffAttachments(['https://s/a1', 'file:///new.jpg'], existing);

    expect(plan.toUpload).toEqual(['file:///new.jpg']);
    expect(plan.toRemove.map((a) => a.id)).toEqual(['a2']);
  });

  it('is empty when nothing changed', () => {
    const existing = [entity('a1', 'https://s/a1')];
    expect(diffAttachments(['https://s/a1'], existing)).toEqual({ toUpload: [], toRemove: [] });
  });
});

describe('syncTransactionAttachments', () => {
  const service = {
    upload: jest.fn(),
    listForTransaction: jest.fn(),
    remove: jest.fn(),
    removeForTransaction: jest.fn(),
  };
  const resolveUserId = jest.fn(async () => 'u1');

  beforeEach(() => {
    jest.clearAllMocks();
    service.upload.mockResolvedValue(entity('new', ''));
    service.remove.mockResolvedValue(undefined);
  });

  it('uploads each new file to the transaction and removes dropped ones', async () => {
    const result = await syncTransactionAttachments(
      't1',
      { toUpload: ['file:///a.jpg', 'file:///b.jpg'], toRemove: [entity('a2', 'x')] },
      { service, resolveUserId }
    );

    expect(service.upload).toHaveBeenCalledWith('file:///a.jpg', { userId: 'u1', transactionId: 't1' });
    expect(service.upload).toHaveBeenCalledWith('file:///b.jpg', { userId: 'u1', transactionId: 't1' });
    expect(service.remove).toHaveBeenCalledWith('a2');
    expect(result).toEqual({ uploadFailed: 0, removeFailed: 0, tooLarge: 0 });
  });

  it('does nothing (no user lookup) for an empty plan', async () => {
    await syncTransactionAttachments('t1', { toUpload: [], toRemove: [] }, { service, resolveUserId });
    expect(resolveUserId).not.toHaveBeenCalled();
  });

  it('counts failures instead of throwing, flagging too-large files', async () => {
    service.upload
      .mockRejectedValueOnce(Object.assign(new Error('big'), { code: 'VALIDATION_ERROR', details: { reason: 'too_large' } }))
      .mockRejectedValueOnce(new Error('network'));
    service.remove.mockRejectedValueOnce(new Error('nope'));

    const result = await syncTransactionAttachments(
      't1',
      { toUpload: ['file:///a.jpg', 'file:///b.jpg', 'file:///c.jpg'], toRemove: [entity('a2', 'x')] },
      { service, resolveUserId }
    );

    expect(result).toEqual({ uploadFailed: 2, removeFailed: 1, tooLarge: 1 });
  });

  it('counts every upload as failed when the user cannot be resolved', async () => {
    resolveUserId.mockRejectedValueOnce(new Error('signed out'));

    const result = await syncTransactionAttachments(
      't1',
      { toUpload: ['file:///a.jpg'], toRemove: [] },
      { service, resolveUserId }
    );

    expect(service.upload).not.toHaveBeenCalled();
    expect(result.uploadFailed).toBe(1);
  });
});
