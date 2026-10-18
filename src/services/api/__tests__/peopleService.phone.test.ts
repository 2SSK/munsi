/**
 * Tests for ApiPeopleService's tolerance of a missing `people.phone` column.
 *
 * Migration 013 adds the column, but it is applied by hand after the code
 * ships. Until then PostgREST rejects any write that names `phone`
 * (PGRST204 "Could not find the 'phone' column ... in the schema cache", or
 * Postgres 42703 "column ... does not exist"). The service must retry the
 * write without phone, remember that the column is missing, and never break
 * the People list.
 */
import { ApiPeopleService, __resetPhoneColumnSupportForTests } from '../peopleService';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabase } = require('@/services/supabase/client');

type QueryResult = { data: unknown; error: unknown };

/** Chainable builder; `.single()` and awaiting the builder resolve to `result`. */
function makeBuilder(result: QueryResult) {
  const builder: Record<string, jest.Mock> & { then?: unknown } = {};
  for (const method of ['select', 'insert', 'update', 'eq', 'order', 'gt', 'lt', 'or']) {
    builder[method] = jest.fn(() => builder);
  }
  builder.single = jest.fn(async () => result);
  builder.maybeSingle = jest.fn(async () => result);
  builder.then = (resolve: (r: QueryResult) => unknown) => Promise.resolve(result).then(resolve);
  return builder;
}

const authUser = { id: 'u1', email: 'sk@example.com' };
const row = { id: 'p1', name: 'Ravi', note: null, balance: 0, transaction_count: 0, interest_rate: null };
const missingPhone = {
  code: 'PGRST204',
  message: "Could not find the 'phone' column of 'people' in the schema cache",
};

describe('ApiPeopleService phone column fallback', () => {
  let service: ApiPeopleService;

  beforeEach(() => {
    jest.clearAllMocks();
    __resetPhoneColumnSupportForTests();
    service = new ApiPeopleService();
    supabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });
  });

  it('should write phone when the column exists', async () => {
    const builder = makeBuilder({ data: { ...row, phone: '12345' }, error: null });
    supabase.from.mockReturnValue(builder);

    const person = await service.create({ name: 'Ravi', phone: '12345' });

    expect(builder.insert).toHaveBeenCalledWith(expect.objectContaining({ phone: '12345' }));
    expect(person.phone).toBe('12345');
  });

  it('should retry a create without phone when the column is missing', async () => {
    const failing = makeBuilder({ data: null, error: missingPhone });
    const ok = makeBuilder({ data: row, error: null });
    supabase.from.mockReturnValueOnce(failing).mockReturnValueOnce(ok);

    const person = await service.create({ name: 'Ravi', phone: '12345' });

    expect(failing.insert).toHaveBeenCalledWith(expect.objectContaining({ phone: '12345' }));
    expect(ok.insert).toHaveBeenCalledWith(expect.not.objectContaining({ phone: expect.anything() }));
    expect(person.name).toBe('Ravi');
    // The caller must be told the number was not stored (no silent drop).
    expect(person.phoneNotSaved).toBe(true);
  });

  it('should flag phoneNotSaved on later writes that drop phone without a probe', async () => {
    const failing = makeBuilder({ data: null, error: missingPhone });
    const ok = makeBuilder({ data: row, error: null });
    supabase.from.mockReturnValueOnce(failing).mockReturnValue(ok);

    await service.create({ name: 'Ravi', phone: '12345' });
    const updated = await service.update(undefined, 'p1', { phone: '999' });

    expect(updated.phoneNotSaved).toBe(true);
  });

  it('should not flag phoneNotSaved when phone was stored', async () => {
    const builder = makeBuilder({ data: { ...row, phone: '12345' }, error: null });
    supabase.from.mockReturnValue(builder);

    const person = await service.create({ name: 'Ravi', phone: '12345' });

    expect(person.phoneNotSaved).toBeUndefined();
  });

  it('should not flag phoneNotSaved when clearing a phone on a missing column', async () => {
    const failing = makeBuilder({ data: null, error: missingPhone });
    const ok = makeBuilder({ data: row, error: null });
    supabase.from.mockReturnValueOnce(failing).mockReturnValueOnce(ok);

    const updated = await service.update(undefined, 'p1', { name: 'Ravi', phone: null });

    expect(updated.phoneNotSaved).toBeUndefined();
  });

  it('should only probe once: later writes omit phone without a failing round-trip', async () => {
    const failing = makeBuilder({ data: null, error: { code: '42703', message: 'column people.phone does not exist' } });
    const ok = makeBuilder({ data: row, error: null });
    supabase.from.mockReturnValueOnce(failing).mockReturnValue(ok);

    await service.create({ name: 'Ravi', phone: '12345' });
    await service.update(undefined, 'p1', { name: 'Ravi K', phone: '999' });

    // one failed probe + one retried create + one update
    expect(supabase.from).toHaveBeenCalledTimes(3);
    expect(ok.update).toHaveBeenCalledWith({ name: 'Ravi K' });
  });

  it('should not swallow unrelated errors', async () => {
    const failing = makeBuilder({ data: null, error: { code: '23514', message: 'check violation' } });
    supabase.from.mockReturnValue(failing);

    await expect(service.create({ name: 'Ravi', phone: '12345' })).rejects.toThrow();
    expect(supabase.from).toHaveBeenCalledTimes(1);
  });

  it('should list people without naming phone, so a missing column cannot break reads', async () => {
    const builder = makeBuilder({ data: [row], error: null });
    supabase.from.mockReturnValue(builder);

    const people = await service.list();

    expect(builder.select).toHaveBeenCalledWith('*');
    expect(people).toHaveLength(1);
    expect(people[0]).not.toHaveProperty('phone');
  });

  it('should not send phone at all when none is given', async () => {
    const builder = makeBuilder({ data: row, error: null });
    supabase.from.mockReturnValue(builder);

    await service.create({ name: 'Ravi' });

    expect(builder.insert).toHaveBeenCalledWith(expect.not.objectContaining({ phone: expect.anything() }));
  });
});
