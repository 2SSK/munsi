/**
 * Tests for how ApiPeopleService reads and writes people.phone.
 */
import { ApiPeopleService } from '../peopleService';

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

describe('ApiPeopleService phone', () => {
  let service: ApiPeopleService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ApiPeopleService();
    supabase.auth.getUser.mockResolvedValue({ data: { user: authUser }, error: null });
  });

  it('should write a trimmed phone on create', async () => {
    const builder = makeBuilder({ data: { ...row, phone: '12345' }, error: null });
    supabase.from.mockReturnValue(builder);

    const person = await service.create({ name: 'Ravi', phone: ' 12345 ' });

    expect(builder.insert).toHaveBeenCalledWith(expect.objectContaining({ phone: '12345' }));
    expect(person.phone).toBe('12345');
  });

  it('should send null when clearing a phone on update', async () => {
    const builder = makeBuilder({ data: row, error: null });
    supabase.from.mockReturnValue(builder);

    const updated = await service.update(undefined, 'p1', { name: 'Ravi', phone: '  ' });

    expect(builder.update).toHaveBeenCalledWith({ name: 'Ravi', phone: null });
    expect(updated).not.toHaveProperty('phone');
  });

  it('should surface write errors', async () => {
    const failing = makeBuilder({ data: null, error: { code: '23514', message: 'check violation' } });
    supabase.from.mockReturnValue(failing);

    await expect(service.create({ name: 'Ravi', phone: '12345' })).rejects.toThrow();
    expect(supabase.from).toHaveBeenCalledTimes(1);
  });

  it('should omit phone on the entity when the row has none', async () => {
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
