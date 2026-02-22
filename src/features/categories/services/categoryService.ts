// The project may use Supabase client at src/services/supabase/client.ts
// If not present (mock mode), we fallback to a minimal mock that throws when used.
let supabase: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
  supabase = require('@/services/supabase/client').supabase;
} catch (e) {
  supabase = {
    from: () => ({ select: async () => ({ data: [], error: null }), insert: async () => ({ data: null, error: null }), update: async () => ({ data: null, error: null }), upsert: async () => ({ data: null, error: null }) }),
    channel: () => ({ on: () => ({ subscribe: () => {} }), subscribe: () => {} }),
    removeChannel: () => {},
  };
}
import { CategoryRecord } from '../types';

const table = 'categories';

export const categoryService = {
  async listForUser(userId: string): Promise<CategoryRecord[]> {
    const { data, error } = await supabase
      .from<CategoryRecord>(table)
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('position', { ascending: true });

    if (error) throw error;
    return data ?? [];
  },

  async getById(id: string): Promise<CategoryRecord | null> {
    const { data, error } = await supabase
      .from<CategoryRecord>(table)
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data ?? null;
  },

  async create(payload: Partial<CategoryRecord>) {
    const { data, error } = await supabase
      .from<CategoryRecord>(table)
      .insert({ ...payload })
      .select()
      .single();

    if (error) throw error;
    return data as CategoryRecord;
  },

  async update(id: string, payload: Partial<CategoryRecord>) {
    const { data, error } = await supabase
      .from<CategoryRecord>(table)
      .update({ ...payload })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data as CategoryRecord;
  },

  // Soft delete
  async delete(id: string) {
    const { data, error } = await supabase
      .from<CategoryRecord>(table)
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data as CategoryRecord;
  },

  async reorder(updates: { id: string; position: number }[]) {
    // batch update positions
    const { data, error } = await supabase
      .from<CategoryRecord>(table)
      .upsert(updates, { onConflict: 'id' })
      .select();

    if (error) throw error;
    return data as CategoryRecord[];
  },
};

export default categoryService;
