import { readFileSync } from 'fs';
import { join } from 'path';
import { CATEGORY_ICON_COMPONENTS } from '../categoryIcons';

const sql = readFileSync(
  join(process.cwd(), 'supabase/migrations/021_more_default_categories.sql'),
  'utf8'
);
// ('<id>', NULL, <parent>, '<name>', '<type>', '<icon>', '<color>', <position>)
const rows = [
  ...sql.matchAll(/\('([0-9a-f-]{36})', NULL, (NULL|'[0-9a-f-]{36}'), '([^']+)', '(\w+)', '([\w-]+)', '(#[0-9a-f]{6})', (\d+)\)/g),
].map(([, id, parent, name, type, icon]) => ({ id, parent, name, type, icon }));

describe('021 default categories', () => {
  it('seeds 6 parents and 58 subcategories with unique ids and names', () => {
    expect(rows.filter((r) => r.parent === 'NULL')).toHaveLength(6);
    expect(rows).toHaveLength(64);
    expect(new Set(rows.map((r) => r.id)).size).toBe(64);
    expect(new Set(rows.map((r) => r.name)).size).toBe(64);
  });

  it('only uses icons the app can resolve', () => {
    expect(rows.filter((r) => !(r.icon in CATEGORY_ICON_COMPONENTS))).toEqual([]);
  });
});
