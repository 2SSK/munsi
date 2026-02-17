# Munsi Documentation Index

Complete documentation and tracking system for the Munsi React Native Expo refactoring project.

## Quick Navigation

| Need | Document |
|------|----------|
| **Get started quickly** | [Quick Start Guide](./onboarding/quickstart.md) |
| **Understand architecture** | [Architecture Overview](./architecture/overview.md) |
| **Track project progress** | [Master Todo List](./tracking/master-todo.md) |
| **Create a new feature** | [Feature Module Template](./templates/feature-module/README.md) |
| **Debug an issue** | [Troubleshooting Guide](./onboarding/troubleshooting.md) |
| **Review a decision** | [Architecture Decision Records](./architecture/decisions/) |

---

## Documentation Structure

### 1. Project Documentation

| Document | Description | Status |
|----------|-------------|--------|
| [README.md](./README.md) | Documentation index and overview | ✅ Complete |
| [DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md) | This file - navigation hub | ✅ Complete |

### 2. Architecture Documentation

| Document | Description | Status |
|----------|-------------|--------|
| [architecture/overview.md](./architecture/overview.md) | High-level architecture overview | ✅ Complete |
| [architecture/decisions/TEMPLATE.md](./architecture/decisions/TEMPLATE.md) | ADR template | ✅ Complete |
| [architecture/decisions/001-feature-driven-architecture.md](./architecture/decisions/001-feature-driven-architecture.md) | Why feature-driven architecture | ✅ Complete |
| [architecture/decisions/002-state-management.md](./architecture/decisions/002-state-management.md) | State management strategy | ✅ Complete |
| [architecture/decisions/003-data-layer.md](./architecture/decisions/003-data-layer.md) | Data layer architecture | ✅ Complete |

### 3. Implementation Tracking

| Document | Description | Status |
|----------|-------------|--------|
| [tracking/master-todo.md](./tracking/master-todo.md) | Master implementation list | ✅ Complete |
| [tracking/phase-1-todo.md](./tracking/phase-1-todo.md) | Phase 1 detailed tasks | ✅ Complete |
| [tracking/progress.md](./tracking/progress.md) | Progress dashboard | ✅ Complete |

### 4. Developer Onboarding

| Document | Description | Status |
|----------|-------------|--------|
| [onboarding/quickstart.md](./onboarding/quickstart.md) | 5-minute quick start | ✅ Complete |
| [onboarding/architecture-guide.md](./onboarding/architecture-guide.md) | Deep dive into architecture | ✅ Complete |
| [onboarding/feature-workflow.md](./onboarding/feature-workflow.md) | Feature development workflow | ✅ Complete |
| [onboarding/troubleshooting.md](./onboarding/troubleshooting.md) | Common issues & solutions | ✅ Complete |

### 5. Migration Documentation

| Document | Description | Status |
|----------|-------------|--------|
| [migration/pre-migration-checklist.md](./migration/pre-migration-checklist.md) | Pre-migration requirements | ✅ Complete |
| [migration/phase-1-checklist.md](./migration/phase-1-checklist.md) | Phase 1 migration steps | ✅ Complete |
| [migration/post-migration-validation.md](./migration/post-migration-validation.md) | Post-migration validation | ✅ Complete |

### 6. Code Templates

| Template | Description | Status |
|----------|-------------|--------|
| [templates/feature-module/](./templates/feature-module/README.md) | Complete feature module template | ✅ Complete |
| [templates/component/](./templates/component/README.md) | UI component templates | ✅ Complete |
| [templates/screen/](./templates/screen/README.md) | Screen templates | ✅ Complete |
| [templates/service/](./templates/service/README.md) | Service & repository templates | ✅ Complete |

---

## Project Overview

### Current Status

```
Phase 1: Foundation    ████████████████░░░░░░░░  60% Complete
Phase 2: Data Layer    ░░░░░░░░░░░░░░░░░░░░░░░░   0% Complete
Phase 3: Migration     ░░░░░░░░░░░░░░░░░░░░░░░░   0% Complete
Phase 4: Polish        ░░░░░░░░░░░░░░░░░░░░░░░░   0% Complete
```

**Overall Progress**: 15.8% (15/95 tasks complete)

### Timeline

| Phase | Start | End | Status |
|-------|-------|-----|--------|
| Phase 1: Foundation | Week 1 | Week 2 | 🟡 In Progress |
| Phase 2: Data Layer | Week 3 | Week 4 | ⏳ Scheduled |
| Phase 3: Feature Migration | Week 5 | Week 8 | ⏳ Scheduled |
| Phase 4: Polish & Launch | Week 9 | Week 10 | ⏳ Scheduled |

---

## Key Decisions

### Architecture Decisions

1. **Feature-Driven Architecture** ([ADR-001](./architecture/decisions/001-feature-driven-architecture.md))
   - Organize code by feature rather than by technical layer
   - Improves maintainability and team scalability

2. **Hybrid State Management** ([ADR-002](./architecture/decisions/002-state-management.md))
   - Zustand for global/feature state
   - TanStack Query for server state
   - React Context for theme/locale

3. **Repository Pattern with SQLite** ([ADR-003](./architecture/decisions/003-data-layer.md))
   - Clean separation between business logic and data access
   - SQLite for local offline-first data

### Technology Stack

- **Framework**: React Native with Expo
- **Navigation**: Expo Router (file-based)
- **Styling**: NativeWind (Tailwind CSS for React Native)
- **State**: Zustand + TanStack Query
- **Database**: SQLite via expo-sqlite
- **Testing**: Jest + React Native Testing Library

---

## Getting Started

### New Team Member?

1. Read [Quick Start Guide](./onboarding/quickstart.md)
2. Review [Architecture Overview](./architecture/overview.md)
3. Study [Feature Workflow](./onboarding/feature-workflow.md)
4. Pick up a task from [Master Todo](./tracking/master-todo.md)

### Creating a New Feature?

1. Review [Feature Module Template](./templates/feature-module/README.md)
2. Follow [Feature Workflow](./onboarding/feature-workflow.md)
3. Use provided code templates
4. Add tests and documentation

### Debugging an Issue?

1. Check [Troubleshooting Guide](./onboarding/troubleshooting.md)
2. Review error logs
3. Search existing issues
4. Ask in #munsi-dev Slack channel

---

## File Locations

### Documentation Root
```
docs/
├── README.md                          # Main documentation index
├── DOCUMENTATION_INDEX.md             # This file
├── architecture/                      # Architecture docs
│   ├── overview.md
│   └── decisions/
├── tracking/                          # Implementation tracking
│   ├── master-todo.md
│   ├── phase-1-todo.md
│   └── progress.md
├── onboarding/                        # Developer onboarding
│   ├── quickstart.md
│   ├── architecture-guide.md
│   ├── feature-workflow.md
│   └── troubleshooting.md
├── migration/                         # Migration docs
│   ├── pre-migration-checklist.md
│   ├── phase-1-checklist.md
│   └── post-migration-validation.md
└── templates/                         # Code templates
    ├── feature-module/
    ├── component/
    ├── screen/
    └── service/
```

---

## Maintenance

### Updating Documentation

1. Keep ADRs updated as decisions change
2. Update tracking files when tasks complete
3. Maintain troubleshooting guide with new issues
4. Review and update templates as patterns evolve

### Documentation Standards

- Use clear, concise language
- Include code examples
- Keep examples copy-paste ready
- Update related documents together
- Add dates to time-sensitive information

---

## Contributing

### Reporting Issues

Found an issue with the documentation?
- Check if it already exists
- Create a detailed report
- Tag with #documentation
- Assign to documentation team

### Suggesting Improvements

Have ideas for better documentation?
- Share in #munsi-dev Slack
- Create a proposal document
- Get feedback from team
- Implement with PR

---

## Resources

### External Documentation

- [Expo Documentation](https://docs.expo.dev/)
- [React Native Documentation](https://reactnative.dev/)
- [Zustand Documentation](https://docs.pmnd.rs/zustand)
- [TanStack Query](https://tanstack.com/query/latest)
- [NativeWind](https://www.nativewind.dev/)

### Team Resources

- **Slack**: #munsi-dev
- **GitHub**: [repository-url]
- **Notion**: [team-wiki-url]
- **Figma**: [design-system-url]

---

## Recent Changes

| Date | Change | Author |
|------|--------|--------|
| 2026-02-16 | Initial documentation structure created | Documentation Team |
| 2026-02-16 | ADRs 001-003 completed | Tech Lead |
| 2026-02-16 | Onboarding docs completed | Documentation Team |
| 2026-02-16 | Migration checklists created | Tech Lead |
| 2026-02-16 | Code templates completed | Documentation Team |

---

## Contact

| Role | Name | Slack | Email |
|------|------|-------|-------|
| Tech Lead | [Name] | @techlead | techlead@example.com |
| Documentation | [Name] | @docs | docs@example.com |
| Product Owner | [Name] | @product | product@example.com |

---

**Documentation Version**: 1.0  
**Last Updated**: 2026-02-16  
**Next Review**: Weekly on Mondays
