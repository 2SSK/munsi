import type { ComponentType } from 'react';

export type CategoryType = 'expense' | 'income' | 'transfer';

export interface CategoryLocal {
  id: string;
  name: string;
  type: CategoryType;
  parentId?: string | null;
  color?: string;
  iconName?: string;
}

export interface CategoryWithIconLocal extends CategoryLocal {
  icon?: ComponentType<any> | null;
}

export const CATEGORIES_STORAGE_KEY = 'munsi:categories:v1';
