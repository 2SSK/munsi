/**
 * resolveCategorySelection tests
 *
 * The Add Expense form stores a single `categoryId` but shows two fields, so
 * these cases pin down how a stored id is split back into parent + child.
 */
import { buildCategoryTree, resolveCategorySelection } from '../index';

describe('resolveCategorySelection', () => {
  const flat = [
    { id: 'food', name: 'Food & Dining', type: 'expense' as const, parentId: null },
    { id: 'groceries', name: 'Groceries', type: 'expense' as const, parentId: 'food' },
    { id: 'restaurants', name: 'Restaurants', type: 'expense' as const, parentId: 'food' },
    { id: 'other', name: 'Other', type: 'expense' as const, parentId: null },
    { id: 'salary', name: 'Salary', type: 'income' as const, parentId: null },
  ];

  const tree = buildCategoryTree(flat);

  it('reports nothing selected for a null id', () => {
    expect(resolveCategorySelection(tree, null)).toEqual({
      parentId: null,
      parentName: null,
      childId: null,
      childName: null,
      hasSubcategories: false,
    });
  });

  it('reports nothing selected for an empty-string id', () => {
    expect(resolveCategorySelection(tree, '').parentId).toBeNull();
  });

  it('reports nothing selected for an id missing from the tree', () => {
    const result = resolveCategorySelection(tree, 'does-not-exist');
    expect(result.parentId).toBeNull();
    expect(result.childId).toBeNull();
  });

  it('surfaces the parent name when a subcategory is selected', () => {
    const result = resolveCategorySelection(tree, 'groceries');
    expect(result.parentId).toBe('food');
    expect(result.parentName).toBe('Food & Dining');
    expect(result.childId).toBe('groceries');
    expect(result.childName).toBe('Groceries');
  });

  it('offers subcategories when a parent with children is selected', () => {
    const result = resolveCategorySelection(tree, 'food');
    expect(result.parentId).toBe('food');
    expect(result.parentName).toBe('Food & Dining');
    expect(result.childId).toBeNull();
    expect(result.childName).toBeNull();
    expect(result.hasSubcategories).toBe(true);
  });

  it('hides subcategories for a parent that has none', () => {
    const result = resolveCategorySelection(tree, 'other');
    expect(result.parentId).toBe('other');
    expect(result.childId).toBeNull();
    expect(result.hasSubcategories).toBe(false);
  });

  it('keeps hasSubcategories true when a child is selected', () => {
    expect(resolveCategorySelection(tree, 'restaurants').hasSubcategories).toBe(true);
  });

  it('resolves across different transaction types independently', () => {
    const income = resolveCategorySelection(buildCategoryTree(flat), 'salary');
    expect(income.parentName).toBe('Salary');
    expect(income.hasSubcategories).toBe(false);
  });
});
