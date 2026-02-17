# Munsi App - Feature-Driven Architecture Migration

This document provides a high-level overview of the migration from a flat folder structure to a production-grade feature-driven architecture.

## Quick Links

- 📋 **Full Roadmap**: [docs/FEATURE-DRIVEN-MIGRATION-ROADMAP.md](docs/FEATURE-DRIVEN-MIGRATION-ROADMAP.md)
- 🚀 **Quick Start**: [docs/MIGRATION-QUICK-START.md](docs/MIGRATION-QUICK-START.md)
- ✅ **Checklist**: [docs/MIGRATION-CHECKLIST.md](docs/MIGRATION-CHECKLIST.md)
- 🏗️ **Architecture**: [docs/ARCHITECTURE-VISUAL.md](docs/ARCHITECTURE-VISUAL.md)

## Migration Status

| Phase | Status | Progress | Duration |
|-------|--------|----------|----------|
| 0 | ✅ Complete | 100% | 3-5 days |
| 1 | 🟡 In Progress | 80% | 5-7 days |
| 2 | ⚪ Not Started | 0% | 5-7 days |
| 3 | ⚪ Not Started | 0% | 10-14 days |
| 4 | ⚪ Not Started | 0% | 10-14 days |
| 5 | ⚪ Not Started | 0% | 5-7 days |

**Overall Progress: ~27%**

## Current Structure

```
src/
├── app/                    # Expo Router (file-based routing)
├── assets/                 # Fonts, images
├── components/             # UI components (flat structure)
│   ├── ui/                # 26 shadcn/ui primitives
│   ├── personal/          # Personal-specific
│   └── settings/          # Settings-specific
├── context/               # ThemeContext
├── data/                  # Mock data
├── lib/                   # Utilities
└── types/                 # Global types
```

## Target Structure

```
src/
├── app/                   # Thin route wrappers only
├── features/              # Self-contained domain modules
│   ├── business/         # Business feature
│   ├── people/           # People feature
│   └── settings/         # Settings feature
├── shared/               # Cross-cutting concerns
│   ├── ui/              # Design system primitives
│   ├── hooks/           # Global hooks
│   ├── utils/           # Utilities
│   └── types/           # Global types
├── services/             # API layer
│   ├── api/             # API client
│   ├── storage/         # Storage abstraction
│   └── mock/            # Mock data
├── providers/            # Global context providers
└── config/               # Environment configuration
```

## Quick Commands

```bash
# Verify current phase
node scripts/verify-migration.js [phase]

# Automate phase creation
./scripts/migrate-phase.sh [1|2|3|4|all]

# TypeScript check
npx tsc --noEmit

# Start development
npx expo start --clear
```

## Migration Phases

### Phase 0: Pre-Migration Foundation ✅
- [x] Git backup strategy
- [x] Baseline documentation
- [x] Verification scripts
- [x] Migration configuration

### Phase 1: Foundation & Tooling 🟡
- [x] Directory structure
- [x] Path aliases (tsconfig)
- [x] Babel configuration
- [x] Providers setup
- [ ] Service layer
- [ ] Feature type definitions

### Phase 2: Shared Layer Migration
- Move UI primitives to `shared/ui/`
- Create shared hooks
- Migrate utilities
- Set up mock services

### Phase 3: Business Feature (Pilot)
- Complete Business feature implementation
- API layer with mock data
- Custom hooks for data fetching
- UI components
- Prove the architecture pattern

### Phase 4: Remaining Features
- Migrate People feature
- Migrate Settings feature
- Feature parity achieved

### Phase 5: Cleanup & Optimization
- Remove legacy files
- Optimize imports
- Update documentation
- Deploy

## Architecture Principles

1. **Feature Cohesion**: All code for a feature lives in one place
2. **Dependency Rule**: Features can depend on shared, never on other features
3. **Explicit Interfaces**: Clear contracts between layers
4. **Testability**: Each feature is independently testable
5. **Scalability**: New features don't affect existing ones

## Import Rules

```
✅ Valid:
  import { Button } from '@/shared/ui';
  import { useBusinesses } from '@/features/business';
  import { storage } from '@/services/storage';

❌ Invalid:
  import { usePeople } from '@/features/people'; // Inside business feature
  import { BusinessList } from '@/features/business'; // Inside shared/
```

## Getting Started

### For New Team Members

1. **Read the Quick Start**: [docs/MIGRATION-QUICK-START.md](docs/MIGRATION-QUICK-START.md)
2. **Understand the Architecture**: [docs/ARCHITECTURE-VISUAL.md](docs/ARCHITECTURE-VISUAL.md)
3. **Follow the Checklist**: [docs/MIGRATION-CHECKLIST.md](docs/MIGRATION-CHECKLIST.md)
4. **Run Verification**: `node scripts/verify-migration.js`

### For Migration Work

1. **Checkout migration branch**:
   ```bash
   git checkout feature/architecture-migration
   ```

2. **Check current status**:
   ```bash
   node scripts/verify-migration.js
   ```

3. **Work on assigned phase** (see roadmap for details)

4. **Verify before committing**:
   ```bash
   npx tsc --noEmit
   node scripts/verify-migration.js [phase]
   ```

5. **Commit with descriptive message**:
   ```bash
   git commit -m "feat(migration): Phase X - [description]"
   ```

## Common Issues

### Path Aliases Not Working
```bash
# Clear all caches
npx expo start --clear
rm -rf node_modules/.cache
watchman watch-del-all
```

### TypeScript Errors
```bash
# See all errors
npx tsc --noEmit --pretty

# Check specific file
npx tsc --noEmit src/features/business/index.ts
```

### Import Cycles
```bash
# Detect cycles
npx madge --circular src/
```

## Testing

```bash
# Run all tests
npm test

# Run with coverage
npm test -- --coverage

# Watch mode
npm test -- --watch
```

## Resources

- **Expo Router**: https://docs.expo.dev/router/introduction/
- **React Native**: https://reactnative.dev/
- **Zustand**: https://github.com/pmndrs/zustand
- **Feature-Driven Architecture**: See docs/

## Team

- **Architecture Lead**: [Name]
- **Mobile Lead**: [Name]
- **QA**: [Name]
- **Timeline**: 8 weeks

## Questions?

- Check the full roadmap: [docs/FEATURE-DRIVEN-MIGRATION-ROADMAP.md](docs/FEATURE-DRIVEN-MIGRATION-ROADMAP.md)
- Review the checklist: [docs/MIGRATION-CHECKLIST.md](docs/MIGRATION-CHECKLIST.md)
- Ask in #mobile-dev Slack channel

---

**Last Updated**: 2024
**Status**: In Progress (Phase 1)
**Next Milestone**: Complete Phase 2
