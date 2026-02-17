# Feature-Driven Migration Checklist

Use this checklist to track progress through each phase. Check off items as you complete them.

---

## Phase 0: Pre-Migration Foundation

### Git Setup
- [ ] Create migration branch: `feature/architecture-migration`
- [ ] Push branch to remote
- [ ] Create baseline tag: `v1.0-pre-migration`
- [ ] Create backup branch: `archive/pre-migration-backup`
- [ ] Verify all team members can see branches

### Documentation
- [ ] Document current functionality
- [ ] List all current screens
- [ ] List all current components
- [ ] Map data flow
- [ ] Note current state management

### Tooling
- [ ] Install `babel-plugin-module-resolver`
- [ ] Install `zustand` (for Phase 4)
- [ ] Verify Node.js version (18+)
- [ ] Test app launches successfully
- [ ] Create `docs/FUNCTIONALITY-MAP.md`

### Verification
- [ ] Run: `node scripts/verify-migration.js pre-migration`
- [ ] All checks pass
- [ ] App builds successfully
- [ ] No existing TypeScript errors

**Phase 0 Complete: ☐**

---

## Phase 1: Foundation & Tooling (Days 1-5)

### Directory Structure
- [ ] Create `src/features/business/{api,components,hooks,stores,types,utils}`
- [ ] Create `src/features/people/{api,components,hooks,stores,types,utils}`
- [ ] Create `src/features/settings/{api,components,hooks,stores,types,utils}`
- [ ] Create `src/shared/{ui,hooks,utils,types}`
- [ ] Create `src/services/{api,storage,analytics}`
- [ ] Create `src/providers`
- [ ] Create `src/config`

### TypeScript Configuration
- [ ] Update `tsconfig.json` with path aliases
- [ ] Verify `@/*` alias works
- [ ] Verify `@features/*` alias works
- [ ] Verify `@shared/*` alias works
- [ ] Verify `@services/*` alias works
- [ ] Verify `@providers/*` alias works
- [ ] Verify `@config/*` alias works

### Babel Configuration
- [ ] Update `babel.config.js`
- [ ] Add `module-resolver` plugin
- [ ] Configure all aliases
- [ ] Test with `npx expo start --clear`

### Configuration Layer
- [ ] Create `src/config/environment.ts`
- [ ] Create `src/config/migration.ts`
- [ ] Create `src/config/index.ts`
- [ ] Update `app.json` with env vars

### Services Layer
- [ ] Create `src/services/api/client.ts`
- [ ] Create `src/services/storage/asyncStorage.ts`
- [ ] Create `src/services/index.ts`

### Providers Layer
- [ ] Create `src/providers/ThemeProvider.tsx`
- [ ] Create `src/providers/index.tsx`
- [ ] Update `src/app/_layout.tsx` to use Providers

### Feature Types
- [ ] Create `src/features/business/types/index.ts`
- [ ] Create `src/features/people/types/index.ts`
- [ ] Create `src/features/settings/types/index.ts`

### Migration Safety
- [ ] Keep original files (copy, don't move initially)
- [ ] Create `.backup` versions of modified files
- [ ] Document all changes in commit messages
- [ ] Test after each major change

### Verification
- [ ] Run: `node scripts/verify-migration.js foundation`
- [ ] TypeScript compiles: `npx tsc --noEmit`
- [ ] App launches without errors
- [ ] Theme switching works
- [ ] All tabs accessible

**Phase 1 Complete: ☐**

---

## Phase 2: Shared Layer Migration (Days 6-10)

### UI Primitives
- [ ] Copy `src/components/ui/*` to `src/shared/ui/`
- [ ] Create `src/shared/ui/index.ts` barrel
- [ ] Update imports in `src/shared/ui/*.tsx` to use `@shared/utils`
- [ ] Test all UI components render

### Shared Utilities
- [ ] Create `src/shared/utils/cn.ts`
- [ ] Create `src/shared/utils/formatters.ts`
- [ ] Create `src/shared/utils/validators.ts`
- [ ] Create `src/shared/utils/index.ts`
- [ ] Copy utils from `src/lib/`

### Shared Types
- [ ] Create `src/shared/types/index.ts`
- [ ] Define global types
- [ ] Export from `src/types/index.ts` (for compatibility)

### Shared Hooks
- [ ] Create `src/shared/hooks/useAsync.ts`
- [ ] Create `src/shared/hooks/useDebounce.ts`
- [ ] Create `src/shared/hooks/useLocalStorage.ts`
- [ ] Create `src/shared/hooks/index.ts`

### Theme System
- [ ] Create `src/shared/theme/index.ts`
- [ ] Copy theme tokens from `src/lib/theme.ts`
- [ ] Mark `src/lib/theme.ts` as deprecated
- [ ] Test theme switching still works

### Mock Data Service
- [ ] Move `src/data/mockData.ts` to `src/services/mock/`
- [ ] Update imports to use feature types
- [ ] Create `src/services/mock/index.ts`
- [ ] Mark old location as deprecated

### Legacy Compatibility
- [ ] Update `src/lib/utils.ts` to re-export from `@shared`
- [ ] Update `src/context/ThemeContext.tsx` to re-export from `@providers`
- [ ] Update `src/types/index.ts` to re-export feature types
- [ ] Test all existing imports still work

### Verification
- [ ] Run: `node scripts/verify-migration.js shared-layer`
- [ ] TypeScript compiles without errors
- [ ] All hooks work correctly
- [ ] No console warnings about deprecated imports
- [ ] App still fully functional

**Phase 2 Complete: ☐**

---

## Phase 3: Business Feature (Pilot) (Days 11-20)

### Types
- [ ] Create `Business` interface
- [ ] Create `Transaction` interface
- [ ] Create `BusinessFilters` interface
- [ ] Create `CreateBusinessInput` interface
- [ ] Create `CreateTransactionInput` interface
- [ ] Create composite types (e.g., `BusinessWithTransactions`)
- [ ] Export all from `src/features/business/types/index.ts`

### API Layer
- [ ] Create `src/features/business/api/businessApi.ts`
- [ ] Implement `list()` method with filters
- [ ] Implement `getById()` method
- [ ] Implement `getWithTransactions()` method
- [ ] Implement `create()` method
- [ ] Implement `addTransaction()` method
- [ ] Add mock data support (USE_MOCK flag)
- [ ] Create `src/features/business/api/index.ts`

### Hooks
- [ ] Create `useBusinesses.ts` hook
- [ ] Create `useBusiness.ts` hook
- [ ] Create `useCreateBusiness.ts` hook
- [ ] Create `useAddTransaction.ts` hook
- [ ] Create `src/features/business/hooks/index.ts`
- [ ] Test hooks with real/mock data

### Components
- [ ] Create `BusinessList.tsx` component
- [ ] Create `AddTransactionSheet.tsx` component
- [ ] Create `src/features/business/components/index.ts`
- [ ] Components use feature hooks (not direct API calls)
- [ ] Components styled with `@shared/ui`

### Utilities
- [ ] Create calculation utilities
- [ ] Create formatting utilities
- [ ] Create sorting utilities
- [ ] Create `src/features/business/utils/index.ts`

### Feature Barrel
- [ ] Update `src/features/business/index.ts`
- [ ] Export all modules (types, api, hooks, components, utils)
- [ ] Test: `import { useBusinesses, BusinessList } from '@/features/business'`

### Screen Integration
- [ ] Update `src/app/(tabs)/business.tsx`
- [ ] Import from `@features/business`
- [ ] Remove old component imports
- [ ] Test full user flow

### Testing
- [ ] Business list displays
- [ ] Search/filter works
- [ ] Add transaction updates balance
- [ ] Navigation to detail works
- [ ] No console errors
- [ ] TypeScript strict mode passes

### Documentation
- [ ] Document Business feature architecture
- [ ] Add JSDoc comments to public APIs
- [ ] Update `docs/ARCHITECTURE.md`

### Verification
- [ ] Run: `node scripts/verify-migration.js business-feature`
- [ ] All Business feature tests pass
- [ ] No regressions in other tabs
- [ ] Performance acceptable

**Phase 3 Complete: ☐**

---

## Phase 4: Remaining Features (Days 21-30)

### People Feature
- [ ] Create `src/features/people/types/index.ts`
- [ ] Create `src/features/people/api/peopleApi.ts`
- [ ] Create `usePeople.ts` hook
- [ ] Create `usePerson.ts` hook
- [ ] Create `PeopleList.tsx` component
- [ ] Create `src/features/people/index.ts`
- [ ] Update `src/app/(tabs)/people.tsx`
- [ ] Test People feature

### Settings Feature
- [ ] Create `src/features/settings/types/index.ts`
- [ ] Install Zustand if not done
- [ ] Create `src/features/settings/stores/settingsStore.ts`
- [ ] Create `useSettings.ts` hook
- [ ] Create settings components
- [ ] Create `src/features/settings/index.ts`
- [ ] Update `src/app/(tabs)/settings.tsx`
- [ ] Test Settings feature
- [ ] Verify settings persist

### Settings Sub-pages
- [ ] Update `src/app/setting/accounts.tsx`
- [ ] Update `src/app/setting/backup.tsx`
- [ ] Update `src/app/setting/configuration.tsx`
- [ ] Update `src/app/setting/feedback.tsx`
- [ ] Update `src/app/setting/help.tsx`
- [ ] Update `src/app/setting/passcode.tsx`

### Code Quality
- [ ] All features follow Business feature pattern
- [ ] Consistent naming conventions
- [ ] No duplicate code
- [ ] Proper error handling
- [ ] Loading states implemented

### Testing
- [ ] All tabs functional
- [ ] Navigation between features works
- [ ] Data persists correctly
- [ ] No console errors
- [ ] No warnings

### Verification
- [ ] Run: `node scripts/verify-migration.js all-features`
- [ ] TypeScript compiles
- [ ] All screens work
- [ ] No broken imports

**Phase 4 Complete: ☐**

---

## Phase 5: Cleanup & Optimization (Days 31-35)

### Remove Legacy Files
- [ ] Mark `src/lib/utils.ts` as deprecated
- [ ] Mark `src/lib/theme.ts` as deprecated
- [ ] Mark `src/context/ThemeContext.tsx` as deprecated
- [ ] Mark `src/data/mockData.ts` as deprecated
- [ ] Remove empty directories
- [ ] Update `.gitignore` for backups

### Import Cleanup
- [ ] Find all old-style imports
- [ ] Update to new path aliases
- [ ] Remove unused imports
- [ ] Organize imports (automated if possible)

### Configuration Cleanup
- [ ] Update `tsconfig.json` (remove unused paths)
- [ ] Clean up `babel.config.js`
- [ ] Update `package.json` scripts
- [ ] Remove unused dependencies

### Documentation
- [ ] Update `README.md`
- [ ] Update `docs/ARCHITECTURE.md`
- [ ] Create `docs/FEATURE-GUIDE.md`
- [ ] Document new patterns

### Performance
- [ ] Check bundle size
- [ ] Verify startup time
- [ ] Test on low-end device
- [ ] Profile if needed

### Final Verification
- [ ] Run: `node scripts/verify-migration.js complete`
- [ ] All automated checks pass
- [ ] Manual QA complete
- [ ] Team review approved

### Deployment Prep
- [ ] Create final tag: `v2.0-feature-driven`
- [ ] Write release notes
- [ ] Update changelog
- [ ] Merge to main branch
- [ ] Deploy to staging
- [ ] Deploy to production

**Phase 5 Complete: ☐**

---

## Post-Migration

### Monitoring
- [ ] Monitor error rates
- [ ] Check performance metrics
- [ ] Gather user feedback
- [ ] Document any issues

### Knowledge Transfer
- [ ] Team presentation on new architecture
- [ ] Update onboarding docs
- [ ] Create architecture decision records
- [ ] Schedule code review session

### Continuous Improvement
- [ ] Set up lint rules for architecture
- [ ] Add architecture tests
- [ ] Create feature template
- [ ] Document best practices

---

## Summary

| Phase | Status | Date Complete | Notes |
|-------|--------|---------------|-------|
| 0 | ☐ | | |
| 1 | ☐ | | |
| 2 | ☐ | | |
| 3 | ☐ | | |
| 4 | ☐ | | |
| 5 | ☐ | | |

**Overall Migration Complete: ☐**

---

## Quick Reference

### Verification Commands
```bash
# After each phase
node scripts/verify-migration.js [phase-name]

# TypeScript check
npx tsc --noEmit

# Start app
npx expo start --clear
```

### Emergency Contacts
- Architecture Questions: [Team Lead]
- Build Issues: [DevOps]
- Testing: [QA Lead]

### Resources
- Full Roadmap: `docs/FEATURE-DRIVEN-MIGRATION-ROADMAP.md`
- Quick Start: `docs/MIGRATION-QUICK-START.md`
- Architecture: `docs/ARCHITECTURE.md`
