# ADR-003: Data Layer Architecture

## Status

**Accepted**

## Context

### Current State
The application currently uses mock data (`src/data/mockData.ts`) and lacks a proper data persistence layer. We need to implement a robust data layer for a production-ready SaaS application.

### Goals
1. Reliable local data persistence
2. Clean separation of concerns
3. Easy to test and mock
4. Support for data migrations
5. Query optimization
6. Offline support capability

### Constraints
- Must work offline (no cloud dependency required)
- Must support complex queries
- Must be performant on mobile devices
- Must support data export/backup
- TypeScript support required

## Decision

We will implement a **Repository Pattern** with **SQLite** as the underlying storage engine.

### Architecture Layers

```
UI Components
    ↓
Hooks (Business Logic)
    ↓
Services (Use Cases)
    ↓
Repository (Data Access)
    ↓
Data Source (SQLite)
```

### Key Components

1. **Repository Pattern**: Abstract data access behind interfaces
2. **SQLite**: Local relational database
3. **Migrations**: Version-controlled schema changes
4. **DTOs**: Data transfer objects for type safety
5. **Entity Mapping**: Transform database rows to domain entities

## Consequences

### Positive

- **Testability**: Repository interfaces can be easily mocked
- **Flexibility**: Can swap SQLite for another storage without changing business logic
- **Type Safety**: Full TypeScript support with DTOs
- **Performance**: SQLite is fast and battle-tested
- **Offline-First**: Works completely offline
- **Data Integrity**: ACID transactions

### Negative

- **Complexity**: More abstraction layers than direct storage access
- **Learning Curve**: Team needs to understand repository pattern
- **Boilerplate**: Requires writing repository interfaces and implementations

### Neutral

- **Bundle Size**: SQLite is included in Expo SDK

## Alternatives Considered

### Option 1: AsyncStorage (Key-Value)

**Description**: Simple key-value storage

**Pros:**
- Very simple API
- No schema needed
- Built into React Native

**Cons:**
- Not suitable for relational data
- No query capabilities
- Performance issues with large datasets

**Decision**: Rejected - doesn't support our data relationships

### Option 2: Realm

**Description**: Mobile-first database

**Pros:**
- Excellent performance
- Object-oriented API
- Reactive queries

**Cons:**
- Large bundle size
- Complex setup
- Licensing considerations
- Team unfamiliarity

**Decision**: Rejected - too complex, licensing concerns

### Option 3: WatermelonDB

**Description**: Optimized for React Native

**Pros:**
- Built for React Native
- Good performance
- Synchronization support

**Cons:**
- Complex setup
- Overkill for current needs
- Smaller community

**Decision**: Rejected - unnecessary complexity

### Option 4: Direct SQLite (No Repository)

**Description**: Use SQLite directly without abstraction

**Pros:**
- Less code
- No abstraction overhead
- Direct control

**Cons:**
- Hard to test
- Tight coupling to SQLite
- No clear boundaries

**Decision**: Rejected - violates clean architecture principles

## Implementation Details

### Repository Interface

```typescript
// core/database/repository.interface.ts
export interface Repository<T, CreateDTO, UpdateDTO> {
  getAll(): Promise<T[]>;
  getById(id: string): Promise<T | null>;
  create(data: CreateDTO): Promise<T>;
  update(id: string, data: UpdateDTO): Promise<T>;
  delete(id: string): Promise<void>;
  findBy(query: Partial<T>): Promise<T[]>;
}

// features/business/services/business.repository.ts
export interface BusinessRepository extends Repository<
  Business,
  CreateBusinessDTO,
  UpdateBusinessDTO
> {
  getByPersonId(personId: string): Promise<Business[]>;
  search(query: string): Promise<Business[]>;
}
```

### SQLite Implementation

```typescript
// core/database/sqlite/database.ts
import * as SQLite from 'expo-sqlite';

class Database {
  private db: SQLite.SQLiteDatabase | null = null;
  
  async open(): Promise<SQLite.SQLiteDatabase> {
    if (!this.db) {
      this.db = await SQLite.openDatabaseAsync('munsi.db');
      await this.migrate();
    }
    return this.db;
  }
  
  async migrate(): Promise<void> {
    const db = this.db!;
    const version = await this.getVersion();
    
    await db.withTransactionAsync(async () => {
      if (version < 1) {
        await db.execAsync(`
          CREATE TABLE IF NOT EXISTS businesses (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            type TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            deleted_at INTEGER
          );
        `);
      }
      
      if (version < 2) {
        await db.execAsync(`
          CREATE INDEX IF NOT EXISTS idx_businesses_name 
          ON businesses(name);
        `);
      }
      
      await this.setVersion(MIGRATION_VERSION);
    });
  }
}

export const database = new Database();

// features/business/services/business.repository.impl.ts
export class SQLiteBusinessRepository implements BusinessRepository {
  constructor(private db: SQLite.SQLiteDatabase) {}
  
  async getAll(): Promise<Business[]> {
    const rows = await this.db.getAllAsync<BusinessRow>(`
      SELECT * FROM businesses 
      WHERE deleted_at IS NULL 
      ORDER BY name ASC
    `);
    return rows.map(this.mapRowToEntity);
  }
  
  async getById(id: string): Promise<Business | null> {
    const row = await this.db.getFirstAsync<BusinessRow>(`
      SELECT * FROM businesses 
      WHERE id = ? AND deleted_at IS NULL
    `, [id]);
    return row ? this.mapRowToEntity(row) : null;
  }
  
  async create(data: CreateBusinessDTO): Promise<Business> {
    const id = generateUUID();
    const now = Date.now();
    
    await this.db.runAsync(`
      INSERT INTO businesses (id, name, type, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `, [id, data.name, data.type, now, now]);
    
    return this.getById(id) as Promise<Business>;
  }
  
  async update(id: string, data: UpdateBusinessDTO): Promise<Business> {
    const now = Date.now();
    
    await this.db.runAsync(`
      UPDATE businesses 
      SET name = COALESCE(?, name),
          type = COALESCE(?, type),
          updated_at = ?
      WHERE id = ?
    `, [data.name, data.type, now, id]);
    
    return this.getById(id) as Promise<Business>;
  }
  
  async delete(id: string): Promise<void> {
    // Soft delete
    await this.db.runAsync(`
      UPDATE businesses 
      SET deleted_at = ?
      WHERE id = ?
    `, [Date.now(), id]);
  }
  
  private mapRowToEntity(row: BusinessRow): Business {
    return {
      id: row.id,
      name: row.name,
      type: row.type as BusinessType,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
    };
  }
}
```

### DTO Pattern

```typescript
// features/business/types/business.types.ts
export interface Business {
  id: string;
  name: string;
  type: BusinessType;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type BusinessType = 'retail' | 'service' | 'manufacturing' | 'other';

export interface CreateBusinessDTO {
  name: string;
  type?: BusinessType;
}

export interface UpdateBusinessDTO {
  name?: string;
  type?: BusinessType;
}

// Database row type (snake_case)
export interface BusinessRow {
  id: string;
  name: string;
  type: string;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}
```

### Service Layer

```typescript
// features/business/services/business.service.ts
export class BusinessService {
  constructor(private repository: BusinessRepository) {}
  
  async createBusiness(data: CreateBusinessDTO): Promise<Business> {
    // Validation
    if (!data.name || data.name.trim().length === 0) {
      throw new ValidationError('Business name is required');
    }
    
    if (data.name.length > 100) {
      throw new ValidationError('Business name too long (max 100 characters)');
    }
    
    // Business logic
    const normalizedName = data.name.trim();
    
    // Check for duplicates
    const existing = await this.repository.findBy({ name: normalizedName });
    if (existing.length > 0) {
      throw new BusinessError('Business with this name already exists');
    }
    
    return this.repository.create({
      name: normalizedName,
      type: data.type,
    });
  }
  
  async calculateBalance(businessId: string): Promise<number> {
    const transactions = await transactionRepository.getByBusinessId(businessId);
    return transactions.reduce((balance, t) => {
      return t.type === 'credit' ? balance + t.amount : balance - t.amount;
    }, 0);
  }
}
```

### Usage in Hooks

```typescript
// features/business/hooks/useBusiness.ts
export function useBusiness(id: string) {
  const [business, setBusiness] = useState<Business | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  
  useEffect(() => {
    const loadBusiness = async () => {
      try {
        setIsLoading(true);
        const data = await businessRepository.getById(id);
        setBusiness(data);
      } catch (err) {
        setError(err as Error);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadBusiness();
  }, [id]);
  
  return { business, isLoading, error };
}
```

## Database Schema

### Migration 001 - Initial Schema

```sql
-- Businesses
CREATE TABLE businesses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT CHECK(type IN ('retail', 'service', 'manufacturing', 'other')),
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

-- People/Contacts
CREATE TABLE people (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  address TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

-- Business-People relationship
CREATE TABLE business_people (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id),
  person_id TEXT NOT NULL REFERENCES people(id),
  role TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE(business_id, person_id)
);

-- Transactions
CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  business_id TEXT REFERENCES businesses(id),
  person_id TEXT REFERENCES people(id),
  amount REAL NOT NULL CHECK(amount > 0),
  type TEXT NOT NULL CHECK(type IN ('credit', 'debit')),
  description TEXT,
  category TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

-- Indexes
CREATE INDEX idx_businesses_name ON businesses(name);
CREATE INDEX idx_people_name ON people(name);
CREATE INDEX idx_transactions_business ON transactions(business_id);
CREATE INDEX idx_transactions_person ON transactions(person_id);
CREATE INDEX idx_transactions_date ON transactions(created_at);
```

## Testing Strategy

```typescript
// features/business/services/business.repository.test.ts
import { SQLiteBusinessRepository } from './business.repository.impl';
import { mockDatabase } from '@/test/mocks/database';

describe('BusinessRepository', () => {
  let repository: SQLiteBusinessRepository;
  let db: MockDatabase;
  
  beforeEach(() => {
    db = mockDatabase();
    repository = new SQLiteBusinessRepository(db);
  });
  
  describe('getAll', () => {
    it('should return all non-deleted businesses', async () => {
      const businesses = await repository.getAll();
      expect(businesses).toHaveLength(2);
    });
    
    it('should exclude soft-deleted businesses', async () => {
      await repository.delete('business-1');
      const businesses = await repository.getAll();
      expect(businesses).toHaveLength(1);
    });
  });
  
  describe('create', () => {
    it('should create a business with generated ID', async () => {
      const business = await repository.create({
        name: 'Test Business',
        type: 'retail',
      });
      
      expect(business.id).toBeDefined();
      expect(business.name).toBe('Test Business');
    });
  });
});
```

## Dependencies

- [ADR-001: Feature-Driven Architecture](./001-feature-driven-architecture.md)
- [ADR-002: State Management](./002-state-management.md)

## References

- [Repository Pattern](https://martinfowler.com/eaaCatalog/repository.html)
- [Expo SQLite Documentation](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)

## Notes

- Always use parameterized queries to prevent SQL injection
- Implement soft deletes for data integrity
- Add indexes based on query patterns
- Consider query optimization as data grows
- Document migration strategy in feature READMEs

## Approval

| Role | Name | Date | Status |
|------|------|------|--------|
| Author | [Tech Lead] | 2026-02-16 | ✅ |
| Tech Lead | [Name] | 2026-02-16 | ✅ |
| Architect | [Name] | 2026-02-17 | ✅ |

---

**Last Updated:** 2026-02-16
**Tags:** #data-layer #repository-pattern #sqlite #database
