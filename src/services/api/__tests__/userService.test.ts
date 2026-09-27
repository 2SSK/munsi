/**
 * Tests for ApiUserService's profile reads/writes.
 *
 * The Supabase client is mocked with a chainable query builder so each test can
 * assert the exact call sequence (table, filter columns, payload) the service
 * issues against the `profiles` table.
 */
import { ApiUserService } from '../userService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

type QueryResult = { data: unknown; error: unknown };

/** Chainable builder that resolves to `result` on terminal single/maybeSingle. */
function makeBuilder(result: QueryResult) {
  const builder: Record<string, jest.Mock> = {};
  for (const method of ['select', 'update', 'eq', 'insert', 'order', 'limit']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.single = jest.fn(async () => result);
  builder.maybeSingle = jest.fn(async () => result);
  return builder;
}

const authUser = {
  id: 'u1',
  email: 'sk@example.com',
  created_at: '2025-11-02T08:30:00+00:00',
  user_metadata: { full_name: 'OAuth Name' },
};

describe('ApiUserService.getCurrentUser', () => {
  let service: ApiUserService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiUserService();
  });

  it('merges the auth user with its profiles row', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });
    const builder = makeBuilder({ data: { id: 'u1', full_name: 'Store Name' }, error: null });
    supabase.from.mockReturnValue(builder);

    await expect(service.getCurrentUser()).resolves.toEqual({
      id: 'u1',
      email: 'sk@example.com',
      name: 'Store Name',
      createdAt: '2025-11-02T08:30:00+00:00',
    });
    expect(supabase.from).toHaveBeenCalledWith('profiles');
    expect(builder.eq).toHaveBeenCalledWith('id', 'u1');
  });

  it('falls back to OAuth metadata when the profile row is missing', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });
    supabase.from.mockReturnValue(makeBuilder({ data: null, error: null }));

    await expect(service.getCurrentUser()).resolves.toMatchObject({ name: 'OAuth Name' });
  });

  it('throws UNAUTHORIZED when nobody is signed in', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(service.getCurrentUser()).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      statusCode: 401,
    });
  });
});

describe('ApiUserService.getById', () => {
  let service: ApiUserService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiUserService();
  });

  it('returns null for another user id without querying the database', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });
    await expect(service.getById('someone-else')).resolves.toBeNull();
    expect(supabase.from).not.toHaveBeenCalled();
  });
});

describe('ApiUserService.updateProfile', () => {
  let service: ApiUserService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiUserService();
    supabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });
  });

  it('writes only the supplied fields, scoped to the caller’s own row', async () => {
    const builder = makeBuilder({ data: { id: 'u1', full_name: 'New Name' }, error: null });
    supabase.from.mockReturnValue(builder);

    await expect(service.updateProfile({ fullName: 'New Name', currency: 'INR' })).resolves.toMatchObject({
      name: 'New Name',
    });

    expect(supabase.from).toHaveBeenCalledWith('profiles');
    expect(builder.update).toHaveBeenCalledWith({ full_name: 'New Name', currency: 'INR' });
    expect(builder.eq).toHaveBeenCalledWith('id', 'u1');
    expect(builder.select).toHaveBeenCalledWith('id, full_name');
  });

  it('skips the update entirely when no field is provided', async () => {
    const builder = makeBuilder({ data: { id: 'u1', full_name: 'Store Name' }, error: null });
    supabase.from.mockReturnValue(builder);

    await expect(service.updateProfile({})).resolves.toMatchObject({ name: 'Store Name' });
    expect(builder.update).not.toHaveBeenCalled();
  });

  it('maps a missing profile row to NOT_FOUND', async () => {
    supabase.from.mockReturnValue(
      makeBuilder({ data: null, error: { code: 'PGRST116', message: 'no rows' } })
    );
    await expect(service.updateProfile({ fullName: 'New Name' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
      statusCode: 404,
    });
  });

  it('maps an RLS rejection to FORBIDDEN', async () => {
    supabase.from.mockReturnValue(
      makeBuilder({ data: null, error: { code: '42501', message: 'permission denied' } })
    );
    await expect(service.updateProfile({ fullName: 'New Name' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
      statusCode: 403,
    });
  });

  it('refuses to write when nobody is signed in', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(service.updateProfile({ fullName: 'New Name' })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    expect(supabase.from).not.toHaveBeenCalled();
  });
});
