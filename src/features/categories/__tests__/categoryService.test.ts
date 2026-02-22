import { categoryService } from '../services/categoryService';
import { supabase } from '@/services/supabase/client';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    from: jest.fn(() => ({ select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(), is: jest.fn().mockReturnThis(), order: jest.fn().mockResolvedValue({ data: [], error: null }) })),
  },
}));

describe('categoryService', () => {
  it('listForUser calls supabase and returns array', async () => {
    const res = await categoryService.listForUser('user-1');
    expect(res).toEqual([]);
  });
});
