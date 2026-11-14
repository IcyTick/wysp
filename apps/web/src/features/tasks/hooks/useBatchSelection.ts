import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TaskDto } from '@wysp/shared';

export function useBatchSelection(items: TaskDto[]) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);

  const selectedCount = selectedIds.size;
  const isAllSelected = items.length > 0 && selectedCount === items.length;
  const isPartiallySelected = selectedCount > 0 && selectedCount < items.length;

  // Prune any selected IDs that no longer exist in the items list, and exit selection mode if empty
  useEffect(() => {
    if (selectedIds.size > 0) {
      const validIds = new Set(items.map((i) => i.id));
      const remaining = new Set([...selectedIds].filter((id) => validIds.has(id)));
      if (remaining.size !== selectedIds.size) {
        setSelectedIds(remaining);
        if (remaining.size === 0) {
          setSelectionMode(false);
        }
      }
    }
  }, [items, selectedIds]);

  const toggleSelect = useCallback((task: TaskDto) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(task.id)) {
        next.delete(task.id);
      } else {
        next.add(task.id);
      }
      // When everything is unselected, automatically disable selection mode
      if (next.size === 0) {
        setSelectionMode(false);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelectedIds(new Set(items.map((i) => i.id)));
  }, [items]);

  const startSelectionWith = useCallback((task: TaskDto) => {
    setSelectionMode(true);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.add(task.id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (isAllSelected) {
      clearSelection();
    } else {
      selectAll();
    }
  }, [isAllSelected, clearSelection, selectAll]);

  const toggleSelectionMode = useCallback(() => {
    setSelectionMode((prev) => {
      if (prev) {
        setSelectedIds(new Set());
        return false;
      }
      return true;
    });
  }, []);

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.has(i.id)),
    [items, selectedIds],
  );

  return {
    selectedIds,
    selectedCount,
    selectedItems,
    isAllSelected,
    isPartiallySelected,
    selectionMode: selectionMode && (items.length > 0 || selectedCount > 0),
    setSelectionMode,
    toggleSelectionMode,
    toggleSelect,
    startSelectionWith,
    selectAll,
    clearSelection,
    toggleSelectAll,
  };
}
