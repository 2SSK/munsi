# ADR-001: Feature-Driven Architecture

## Status

**Accepted**

## Context

### Current State
The Munsi application currently uses a monolithic architecture where all code is organized by technical layer (components, screens, hooks) rather than by feature. This structure has led to:

- **Tight coupling** between unrelated features
- **Unclear boundaries** making it difficult to understand feature scope
- **Testing difficulties** due to interdependencies
- **Scalability issues** as the codebase grows
- **Onboarding friction** for new developers

### Goals
1. Improve code organization and maintainability
2. Enable independent feature development
3. Facilitate testing and debugging
4. Support team scaling and parallel development
5. Create clear module boundaries

### Constraints
- Must maintain existing functionality during migration
- Cannot break current user experience
- Must work with Expo Router file-based navigation
- Must support TypeScript throughout

## Decision

We will adopt a **Feature-Driven Architecture** where code is organized by feature rather than by technical layer.

### Key Principles

1. **Feature-First Organization**: All code related to a feature lives in a single directory
2. **Explicit Public API**: Each feature exports only what should be public via `index.ts`
3. **Dependency Rule**: Features can depend on `core` but features should not depend on each other
4. **Co-location**: Tests, types, and documentation live with the feature code

### Directory Structure

```
src/
├── core/                    # Shared infrastructure
│   ├── database/
│   ├── navigation/
│   ├── theme/
│   ├── utils/
│   └── types/
├── features/               # Feature modules
│   ├── auth/
│   ├── business/
│   ├── people/
│   ├── transactions/
│   ├── settings/
│   └── analytics/
├── components/            # Shared UI components
│   └── ui/
├── app/                   # Expo Router entry points
└── assets/
```

### Feature Module Structure

Each feature follows a consistent structure:

```
features/[feature-name]/
├── api/                   # External API integration (if any)
├── components/            # Feature-specific components
├── hooks/                 # Feature-specific hooks
├── screens/               # Feature screens
├── services/              # Business logic & repositories
├── store/                 # State management
├── types/                 # Feature-specific types
├── utils/                 # Feature utilities
├── __tests__/             # Tests
├── index.ts               # Public API exports
└── README.md              # Feature documentation
```

## Consequences

### Positive

- **Clear Boundaries**: Each feature is self-contained with explicit dependencies
- **Easier Testing**: Features can be tested in isolation
- **Parallel Development**: Teams can work on different features simultaneously
- **Code Discovery**: Developers can find all related code in one location
- **Scalability**: New features follow a clear pattern
- **Maintainability**: Changes to a feature are localized

### Negative

- **Initial Migration Effort**: Significant refactoring required to reorganize existing code
- **Learning Curve**: Team needs to learn new patterns and conventions
- **Duplication Risk**: Utility functions might be duplicated across features
- **Navigation Complexity**: Expo Router requires careful configuration with feature structure

### Neutral

- **Bundle Size**: No significant impact on bundle size
- **Performance**: No direct performance impact

## Alternatives Considered

### Option 1: Keep Monolithic Structure

**Description**: Continue with current layer-based organization

**Pros:**
- No migration effort
- Team familiarity

**Cons:**
- Scalability issues persist
- Technical debt accumulates
- Onboarding remains difficult

**Decision**: Rejected - doesn't address core problems

### Option 2: Micro-Frontend Architecture

**Description**: Split features into separate packages or repositories

**Pros:**
- Maximum isolation
- Independent deployment

**Cons:**
- Overkill for mobile app
- Complex build process
- Expo/React Native limitations

**Decision**: Rejected - too complex for current needs

### Option 3: Domain-Driven Design (DDD)

**Description**: Full DDD implementation with bounded contexts, aggregates, etc.

**Pros:**
- Very structured approach
- Industry best practice

**Cons:**
- Steep learning curve
- Over-engineering for current scale
- Team not familiar with DDD

**Decision**: Rejected - too heavy for current team and project size

## Implementation Details

### Migration Strategy

1. **Phase 1**: Set up new directory structure alongside existing code
2. **Phase 2**: Move features one at a time, starting with simplest
3. **Phase 3**: Update imports and references
4. **Phase 4**: Remove old structure

### Feature Dependencies

```typescript
// Allowed: Feature imports from core
import { database } from '@/core/database';

// Allowed: Feature imports shared components
import { Button } from '@/components/ui';

// NOT Allowed: Feature imports from another feature
// ❌ import { useBusiness } from '@/features/business';

// Use composition instead
// ✅ Pass data via props
interface PeopleScreenProps {
  selectedBusinessId?: string;
}
```

### Public API Pattern

```typescript
// features/business/index.ts
// Only export what other parts of the app need

// Screens
export { BusinessListScreen } from './screens/BusinessListScreen';
export { BusinessDetailScreen } from './screens/BusinessDetailScreen';

// Types
export type { Business, CreateBusinessDTO } from './types/business.types';

// Hooks
export { useBusinessList } from './hooks/useBusinessList';

// NOT exported:
// - Internal components
// - Repository implementations
// - Internal utilities
```

### Code Generation

Created CLI tool for generating new features:

```bash
npm run generate:feature business
```

This creates the feature structure with boilerplate code.

## Dependencies

- [ADR-002: State Management](./002-state-management.md)
- [ADR-003: Data Layer](./003-data-layer.md)

## References

- [Feature-Driven Development](https://feature-sliced.design/)
- [React Folder Structure](https://reactjs.org/docs/faq-structure.html)
- [Expo Router Documentation](https://docs.expo.dev/router/introduction/)

## Notes

- Feature boundaries should be revisited as the application grows
- Consider feature flags for gradual rollouts
- Document cross-feature communication patterns

## Approval

| Role | Name | Date | Status |
|------|------|------|--------|
| Author | [Tech Lead] | 2026-02-16 | ✅ |
| Tech Lead | [Name] | 2026-02-16 | ✅ |
| Architect | [Name] | 2026-02-17 | ✅ |

---

**Last Updated:** 2026-02-16
**Tags:** #architecture #feature-driven #organization #refactoring
