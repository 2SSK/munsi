import { useEffect } from 'react';

// NOTE: This hook requires a Supabase client at '@/services/supabase/client'.
// Since the app currently runs in mock mode without Supabase, this hook is a no-op.
// When Supabase is integrated, uncomment the implementation below.

// Simplified realtime listener for categories — subscribes to changes and invokes callbacks
export function useRealtimeCategories(userId: string | null, onChange?: () => void) {
  useEffect(() => {
    if (!userId) return;

    // Mock mode: no-op. When Supabase is available, implement:
    // const { supabase } = require('@/services/supabase/client');
    // const channel = supabase
    //   .channel(`categories:${userId}`)
    //   .on('postgres_changes', { event: '*', schema: 'public', table: 'categories', filter: `user_id=eq.${userId}` }, () => {
    //     onChange?.();
    //   })
    //   .subscribe();
    //
    // return () => {
    //   try {
    //     supabase.removeChannel(channel);
    //   } catch (_) {}
    // };

    // For now, just log that realtime is disabled
    console.debug('[useRealtimeCategories] Realtime disabled (mock mode)');
  }, [userId, onChange]);
}
