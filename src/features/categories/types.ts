/* Category types and fallbacks
 * Uses generated DB types when available; otherwise provides local interfaces.
 */
// If generated DB types exist at '@/types/database.types', the import can be added.
// Keep file self-contained to avoid type errors when generated types are not present.
// Fallbacks when generated types are not available
export type CategoryType = 'expense' | 'income' | 'transfer';

export interface CategoryBase {
  id: string;
  user_id?: string | null;
  name: string;
  type: CategoryType;
  parent_id?: string | null;
  icon?: string | null;
  color?: string | null;
  position?: number | null;
  deleted_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

// Try to reuse generated type if present
// No generated DB types detected in this repo snapshot — use local fallback
export type CategoryRecord = CategoryBase;

export interface Category extends CategoryBase {}

export interface CategoryTreeNode extends Category {
  children?: Category[];
}
