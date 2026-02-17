# Migration Quick Start Guide

## Prerequisites
- Node.js 18+
- Git
- React Native development environment

## Before You Start

### 1. Create Backup
```bash
git checkout -b feature/architecture-migration
git tag -a v1.0-pre-migration -m "Baseline before feature-driven migration"
git push origin feature/architecture-migration
git push origin v1.0-pre-migration
```

### 2. Install Dependencies
```bash
npm install --save-dev babel-plugin-module-resolver
npm install zustand  # For Phase 4 settings store
```

---

## Phase 1: Foundation (Day 1-5)

### Quick Commands
```bash
# Create all directories
mkdir -p src/{features/{business,people,settings}/{api,components,hooks,stores,types,utils},shared/{ui,hooks,utils,types},services/{api,storage,analytics},providers,config}

# Verify structure
tree -L 3 src/
```

### Key Files to Update

**1. Update `tsconfig.json`:**
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@features/*": ["./src/features/*"],
      "@features/business/*": ["./src/features/business/*"],
      "@features/people/*": ["./src/features/people/*"],
      "@features/settings/*": ["./src/features/settings/*"],
      "@shared/*": ["./src/shared/*"],
      "@services/*": ["./src/services/*"],
      "@providers/*": ["./src/providers/*"],
      "@config/*": ["./src/config/*"]
    }
  }
}
```

**2. Update `babel.config.js`:**
```javascript
module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'nativewind/babel',
      [
        'module-resolver',
        {
          root: ['./src'],
          alias: {
            '@': './src',
            '@features': './src/features',
            '@features/business': './src/features/business',
            '@features/people': './src/features/people',
            '@features/settings': './src/features/settings',
            '@shared': './src/shared',
            '@services': './src/services',
            '@providers': './src/providers',
            '@config': './src/config',
          },
        },
      ],
      'react-native-reanimated/plugin',
    ],
  };
};
```

**3. Create `src/config/environment.ts`:**
```typescript
export const config = {
  API_URL: process.env.API_URL || 'http://localhost:3000/api',
  ENV: process.env.NODE_ENV || 'development',
};
```

**4. Update `src/app/_layout.tsx`:**
```typescript
import { Providers } from '@/providers';

export default function RootLayout() {
  return (
    <Providers>
      <Stack>
        {/* routes */}
      </Stack>
    </Providers>
  );
}
```

### Verification
```bash
node scripts/verify-migration.js foundation
```

---

## Phase 2: Shared Layer (Day 6-10)

### Quick Commands
```bash
# Copy UI primitives
cp -r src/components/ui/* src/shared/ui/

# Create utility files
touch src/shared/utils/{cn,formatters,validators}.ts
```

### Key Files to Create

**1. Move theme utilities:**
```bash
# Create new file
mv src/lib/theme.ts src/shared/theme/index.ts

# Mark old as deprecated
echo '// @deprecated Use @shared/theme' > src/lib/theme.ts
echo 'export * from "@/shared/theme";' >> src/lib/theme.ts
```

**2. Create shared hooks:**
```bash
# See full implementation in roadmap
cat > src/shared/hooks/useAsync.ts << 'HOOK'
// ... hook implementation
HOOK
```

**3. Update exports:**
```typescript
// src/shared/hooks/index.ts
export { useAsync } from './useAsync';
export { useDebounce } from './useDebounce';
export { useLocalStorage } from './useLocalStorage';
```

### Verification
```bash
node scripts/verify-migration.js shared-layer
```

---

## Phase 3: Business Feature (Day 11-20)

### Quick Commands
```bash
# Use automation script
./scripts/migrate-phase.sh 3
```

### Manual Steps

**1. Create types:**
```typescript
// src/features/business/types/index.ts
export interface Business {
  id: string;
  name: string;
  type: 'customer' | 'vendor';
  balance: number;
  // ...
}
```

**2. Create API:**
```typescript
// src/features/business/api/businessApi.ts
export const businessApi = {
  async list(filters?: BusinessFilters) { /* ... */ },
  async getById(id: string) { /* ... */ },
  async create(data: CreateBusinessInput) { /* ... */ },
};
```

**3. Create hooks:**
```typescript
// src/features/business/hooks/useBusinesses.ts
export function useBusinesses(filters?: BusinessFilters) {
  // Implementation
}
```

**4. Update screen:**
```typescript
// src/app/(tabs)/business.tsx
import { BusinessList } from '@/features/business';

export default function BusinessScreen() {
  return <BusinessList onSelectBusiness={handleSelect} />;
}
```

### Verification
```bash
node scripts/verify-migration.js business-feature
```

---

## Phase 4: Remaining Features (Day 21-30)

### Quick Commands
```bash
# Automate People and Settings
./scripts/migrate-phase.sh 4
```

### Pattern to Follow

For each feature, create:
1. `types/index.ts` - Domain types
2. `api/featureApi.ts` - API layer
3. `hooks/useFeature.ts` - Data fetching hooks
4. `components/` - UI components
5. `index.ts` - Barrel export

### Update Screens

Update these files to use new imports:
- `src/app/(tabs)/people.tsx`
- `src/app/(tabs)/settings.tsx`

### Verification
```bash
node scripts/verify-migration.js all-features
```

---

## Phase 5: Cleanup (Day 31-35)

### Quick Commands

```bash
# Mark deprecated files
echo '// @deprecated' >> src/lib/utils.ts
echo '// @deprecated' >> src/context/ThemeContext.tsx
echo '// @deprecated' >> src/data/mockData.ts

# Remove if confirmed safe
# rm -rf src/lib src/context src/data

# Final verification
node scripts/verify-migration.js complete
```

---

## Daily Workflow

### Morning
```bash
# 1. Pull latest changes
git pull origin feature/architecture-migration

# 2. Run verification
node scripts/verify-migration.js [current-phase]

# 3. Clear metro cache
npx expo start --clear
```

### During Development
```bash
# Check TypeScript
npx tsc --noEmit

# Run on device
npx expo start
```

### End of Day
```bash
# 1. Commit progress
git add .
git commit -m "feat(migration): Phase X progress"

# 2. Push to remote
git push origin feature/architecture-migration

# 3. Verify remote
node scripts/verify-migration.js [current-phase]
```

---

## Troubleshooting

### Path Aliases Not Working
```bash
# 1. Clear all caches
npx expo start --clear
rm -rf node_modules/.cache

# 2. Check babel.config.js syntax
node -e "require('./babel.config.js')"

# 3. Verify tsconfig paths
npx tsc --showConfig
```

### Import Errors
```bash
# Check for circular dependencies
npx madge --circular src/

# List all imports of a file
grep -r "from.*business" src/ --include="*.ts" --include="*.tsx"
```

### TypeScript Errors
```bash
# See detailed errors
npx tsc --noEmit --pretty

# Check specific file
npx tsc --noEmit src/features/business/index.ts
```

---

## Emergency Rollback

### Soft Rollback (Single File)
```bash
# Restore from git
git checkout archive/pre-migration-backup -- src/app/_layout.tsx
```

### Hard Rollback (Full Reset)
```bash
# Create rollback branch
git checkout -b rollback/emergency
git checkout v1.0-pre-migration

# Or reset migration branch
git checkout feature/architecture-migration
git reset --hard v1.0-pre-migration
```

---

## Success Criteria

Check these before declaring complete:

- [ ] All screens functional
- [ ] No console errors
- [ ] TypeScript strict mode passes
- [ ] Navigation works
- [ ] Data persists
- [ ] Theme switching works
- [ ] No import cycles
- [ ] Bundle size < 10MB
- [ ] Build time < 30s

---

## Resources

- **Full Roadmap**: `docs/FEATURE-DRIVEN-MIGRATION-ROADMAP.md`
- **Verification Script**: `scripts/verify-migration.js`
- **Automation Script**: `scripts/migrate-phase.sh`
- **Architecture Docs**: `docs/ARCHITECTURE.md`

---

## Support

If stuck on a phase:
1. Review full roadmap for detailed implementation
2. Check verification script output
3. Compare with working Business feature (Phase 3)
4. Create minimal reproduction case
5. Tag team lead for architecture review
