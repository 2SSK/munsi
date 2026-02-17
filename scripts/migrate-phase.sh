#!/bin/bash
#
# Migration Phase Automation Script
# 
# Usage: ./scripts/migrate-phase.sh [phase-number]
# 
# Automates file creation and common operations for each migration phase

set -e  # Exit on error

PHASE=$1
PROJECT_ROOT=$(pwd)
SRC_DIR="$PROJECT_ROOT/src"

colors() {
  RED='\033[0;31m'
  GREEN='\033[0;32m'
  YELLOW='\033[1;33m'
  BLUE='\033[0;34m'
  NC='\033[0m' # No Color
}

colors

log_info() {
  echo -e "${BLUE}ℹ${NC} $1"
}

log_success() {
  echo -e "${GREEN}✓${NC} $1"
}

log_error() {
  echo -e "${RED}✗${NC} $1"
}

log_header() {
  echo -e "\n${YELLOW}$1${NC}\n"
}

# Phase 1: Foundation
create_phase_1() {
  log_header "Phase 1: Creating Foundation Structure"
  
  # Create directories
  log_info "Creating directory structure..."
  mkdir -p "$SRC_DIR"/{features/{business,people,settings}/{api,components,hooks,stores,types,utils},shared/{ui,hooks,utils,types},services/{api,storage,analytics},providers,config}
  
  log_success "Directory structure created"
  
  # Verify
  tree -L 3 "$SRC_DIR" || ls -R "$SRC_DIR"
}

# Phase 2: Shared Layer
create_phase_2() {
  log_header "Phase 2: Setting up Shared Layer"
  
  # Copy UI primitives
  if [ -d "$SRC_DIR/components/ui" ]; then
    log_info "Copying UI primitives..."
    cp -r "$SRC_DIR/components/ui/"* "$SRC_DIR/shared/ui/" 2>/dev/null || true
    log_success "UI primitives copied"
  fi
  
  # Create shared hooks
  log_info "Creating shared hooks..."
  
  cat > "$SRC_DIR/shared/hooks/index.ts" << 'EOF'
export { useAsync } from './useAsync';
export { useDebounce } from './useDebounce';
export { useLocalStorage } from './useLocalStorage';
EOF
  
  log_success "Shared hooks created"
}

# Phase 3: Business Feature
create_phase_3() {
  log_header "Phase 3: Creating Business Feature"
  
  # Create Business types
  log_info "Creating Business types..."
  
  cat > "$SRC_DIR/features/business/types/index.ts" << 'EOF'
export interface Business {
  id: string;
  name: string;
  type: 'customer' | 'vendor';
  balance: number;
  phone?: string;
  email?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  businessId: string;
  type: 'credit' | 'debit';
  amount: number;
  description?: string;
  date: string;
}

export interface BusinessWithTransactions extends Business {
  transactions: Transaction[];
}

export interface CreateBusinessInput {
  name: string;
  type: 'customer' | 'vendor';
  phone?: string;
  email?: string;
  address?: string;
}

export interface BusinessFilters {
  type?: 'customer' | 'vendor' | 'all';
  searchQuery?: string;
  sortBy: 'name' | 'balance' | 'recent';
  sortOrder: 'asc' | 'desc';
}
EOF

  # Create Business API
  log_info "Creating Business API..."
  
  cat > "$SRC_DIR/features/business/api/businessApi.ts" << 'EOF'
import { mockBusinesses, mockTransactions } from '@services/mock';
import type { 
  Business, 
  BusinessFilters, 
  CreateBusinessInput,
  BusinessWithTransactions,
  CreateTransactionInput,
  Transaction 
} from '../types';

const USE_MOCK = true;

export const businessApi = {
  async list(filters?: BusinessFilters) {
    if (USE_MOCK) {
      let businesses = [...mockBusinesses];
      
      if (filters?.type && filters.type !== 'all') {
        businesses = businesses.filter(b => b.type === filters.type);
      }
      
      if (filters?.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        businesses = businesses.filter(b => 
          b.name.toLowerCase().includes(query)
        );
      }
      
      return { businesses, total: businesses.length, page: 1, pageSize: businesses.length };
    }
    
    // Real API implementation
    throw new Error('Real API not implemented');
  },

  async getById(id: string): Promise<Business> {
    const business = mockBusinesses.find(b => b.id === id);
    if (!business) throw new Error(`Business ${id} not found`);
    return business;
  },

  async getWithTransactions(id: string): Promise<BusinessWithTransactions> {
    const business = await this.getById(id);
    const transactions = mockTransactions.filter(t => t.businessId === id);
    return { ...business, transactions };
  },

  async create(data: CreateBusinessInput): Promise<Business> {
    const newBusiness: Business = {
      ...data,
      id: Math.random().toString(36).substr(2, 9),
      balance: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockBusinesses.push(newBusiness);
    return newBusiness;
  },

  async addTransaction(data: CreateTransactionInput): Promise<Transaction> {
    const transaction: Transaction = {
      ...data,
      id: `t${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
    };
    mockTransactions.push(transaction);
    
    const business = mockBusinesses.find(b => b.id === data.businessId);
    if (business) {
      const multiplier = data.type === 'credit' ? 1 : -1;
      business.balance += data.amount * multiplier;
      business.updatedAt = new Date().toISOString();
    }
    
    return transaction;
  },
};
EOF

  # Create Business hooks
  log_info "Creating Business hooks..."
  
  cat > "$SRC_DIR/features/business/hooks/useBusinesses.ts" << 'EOF'
import { useState, useEffect, useCallback } from 'react';
import { businessApi } from '../api';
import type { Business, BusinessFilters } from '../types';

export function useBusinesses(filters?: BusinessFilters) {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchBusinesses = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await businessApi.list(filters);
      setBusinesses(response.businesses);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch'));
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchBusinesses();
  }, [fetchBusinesses]);

  return { businesses, isLoading, error, refetch: fetchBusinesses };
}
EOF

  cat > "$SRC_DIR/features/business/hooks/useBusiness.ts" << 'EOF'
import { useState, useEffect } from 'react';
import { businessApi } from '../api';
import type { BusinessWithTransactions } from '../types';

export function useBusiness(id: string) {
  const [data, setData] = useState<BusinessWithTransactions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!id) return;
    
    const fetchBusiness = async () => {
      try {
        setIsLoading(true);
        const businessData = await businessApi.getWithTransactions(id);
        setData(businessData);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch'));
      } finally {
        setIsLoading(false);
      }
    };

    fetchBusiness();
  }, [id]);

  return {
    business: data,
    transactions: data?.transactions ?? [],
    isLoading,
    error,
  };
}
EOF

  # Create hooks index
  cat > "$SRC_DIR/features/business/hooks/index.ts" << 'EOF'
export { useBusinesses } from './useBusinesses';
export { useBusiness } from './useBusiness';
EOF

  # Create API index
  cat > "$SRC_DIR/features/business/api/index.ts" << 'EOF'
export { businessApi } from './businessApi';
EOF

  # Create feature index
  cat > "$SRC_DIR/features/business/index.ts" << 'EOF'
export * from './types';
export * from './api';
export * from './hooks';
EOF

  log_success "Business feature created"
}

# Phase 4: Remaining Features
create_phase_4() {
  log_header "Phase 4: Creating People and Settings Features"
  
  # People types
  cat > "$SRC_DIR/features/people/types/index.ts" << 'EOF'
export interface Person {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  relation: 'family' | 'friend' | 'colleague' | 'other';
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePersonInput {
  name: string;
  phone?: string;
  email?: string;
  relation: Person['relation'];
}
EOF

  # People API
  cat > "$SRC_DIR/features/people/api/peopleApi.ts" << 'EOF'
import { mockPeople } from '@services/mock';
import type { Person, CreatePersonInput } from '../types';

export const peopleApi = {
  async list() {
    return { people: mockPeople, total: mockPeople.length };
  },
  
  async getById(id: string): Promise<Person> {
    const person = mockPeople.find(p => p.id === id);
    if (!person) throw new Error('Person not found');
    return person;
  },
  
  async create(data: CreatePersonInput): Promise<Person> {
    const person: Person = {
      ...data,
      id: Math.random().toString(36).substr(2, 9),
      balance: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockPeople.push(person);
    return person;
  },
};
EOF

  cat > "$SRC_DIR/features/people/api/index.ts" << 'EOF'
export { peopleApi } from './peopleApi';
EOF

  cat > "$SRC_DIR/features/people/hooks/usePeople.ts" << 'EOF'
import { useState, useEffect } from 'react';
import { peopleApi } from '../api';
import type { Person } from '../types';

export function usePeople() {
  const [people, setPeople] = useState<Person[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    peopleApi.list().then(response => {
      setPeople(response.people);
      setIsLoading(false);
    });
  }, []);

  return { people, isLoading };
}
EOF

  cat > "$SRC_DIR/features/people/hooks/index.ts" << 'EOF'
export { usePeople } from './usePeople';
EOF

  cat > "$SRC_DIR/features/people/index.ts" << 'EOF'
export * from './types';
export * from './api';
export * from './hooks';
EOF

  # Settings types
  cat > "$SRC_DIR/features/settings/types/index.ts" << 'EOF'
export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  currency: string;
  language: string;
  notifications: boolean;
  backupEnabled: boolean;
  passcodeEnabled: boolean;
}

export interface UserProfile {
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
}
EOF

  cat > "$SRC_DIR/features/settings/index.ts" << 'EOF'
export * from './types';
EOF

  log_success "People and Settings features created"
}

# Main execution
main() {
  log_header "Munsi App Migration Tool"
  
  if [ -z "$PHASE" ]; then
    echo "Usage: $0 [1|2|3|4|all]"
    echo ""
    echo "Phases:"
    echo "  1  - Foundation (directory structure)"
    echo "  2  - Shared Layer (UI primitives, hooks)"
    echo "  3  - Business Feature (pilot feature)"
    echo "  4  - Remaining Features (people, settings)"
    echo "  all - Run all phases"
    echo ""
    exit 1
  fi
  
  case $PHASE in
    1)
      create_phase_1
      ;;
    2)
      create_phase_2
      ;;
    3)
      create_phase_3
      ;;
    4)
      create_phase_4
      ;;
    all)
      create_phase_1
      create_phase_2
      create_phase_3
      create_phase_4
      ;;
    *)
      log_error "Invalid phase: $PHASE"
      exit 1
      ;;
  esac
  
  log_header "Phase $PHASE Complete!"
  echo ""
  echo "Next steps:"
  echo "1. Review created files"
  echo "2. Run: node scripts/verify-migration.js"
  echo "3. Test the app: npm start"
  echo ""
}

main
