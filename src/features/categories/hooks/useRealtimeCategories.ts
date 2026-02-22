import { useEffect } from 'react';
import { supabase } from '@/services/supabase/client';

// Simplified realtime listener for categories — subscribes to changes and invokes callbacks
export function useRealtimeCategories(userId: string | null, onChange?: () => void) {
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`categories:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories', filter: `user_id=eq.${userId}` }, () => {
        onChange?.();
      })
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (_) {}
    };
  }, [userId, onChange]);
}
