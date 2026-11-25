import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui';
import { useUiStore } from '@/stores/ui.store';
import { useTaskActions } from '../hooks/useTaskActions';
import { useBatchTaskActions } from '../hooks/useBatchTaskActions';
import { TASK_DRAG_EVENTS, playDeletionSound, useTaskDragStore } from '../lib/taskDrag';

interface FlyingItem {
  title: string;
  startX: number;
  startY: number;
  deltaX: number;
  deltaY: number;
}

const ACTIVE_CIRCLE_CLASSES = [
  'bg-danger',
  'border-danger',
  'shadow-danger/60',
  'ring-danger/40',
  'scale-125',
  'border-2',
  'text-white',
  'shadow-2xl',
  'ring-4',
];

const DEFAULT_CIRCLE_CLASSES = [
  'bg-surface',
  'text-ink',
  'border-line',
  'shadow-dialog',
  'scale-100',
  'border',
];

const ACTIVE_ICON_CLASSES = ['scale-110', 'animate-bounce', 'text-white'];
const DEFAULT_ICON_CLASSES = ['text-ink'];

const CONTAINER_VISIBLE_CLASSES = ['translate-y-0', 'opacity-100', 'pointer-events-auto'];
const CONTAINER_HIDDEN_CLASSES = ['translate-y-24', 'opacity-0', 'pointer-events-none'];

/**
 * Ultra-performant, responsive global drag-to-delete system active across all task lists:
 * 1. Zero React re-renders during mouse or touch movement: uses RAF-throttled direct DOM ref updates.
 * 2. Responsive layout: sits at bottom-20 (80px) on mobile to clear BottomNav, bottom-8 (32px) on desktop.
 * 3. Responsive geometry: trash can coordinates dynamically adjust for mobile vs desktop.
 * 4. Bottom 1/3 threshold: trash can ONLY slides up when dragged into the bottom 1/3 space of the window.
 * 5. Fading red light: ONLY illuminates when the item is near the trash can and activates it.
 * 6. Deletion area: turns vivid red with bounce effect when activated.
 * 7. On release: smoothly sucks the dragged item into the trash center with Web Audio sound + burst rings.
 *    (respects "Reduce motion" and "Deletion effects and sound" settings).
 * 8. Supports both desktop mouse DnD and mobile touch dragging.
 */
export function TaskDragTrashZone() {
  const draggedTask = useTaskDragStore((s) => s.draggedTask);
  const batchTasks = useTaskDragStore((s) => s.batchTasks);
  const endDrag = useTaskDragStore((s) => s.endDrag);

  const actions = useTaskActions();
  const batchActions = useBatchTaskActions();

  const reduceMotion = useUiStore((s) => s.reduceMotion);
  const deletionEffects = useUiStore((s) => s.deletionEffects);
  const effectsEnabled = !reduceMotion && deletionEffects;

  // React state is ONLY used for the transient exit animation on drop (fires once)
  const [flyingItem, setFlyingItem] = useState<FlyingItem | null>(null);
  const [isFlying, setIsFlying] = useState(false);
  const [isSwallowing, setIsSwallowing] = useState(false);
  const [showBurst, setShowBurst] = useState(false);

  // Direct DOM refs for 60/120fps hardware-accelerated updates during drag
  const ambientGlowRef = useRef<HTMLDivElement>(null);
  const trashContainerRef = useRef<HTMLElement>(null);
  const trashCircleRef = useRef<HTMLDivElement>(null);
  const trashIconWrapperRef = useRef<HTMLSpanElement>(null);

  // Drag tracking refs (no React state updates during pointer moves)
  const rafIdRef = useRef<number | null>(null);
  const lastCoordsRef = useRef<{ clientX: number; clientY: number }>({ clientX: 0, clientY: 0 });
  const prevInBottomThirdRef = useRef(false);
  const prevNearTrashRef = useRef(false);

  // Keep latest actions & state in ref so drag listeners never tear down mid-drag
  const stateRef = useRef({
    draggedTask,
    batchTasks,
    effectsEnabled,
    flyingItem,
    actions,
    batchActions,
  });
  stateRef.current = {
    draggedTask,
    batchTasks,
    effectsEnabled,
    flyingItem,
    actions,
    batchActions,
  };

  const resetDropZoneDOM = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    prevInBottomThirdRef.current = false;
    prevNearTrashRef.current = false;

    if (ambientGlowRef.current) {
      ambientGlowRef.current.classList.remove('opacity-100');
      ambientGlowRef.current.classList.add('opacity-0');
    }
    if (trashContainerRef.current) {
      trashContainerRef.current.classList.remove(...CONTAINER_VISIBLE_CLASSES);
      trashContainerRef.current.classList.add(...CONTAINER_HIDDEN_CLASSES);
    }
    if (trashCircleRef.current) {
      trashCircleRef.current.classList.remove(...ACTIVE_CIRCLE_CLASSES);
      trashCircleRef.current.classList.add(...DEFAULT_CIRCLE_CLASSES);
    }
    if (trashIconWrapperRef.current) {
      trashIconWrapperRef.current.classList.remove(...ACTIVE_ICON_CLASSES);
      trashIconWrapperRef.current.classList.add(...DEFAULT_ICON_CLASSES);
    }
  }, []);

  const flushDomUpdates = useCallback(() => {
    rafIdRef.current = null;
    const { clientX, clientY } = lastCoordsRef.current;

    // Responsive layout calculation: mobile (bottom-20 = 80px) vs desktop (bottom-8 = 32px)
    const isMobile = window.innerWidth < 768;
    const trashBottom = isMobile ? 80 : 32;
    const trashRadius = 28;
    const trashX = window.innerWidth / 2;
    const trashY = window.innerHeight - trashBottom - trashRadius;

    // Bottom 1/3 threshold
    const bottomThirdThreshold = window.innerHeight * (2 / 3);
    const inBottomThird = clientY > bottomThirdThreshold;

    // Collision detection: check if cursor is hovering over a date group drop target
    let isOverDateGroup = false;
    try {
      const hitEl = document.elementFromPoint(clientX, clientY);
      isOverDateGroup = Boolean(
        hitEl?.closest('[data-drop-zone="date-group"], [data-testid="upcoming-group"]'),
      );
    } catch {
      isOverDateGroup = false;
    }

    const dist = Math.hypot(clientX - trashX, clientY - trashY);
    const nearTrash = inBottomThird && !isOverDateGroup && dist < 72;

    if (inBottomThird !== prevInBottomThirdRef.current) {
      prevInBottomThirdRef.current = inBottomThird;
      if (trashContainerRef.current) {
        if (inBottomThird) {
          trashContainerRef.current.classList.remove(...CONTAINER_HIDDEN_CLASSES);
          trashContainerRef.current.classList.add(...CONTAINER_VISIBLE_CLASSES);
        } else {
          trashContainerRef.current.classList.remove(...CONTAINER_VISIBLE_CLASSES);
          trashContainerRef.current.classList.add(...CONTAINER_HIDDEN_CLASSES);
        }
      }
    }

    if (nearTrash !== prevNearTrashRef.current) {
      prevNearTrashRef.current = nearTrash;

      if (ambientGlowRef.current) {
        if (nearTrash) {
          ambientGlowRef.current.classList.remove('opacity-0');
          ambientGlowRef.current.classList.add('opacity-100');
        } else {
          ambientGlowRef.current.classList.remove('opacity-100');
          ambientGlowRef.current.classList.add('opacity-0');
        }
      }

      if (trashCircleRef.current) {
        if (nearTrash) {
          trashCircleRef.current.classList.remove(...DEFAULT_CIRCLE_CLASSES);
          trashCircleRef.current.classList.add(...ACTIVE_CIRCLE_CLASSES);
        } else {
          trashCircleRef.current.classList.remove(...ACTIVE_CIRCLE_CLASSES);
          trashCircleRef.current.classList.add(...DEFAULT_CIRCLE_CLASSES);
        }
      }

      if (trashIconWrapperRef.current) {
        if (nearTrash) {
          trashIconWrapperRef.current.classList.remove(...DEFAULT_ICON_CLASSES);
          trashIconWrapperRef.current.classList.add(...ACTIVE_ICON_CLASSES);
        } else {
          trashIconWrapperRef.current.classList.remove(...ACTIVE_ICON_CLASSES);
          trashIconWrapperRef.current.classList.add(...DEFAULT_ICON_CLASSES);
        }
      }
    }
  }, []);

  const handlePointerCoords = useCallback(
    (clientX: number, clientY: number) => {
      lastCoordsRef.current = { clientX, clientY };
      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(flushDomUpdates);
      }
    },
    [flushDomUpdates],
  );

  const handleDropCoords = useCallback(
    (dropX: number, dropY: number) => {
      let isOverDateGroup = false;
      let hitTrashEl = false;
      try {
        const dropEl = document.elementFromPoint(dropX, dropY);
        if (dropEl?.closest('[data-drop-zone="date-group"], [data-testid="upcoming-group"]')) {
          isOverDateGroup = true;
        }
        if (dropEl?.closest('[data-drop-zone="trash"]')) {
          hitTrashEl = true;
        }
      } catch {
        // Element from point might fail in detached or cross-origin frames
      }

      if (isOverDateGroup && !hitTrashEl) {
        resetDropZoneDOM();
        endDrag();
        return;
      }

      const isMobile = window.innerWidth < 768;
      const trashBottom = isMobile ? 80 : 32;
      const trashRadius = 28;
      const trashX = window.innerWidth / 2;
      const trashY = window.innerHeight - trashBottom - trashRadius;
      const dist = Math.hypot(dropX - trashX, dropY - trashY);
      const rect = trashCircleRef.current?.getBoundingClientRect();
      const inRect = rect
        ? dropX >= rect.left - 24 &&
          dropX <= rect.right + 24 &&
          dropY >= rect.top - 24 &&
          dropY <= rect.bottom + 24
        : false;
      const inBottomThird = dropY > window.innerHeight * (2 / 3);
      const isNear = hitTrashEl || inRect || prevNearTrashRef.current || (inBottomThird && dist < 72);

      const task = stateRef.current.draggedTask;
      const batch = stateRef.current.batchTasks;
      const effects = stateRef.current.effectsEnabled;

      if (isNear && task) {
        useTaskDragStore.getState().setDropping(true);
        if (effects) {
          setFlyingItem({
            title: task.title,
            startX: dropX || trashX,
            startY: dropY || trashY - 100,
            deltaX: trashX - (dropX || trashX),
            deltaY: trashY - (dropY || trashY - 100),
          });
          setIsFlying(false);

          if (trashContainerRef.current) {
            trashContainerRef.current.classList.remove(...CONTAINER_HIDDEN_CLASSES);
            trashContainerRef.current.classList.add(...CONTAINER_VISIBLE_CLASSES);
          }

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              setIsFlying(true);
            });
          });

          setTimeout(() => {
            setIsSwallowing(true);
            setShowBurst(true);
            playDeletionSound();
            setTimeout(() => setIsSwallowing(false), 200);
            setTimeout(() => setShowBurst(false), 450);
          }, 220);

          setTimeout(() => {
            if (batch && batch.length > 1) {
              stateRef.current.batchActions.deleteTasks(batch);
            } else {
              stateRef.current.actions.deleteTask(task);
            }
            setFlyingItem(null);
            setIsFlying(false);
            resetDropZoneDOM();
            endDrag();
          }, 360);
        } else {
          if (batch && batch.length > 1) {
            stateRef.current.batchActions.deleteTasks(batch);
          } else {
            stateRef.current.actions.deleteTask(task);
          }
          resetDropZoneDOM();
          endDrag();
        }
      } else {
        resetDropZoneDOM();
        endDrag();
      }
    },
    [endDrag, resetDropZoneDOM],
  );

  useEffect(() => {
    if (!draggedTask) {
      if (!useTaskDragStore.getState().isDropping) {
        resetDropZoneDOM();
      }
      return;
    }

    const handleDragEnter = (e: DragEvent) => {
      const dropTarget = e.target as HTMLElement | null;
      if (dropTarget?.closest('[data-drop-zone="date-group"], [data-testid="upcoming-group"]')) {
        return;
      }
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'move';
      }
    };

    const handleDragOver = (e: DragEvent) => {
      const dropTarget = e.target as HTMLElement | null;
      if (dropTarget?.closest('[data-drop-zone="date-group"], [data-testid="upcoming-group"]')) {
        handlePointerCoords(e.clientX, e.clientY);
        return;
      }
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'move';
      }
      handlePointerCoords(e.clientX, e.clientY);
    };

    const handleDrop = (e: DragEvent) => {
      const dropTarget = e.target as HTMLElement | null;
      if (
        dropTarget?.closest('[data-drop-zone="date-group"], [data-testid="upcoming-group"]') &&
        !dropTarget.closest('[data-drop-zone="trash"]')
      ) {
        resetDropZoneDOM();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      handleDropCoords(e.clientX, e.clientY);
    };

    const handleDragEnd = () => {
      if (!useTaskDragStore.getState().isDropping && !stateRef.current.flyingItem) {
        resetDropZoneDOM();
        endDrag();
      }
    };

    const handleTouchDragMove = (e: Event) => {
      const customEvent = e as CustomEvent<{ clientX: number; clientY: number }>;
      handlePointerCoords(customEvent.detail.clientX, customEvent.detail.clientY);
    };

    const handleTouchDragDrop = (e: Event) => {
      const customEvent = e as CustomEvent<{ clientX: number; clientY: number }>;
      handleDropCoords(customEvent.detail.clientX, customEvent.detail.clientY);
    };

    const handleTouchDragCancel = () => {
      if (!useTaskDragStore.getState().isDropping && !stateRef.current.flyingItem) {
        resetDropZoneDOM();
        endDrag();
      }
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('dragend', handleDragEnd);

    window.addEventListener(TASK_DRAG_EVENTS.MOVE, handleTouchDragMove);
    window.addEventListener(TASK_DRAG_EVENTS.DROP, handleTouchDragDrop);
    window.addEventListener(TASK_DRAG_EVENTS.CANCEL, handleTouchDragCancel);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('dragend', handleDragEnd);

      window.removeEventListener(TASK_DRAG_EVENTS.MOVE, handleTouchDragMove);
      window.removeEventListener(TASK_DRAG_EVENTS.DROP, handleTouchDragDrop);
      window.removeEventListener(TASK_DRAG_EVENTS.CANCEL, handleTouchDragCancel);

      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [draggedTask, endDrag, handleDropCoords, handlePointerCoords, resetDropZoneDOM]);

  const isActiveDrag = Boolean(draggedTask || flyingItem);
  if (!isActiveDrag) return null;

  return (
    <>
      {/* 
        Fading red ambient light:
        - Only shows when the item is near the trash can and activates it.
        - Shines vivid red from bottom to middle of the screen.
      */}
      <div
        ref={ambientGlowRef}
        data-testid="drag-delete-ambient-glow"
        className={cn(
          'pointer-events-none fixed inset-x-0 bottom-0 z-40 h-1/2 opacity-0 transition-opacity duration-300 ease-out',
          'from-danger/45 via-danger/18 bg-gradient-to-t to-transparent',
        )}
      />

      {/* 
        Flying item animation on release:
        Smoothly moves the dragged item into the trash can, scaling down to 0 and fading out.
      */}
      {flyingItem ? (
        <div
          data-testid="flying-drag-item"
          style={{
            position: 'fixed',
            left: `${flyingItem.startX}px`,
            top: `${flyingItem.startY}px`,
            transform: isFlying
              ? `translate(-50%, -50%) translate(${flyingItem.deltaX}px, ${flyingItem.deltaY}px) scale(0.05)`
              : 'translate(-50%, -50%) translate(0px, 0px) scale(1)',
            opacity: isFlying ? 0 : 1,
            transition:
              'transform 340ms cubic-bezier(0.16, 1, 0.3, 1), opacity 320ms cubic-bezier(0.4, 0, 1, 1)',
            pointerEvents: 'none',
            zIndex: 9999,
          }}
          className="border-line-strong bg-surface text-ink shadow-dialog flex max-w-[240px] items-center gap-2 rounded-full border px-3.5 py-1.5 font-medium"
        >
          <Icon name="completed" size="sm" className="text-link shrink-0" />
          <span className="truncate text-xs">{flyingItem.title}</span>
        </div>
      ) : null}

      {/* 
        Trash can circle at bottom center:
        - Responsive position: bottom-20 (80px) on mobile (<md) clearing BottomNav, bottom-8 (32px) on desktop.
        - ONLY shown when item is dragged to the 1/3 bottom space of the window (or during drop animation).
        - Rendered in theme relative color.
        - Turns red when task is near it by a good distance (activates deletion).
      */}
      <aside
        ref={trashContainerRef}
        data-testid="drag-trash-circle-container"
        aria-label="Trash can drop target"
        className={cn(
          'pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 md:bottom-8',
          'translate-y-24 opacity-0 transition-all duration-300 ease-out',
        )}
      >
        <div className="relative">
          {/* Deletion burst effect rings */}
          {showBurst && (
            <>
              <div className="bg-danger/35 pointer-events-none absolute -inset-3 animate-ping rounded-full" />
              <div className="border-danger/50 pointer-events-none absolute -inset-7 animate-ping rounded-full border-2" />
            </>
          )}

          <div
            ref={trashCircleRef}
            role="region"
            data-drop-zone="trash"
            aria-label="Trash drop zone"
            onDragEnter={(e) => {
              e.preventDefault();
              if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (e.dataTransfer) {
                e.dataTransfer.dropEffect = 'move';
              }
              handlePointerCoords(e.clientX, e.clientY);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleDropCoords(e.clientX, e.clientY);
            }}
            className={cn(
              'pointer-events-auto flex size-14 cursor-pointer select-none items-center justify-center rounded-full transition-all duration-200',
              'bg-surface text-ink border-line shadow-dialog scale-100 border',
              isSwallowing && 'scale-135 transition-transform duration-150',
            )}
          >
            <span
              ref={trashIconWrapperRef}
              className="text-ink flex items-center justify-center transition-transform duration-200"
            >
              <Icon name="delete" size="lg" />
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
