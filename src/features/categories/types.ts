/* Category types
 *
 * The features layer speaks snake_case Category rows (matching the Supabase
 * `categories` table columns); the service speaks camelCase CategoryEntity
 * from @/services/types, and api/categoriesApi.ts maps between the two.
 */
export type CategoryType = 'expense' | 'income' | 'transfer';

export interface Category {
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

export interface CategoryTreeNode extends Category {
  children?: Category[];
}