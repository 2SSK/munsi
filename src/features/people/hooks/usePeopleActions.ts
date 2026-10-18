/**
 * People Actions Hook
 * 
 * React hook providing CRUD actions for people management.
 * Uses the Zustand store for optimistic updates.
 * 
 * @module features/people/hooks
 * 
 * @example
 * ```typescript
 * function PeopleManager() {
 *   const { createPerson, updatePerson, deletePerson, isLoading, error } = usePeopleActions();
 * 
 *   const handleCreate = async () => {
 *     const person = await createPerson({ name: 'John Doe' });
 *     console.log('Created:', person);
 *   };
 * 
 *   return <Button onPress={handleCreate} title="Add Person" />;
 * }
 * ```
 */

import { useCallback, useState } from 'react';
import type {
  CreatePersonInput,
  UpdatePersonInput,
  UsePeopleActionsReturn,
  PersonSaveResult,
} from '../types';
import { usePeopleStore, useIsLoading } from '../stores/peopleStore';

/**
 * Hook for people CRUD actions
 * 
 * Provides create, update, and delete operations with
 * optimistic updates and error handling.
 * 
 * @returns CRUD actions and state
 */
export function usePeopleActions(): UsePeopleActionsReturn {
  const createPersonInStore = usePeopleStore((state) => state.createPerson);
  const updatePersonInStore = usePeopleStore((state) => state.updatePerson);
  const deletePersonInStore = usePeopleStore((state) => state.deletePerson);
  const storeError = usePeopleStore((state) => state.error);
  const isLoadingPeople = usePeopleStore((state) => state.isLoadingPeople);

  // Local state for operation-specific loading
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Combined loading state
  const isLoading =
    useIsLoading() || isLoadingPeople || isCreating || isUpdating || isDeleting;

  const createPerson = useCallback(
    async (data: CreatePersonInput): Promise<PersonSaveResult> => {
      setIsCreating(true);
      try {
        const person = await createPersonInStore(data);
        return person;
      } finally {
        setIsCreating(false);
      }
    },
    [createPersonInStore]
  );

  const updatePerson = useCallback(
    async (id: string, data: UpdatePersonInput): Promise<PersonSaveResult> => {
      setIsUpdating(true);
      try {
        const person = await updatePersonInStore(id, data);
        return person;
      } finally {
        setIsUpdating(false);
      }
    },
    [updatePersonInStore]
  );

  const deletePerson = useCallback(
    async (id: string): Promise<void> => {
      setIsDeleting(true);
      try {
        await deletePersonInStore(id);
      } finally {
        setIsDeleting(false);
      }
    },
    [deletePersonInStore]
  );

  return {
    createPerson,
    updatePerson,
    deletePerson,
    isLoading,
    error: storeError,
  };
}
