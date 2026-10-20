/**
 * Tests for ApiAttachmentService.
 *
 * Receipts live in the private `attachments` bucket at
 * `{user_id}/{transaction_id}/{uuid}.{ext}` (003_storage_policies.sql requires
 * the first folder to be the caller's uid) and are tracked by rows in
 * `public.attachments`. The Supabase client is mocked so each test can assert
 * the storage + table calls the service makes.
 */
import { ApiAttachmentService, MAX_ATTACHMENT_BYTES } from '../attachmentService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
    storage: { from: jest.fn() },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

type QueryResult = { data: unknown; error: unknown };

/** Chainable, awaitable PostgREST builder that resolves to `result`. */
function makeBuilder(result: QueryResult) {
  const builder: Record<string, jest.Mock> & { then?: unknown } = {};
  for (const method of ['select', 'insert', 'delete', 'eq', 'in', 'order']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.single = jest.fn(async () => result);
  // Awaiting the builder itself (no .single()) resolves to the same result.
  builder.then = (resolve: (value: QueryResult) => unknown) => Promise.resolve(result).then(resolve);
  return builder;
}

function makeBucket(overrides: Partial<Record<string, jest.Mock>> = {}) {
  return {
    upload: jest.fn(async (path: string) => ({ data: { path }, error: null })),
    remove: jest.fn(async () => ({ data: [], error: null })),
    createSignedUrls: jest.fn(async (paths: string[]) => ({
      data: paths.map((path) => ({ path, signedUrl: `https://signed/${path}`, error: null })),
      error: null,
    })),
    ...overrides,
  };
}

const row = {
  id: 'a1',
  user_id: 'u1',
  transaction_id: 't1',
  bucket: 'attachments',
  object_key: 'u1/t1/id-1.jpg',
  mime_type: 'image/jpeg',
  file_size: 1234,
  created_at: '2026-10-18T10:00:00Z',
};

function makeFile(size: number) {
  return { size, bytes: jest.fn(async () => new Uint8Array([1, 2, 3])) };
}

describe('ApiAttachmentService', () => {
  let bucket: ReturnType<typeof makeBucket>;

  beforeEach(() => {
    jest.clearAllMocks();
    bucket = makeBucket();
    supabase.storage.from.mockReturnValue(bucket);
  });

  describe('upload', () => {
    it('uploads to {userId}/{transactionId}/{uuid}.{ext} and inserts the row', async () => {
      const file = makeFile(1234);
      const service = new ApiAttachmentService({ openFile: () => file, generateId: () => 'id-1', compress: async (u) => u });
      const insertBuilder = makeBuilder({ data: row, error: null });
      supabase.from.mockReturnValue(insertBuilder);

      const result = await service.upload('file:///cache/IMG_1.JPG', { userId: 'u1', transactionId: 't1' });

      expect(supabase.storage.from).toHaveBeenCalledWith('attachments');
      expect(bucket.upload).toHaveBeenCalledWith(
        'u1/t1/id-1.jpg',
        expect.anything(),
        expect.objectContaining({ contentType: 'image/jpeg', upsert: false })
      );
      expect(supabase.from).toHaveBeenCalledWith('attachments');
      expect(insertBuilder.insert).toHaveBeenCalledWith({
        user_id: 'u1',
        transaction_id: 't1',
        bucket: 'attachments',
        object_key: 'u1/t1/id-1.jpg',
        mime_type: 'image/jpeg',
        file_size: 1234,
      });
      expect(result).toEqual(
        expect.objectContaining({ id: 'a1', transactionId: 't1', objectKey: 'u1/t1/id-1.jpg' })
      );
    });

    it('uploads the compressed copy (JPEG) and applies the size guard to it', async () => {
      const opened: string[] = [];
      const compress = jest.fn(async () => 'file:///cache/compressed.jpg');
      const service = new ApiAttachmentService({
        openFile: (uri) => {
          opened.push(uri);
          return makeFile(200_000);
        },
        generateId: () => 'id-c',
        compress,
      });
      supabase.from.mockReturnValue(makeBuilder({ data: row, error: null }));

      await service.upload('file:///cache/IMG_9.PNG', { userId: 'u1', transactionId: 't1' });

      expect(compress).toHaveBeenCalledWith('file:///cache/IMG_9.PNG');
      expect(opened).toEqual(['file:///cache/compressed.jpg']);
      expect(bucket.upload).toHaveBeenCalledWith(
        'u1/t1/id-c.jpg',
        expect.anything(),
        expect.objectContaining({ contentType: 'image/jpeg' })
      );
    });

    it('derives the content type from the extension (png)', async () => {
      const service = new ApiAttachmentService({ openFile: () => makeFile(10), generateId: () => 'id-2', compress: async (u) => u });
      supabase.from.mockReturnValue(makeBuilder({ data: { ...row, object_key: 'u1/t1/id-2.png' }, error: null }));

      await service.upload('file:///cache/receipt.png', { userId: 'u1', transactionId: 't1' });

      expect(bucket.upload).toHaveBeenCalledWith(
        'u1/t1/id-2.png',
        expect.anything(),
        expect.objectContaining({ contentType: 'image/png' })
      );
    });

    it('rejects files over the size limit without uploading', async () => {
      const file = makeFile(MAX_ATTACHMENT_BYTES + 1);
      const service = new ApiAttachmentService({ openFile: () => file, generateId: () => 'id-3', compress: async (u) => u });

      await expect(
        service.upload('file:///cache/huge.jpg', { userId: 'u1', transactionId: 't1' })
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', details: { reason: 'too_large' } });
      expect(file.bytes).not.toHaveBeenCalled();
      expect(bucket.upload).not.toHaveBeenCalled();
    });

    it('surfaces a storage upload error and inserts nothing', async () => {
      bucket.upload.mockResolvedValueOnce({ data: null, error: { message: 'Payload too large' } });
      const service = new ApiAttachmentService({ openFile: () => makeFile(10), generateId: () => 'id-4', compress: async (u) => u });

      await expect(
        service.upload('file:///cache/a.jpg', { userId: 'u1', transactionId: 't1' })
      ).rejects.toThrow(/payload too large/i);
      expect(supabase.from).not.toHaveBeenCalled();
    });

    it('removes the uploaded object when the row insert fails', async () => {
      const service = new ApiAttachmentService({ openFile: () => makeFile(10), generateId: () => 'id-5', compress: async (u) => u });
      supabase.from.mockReturnValue(makeBuilder({ data: null, error: { message: 'permission denied' } }));

      await expect(
        service.upload('file:///cache/a.jpg', { userId: 'u1', transactionId: 't1' })
      ).rejects.toThrow(/permission denied/i);
      expect(bucket.remove).toHaveBeenCalledWith(['u1/t1/id-5.jpg']);
    });
  });

  describe('listForTransaction', () => {
    it('returns rows with signed URLs from the private bucket', async () => {
      const service = new ApiAttachmentService();
      const builder = makeBuilder({ data: [row], error: null });
      supabase.from.mockReturnValue(builder);

      const result = await service.listForTransaction('t1');

      expect(builder.eq).toHaveBeenCalledWith('transaction_id', 't1');
      expect(bucket.createSignedUrls).toHaveBeenCalledWith(['u1/t1/id-1.jpg'], expect.any(Number));
      expect(result).toEqual([
        expect.objectContaining({ id: 'a1', url: 'https://signed/u1/t1/id-1.jpg' }),
      ]);
    });

    it('skips signing when there are no rows', async () => {
      const service = new ApiAttachmentService();
      supabase.from.mockReturnValue(makeBuilder({ data: [], error: null }));

      await expect(service.listForTransaction('t1')).resolves.toEqual([]);
      expect(bucket.createSignedUrls).not.toHaveBeenCalled();
    });

    it('drops rows whose object could not be signed (missing in storage)', async () => {
      bucket.createSignedUrls.mockResolvedValueOnce({
        data: [{ path: 'u1/t1/id-1.jpg', signedUrl: '', error: 'Object not found' }],
        error: null,
      });
      const service = new ApiAttachmentService();
      supabase.from.mockReturnValue(makeBuilder({ data: [row], error: null }));

      await expect(service.listForTransaction('t1')).resolves.toEqual([]);
    });
  });

  describe('remove', () => {
    it('deletes the storage object, then the row', async () => {
      const service = new ApiAttachmentService();
      const selectBuilder = makeBuilder({ data: row, error: null });
      const deleteBuilder = makeBuilder({ data: null, error: null });
      supabase.from.mockReturnValueOnce(selectBuilder).mockReturnValueOnce(deleteBuilder);

      await service.remove('a1');

      expect(selectBuilder.eq).toHaveBeenCalledWith('id', 'a1');
      expect(bucket.remove).toHaveBeenCalledWith(['u1/t1/id-1.jpg']);
      expect(deleteBuilder.delete).toHaveBeenCalled();
      expect(deleteBuilder.eq).toHaveBeenCalledWith('id', 'a1');
    });

    it('keeps the row when the storage delete fails', async () => {
      bucket.remove.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
      const service = new ApiAttachmentService();
      supabase.from.mockReturnValueOnce(makeBuilder({ data: row, error: null }));

      await expect(service.remove('a1')).rejects.toThrow(/boom/);
      expect(supabase.from).toHaveBeenCalledTimes(1);
    });
  });

  describe('removeForTransaction', () => {
    it('removes every object of the transaction and its rows', async () => {
      const service = new ApiAttachmentService();
      const second = { ...row, id: 'a2', object_key: 'u1/t1/id-2.png' };
      const selectBuilder = makeBuilder({ data: [row, second], error: null });
      const deleteBuilder = makeBuilder({ data: null, error: null });
      supabase.from.mockReturnValueOnce(selectBuilder).mockReturnValueOnce(deleteBuilder);

      await service.removeForTransaction('t1');

      expect(selectBuilder.eq).toHaveBeenCalledWith('transaction_id', 't1');
      expect(bucket.remove).toHaveBeenCalledWith(['u1/t1/id-1.jpg', 'u1/t1/id-2.png']);
      expect(deleteBuilder.delete).toHaveBeenCalled();
      expect(deleteBuilder.eq).toHaveBeenCalledWith('transaction_id', 't1');
    });

    it('is a no-op when the transaction has no attachments', async () => {
      const service = new ApiAttachmentService();
      supabase.from.mockReturnValueOnce(makeBuilder({ data: [], error: null }));

      await service.removeForTransaction('t1');

      expect(bucket.remove).not.toHaveBeenCalled();
      expect(supabase.from).toHaveBeenCalledTimes(1);
    });
  });

  describe('removeObjects', () => {
    it('removes the given keys from the attachments bucket only (rows are already gone)', async () => {
      const service = new ApiAttachmentService();

      await service.removeObjects(['u1/t1/a.jpg', 'u1/t2/b.png']);

      expect(supabase.storage.from).toHaveBeenCalledWith('attachments');
      expect(bucket.remove).toHaveBeenCalledWith(['u1/t1/a.jpg', 'u1/t2/b.png']);
      expect(supabase.from).not.toHaveBeenCalled();
    });

    it('batches large key lists', async () => {
      const service = new ApiAttachmentService();
      const keys = Array.from({ length: 250 }, (_, i) => `u1/t${i}/x.jpg`);

      await service.removeObjects(keys);

      expect(bucket.remove).toHaveBeenCalledTimes(3);
      expect(bucket.remove.mock.calls.flatMap((call: unknown[]) => call[0] as string[])).toEqual(keys);
    });

    it('is a no-op for an empty list', async () => {
      const service = new ApiAttachmentService();
      await service.removeObjects([]);
      expect(bucket.remove).not.toHaveBeenCalled();
    });

    it('throws when storage refuses', async () => {
      const service = new ApiAttachmentService();
      bucket.remove.mockResolvedValueOnce({ data: null, error: { message: 'denied' } });
      await expect(service.removeObjects(['u1/t1/a.jpg'])).rejects.toThrow();
    });
  });
});
