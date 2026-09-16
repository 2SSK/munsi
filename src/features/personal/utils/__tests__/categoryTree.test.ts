/**
 * buildCategoryTree tests
 */
import { buildCategoryTree } from '../index';

describe('buildCategoryTree', () => {
  const flat = [
    { id: 'food', name: 'Food & Dining', type: 'expense' as const, parentId: null },
    { id: 'groceries', name: 'Groceries', type: 'expense' as const, parentId: 'food' },
    { id: 'restaurants', name: 'Restaurants', type: 'expense' as const, parentId: 'food' },
    { id: 'coffee', name: 'Coffee', type: 'expense' as const, parentId: 'food' },
    { id: 'transport', name: 'Transport', type: 'expense' as const, parentId: null },
    { id: 'fuel', name: 'Fuel', type: 'expense' as const, parentId: 'transport' },
    { id: 'salary', name: 'Salary', type: 'income' as const, parentId: null },
  ];

  it('returns roots only (no parent, or missing parent)', () => {
    const tree = buildCategoryTree(flat);
    expect(tree.map((n) => n.id).sort()).toEqual(['food', 'salary', 'transport']);
  });

  it('nests children under their parent', () => {
    const tree = buildCategoryTree(flat);
    const food = tree.find((n) => n.id === 'food');
    expect(food?.children.map((c) => c.id).sort()).toEqual(['coffee', 'groceries', 'restaurants']);
    expect(tree.find((n) => n.id === 'transport')?.children.map((c) => c.id)).toEqual(['fuel']);
  });

  it('sorts children by name ascending', () => {
    const tree = buildCategoryTree(flat);
    const food = tree.find((n) => n.id === 'food');
    const names = food?.children.map((c) => c.name) ?? [];
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('promotes orphaned children (missing parent) to roots', () => {
    const tree = buildCategoryTree([
      ...flat,
      { id: 'orphan', name: 'Orphan', type: 'expense' as const, parentId: 'does-not-exist' },
    ]);
    const ids = tree.map((n) => n.id).sort();
    expect(ids).toContain('orphan');
  });

  it('raises no error for self-referencing categories', () => {
    const tree = buildCategoryTree([
      { id: 'self', name: 'Self', type: 'expense' as const, parentId: 'self' },
    ]);
    expect(tree.map((n) => n.id)).toEqual(['self']);
    expect(tree[0].children).toEqual([]);
  });

  it('preserves type, color, and icon on nodes', () => {
    const tree = buildCategoryTree([
      { id: 'income', name: 'Income', type: 'income' as const, color: '#22c55e', icon: 'briefcase' },
      { id: 'salary', name: 'Salary', type: 'income' as const, parentId: 'income' },
    ]);
    expect(tree[0].type).toBe('income');
    expect(tree[0].color).toBe('#22c55e');
    expect(tree[0].icon).toBe('briefcase');
    expect(tree[0].children[0].id).toBe('salary');
  });

  it('returns empty array for empty input', () => {
    expect(buildCategoryTree([])).toEqual([]);
  });
});