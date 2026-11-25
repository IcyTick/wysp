import { create } from 'zustand';
import type { TaskDto } from '@wysp/shared';

interface TaskDragStore {
  draggedTask: TaskDto | null;
  batchTasks: TaskDto[] | null;
  isDropping: boolean;
  startDrag: (task: TaskDto, batchTasks?: TaskDto[] | null) => void;
  setDropping: (dropping: boolean) => void;
  endDrag: () => void;
}

export const useTaskDragStore = create<TaskDragStore>((set) => ({
  draggedTask: null,
  batchTasks: null,
  isDropping: false,
  startDrag: (task, batchTasks = null) => set({ draggedTask: task, batchTasks, isDropping: false }),
  setDropping: (isDropping) => set({ isDropping }),
  endDrag: () => set({ draggedTask: null, batchTasks: null, isDropping: false }),
}));

/**
 * Creates a sleek, compact drag ghost preview (small task icon + title)
 * to replace the browser's default full-row screenshot during HTML5 drag.
 */
export function createTaskDragGhost(title: string, count?: number): HTMLElement {
  const ghost = document.createElement('div');
  ghost.style.position = 'fixed';
  ghost.style.top = '-9999px';
  ghost.style.left = '-9999px';
  ghost.style.padding = '6px 14px';
  ghost.style.borderRadius = '9999px';
  ghost.style.background = 'var(--w-surface, #ffffff)';
  ghost.style.color = 'var(--w-text, #182137)';
  ghost.style.border = '1px solid var(--w-border-strong, #c3cddc)';
  ghost.style.boxShadow = '0 10px 25px -4px rgba(0,0,0,0.25), 0 0 0 1px var(--w-border, #e1e6f0)';
  ghost.style.fontSize = '13px';
  ghost.style.fontWeight = '500';
  ghost.style.display = 'flex';
  ghost.style.alignItems = 'center';
  ghost.style.gap = '8px';
  ghost.style.zIndex = '99999';
  ghost.style.pointerEvents = 'none';
  ghost.style.maxWidth = '260px';
  ghost.style.whiteSpace = 'nowrap';
  ghost.style.overflow = 'hidden';
  ghost.style.textOverflow = 'ellipsis';
  ghost.style.fontFamily = 'Inter, sans-serif';

  const badge =
    count && count > 1
      ? `<span style="background: var(--w-primary, #8debff); color: var(--w-primary-fg, #0b1020); font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 9999px; margin-left: 2px;">${count}</span>`
      : '';

  ghost.innerHTML = `
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0; color: var(--w-link, #08647b);">
      <circle cx="12" cy="12" r="10"></circle>
      <polyline points="12 6 12 12 14 14"></polyline>
    </svg>
    <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${title.replace(/</g, '&lt;')}</span>
    ${badge}
  `;

  document.body.appendChild(ghost);
  return ghost;
}

export const TASK_DRAG_EVENTS = {
  MOVE: 'wysp:task-drag-move',
  DROP: 'wysp:task-drag-drop',
  CANCEL: 'wysp:task-drag-cancel',
} as const;

export function emitTaskDragMove(clientX: number, clientY: number) {
  window.dispatchEvent(
    new CustomEvent(TASK_DRAG_EVENTS.MOVE, {
      detail: { clientX, clientY },
    }),
  );
}

export function emitTaskDragDrop(clientX: number, clientY: number) {
  window.dispatchEvent(
    new CustomEvent(TASK_DRAG_EVENTS.DROP, {
      detail: { clientX, clientY },
    }),
  );
}

export function emitTaskDragCancel() {
  window.dispatchEvent(new CustomEvent(TASK_DRAG_EVENTS.CANCEL));
}

/**
 * Creates an on-screen floating pill element for mobile touch dragging.
 * Hardware-accelerated transform with smooth elevation.
 */
export function createTouchDragPill(title: string, count?: number): HTMLElement {
  const pill = createTaskDragGhost(title, count);
  pill.style.position = 'fixed';
  pill.style.top = '0px';
  pill.style.left = '0px';
  pill.style.transform = 'translate3d(-9999px, -9999px, 0)';
  pill.style.pointerEvents = 'none';
  pill.style.zIndex = '99999';
  pill.style.boxShadow = '0 14px 32px -4px rgba(0, 0, 0, 0.35), 0 0 0 1px var(--w-border, #e1e6f0)';
  pill.style.willChange = 'transform';
  pill.style.opacity = '0.96';
  return pill;
}

/**
 * Synthesizes a crisp, pleasant deletion whoosh + crumple sound via Web Audio API.
 * Self-contained without external audio assets.
 */
export function playDeletionSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    // 1. Whoosh / pitch drop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.22);

    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.25);

    // 2. Soft crumple / paper drop texture
    const bufferSize = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.15);
    filter.Q.setValueAtTime(1.5, ctx.currentTime);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.14, ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);

    noise.start();
    noise.stop(ctx.currentTime + 0.18);
  } catch {
    // If audio is blocked or unsupported, fail silently
  }
}
