import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
// Mock localStorage for Node test runner
const memoryStore = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => memoryStore.get(k) ?? null,
  setItem: (k: string, v: string) => memoryStore.set(k, v),
  removeItem: (k: string) => memoryStore.delete(k),
  clear: () => memoryStore.clear(),
  length: 0,
  key: () => null,
};

import { useUiStore } from '../stores/ui.store.ts';

describe('useUiStore', () => {
  beforeEach(() => {
    // Reset state before each test
    useUiStore.setState({
      theme: 'dark',
      language: 'en',
      sidebarCollapsed: false,
      reduceMotion: false,
      deletionEffects: true,
    });
  });

  it('initializes with default values', () => {
    const state = useUiStore.getState();
    assert.strictEqual(state.theme, 'dark');
    assert.strictEqual(state.language, 'en');
    assert.strictEqual(state.sidebarCollapsed, false);
    assert.strictEqual(state.reduceMotion, false);
    assert.strictEqual(state.deletionEffects, true);
  });

  it('updates language preference correctly', () => {
    const { setLanguage } = useUiStore.getState();
    assert.strictEqual(useUiStore.getState().language, 'en');
    setLanguage('fa');
    assert.strictEqual(useUiStore.getState().language, 'fa');
    setLanguage('en');
    assert.strictEqual(useUiStore.getState().language, 'en');
  });

  it('updates theme preference correctly', () => {
    const { setTheme } = useUiStore.getState();
    setTheme('light');
    assert.strictEqual(useUiStore.getState().theme, 'light');
    setTheme('dark');
    assert.strictEqual(useUiStore.getState().theme, 'dark');
  });

  it('toggles sidebarCollapsed state between true and false', () => {
    const { toggleSidebar } = useUiStore.getState();
    assert.strictEqual(useUiStore.getState().sidebarCollapsed, false);

    toggleSidebar();
    assert.strictEqual(useUiStore.getState().sidebarCollapsed, true);

    toggleSidebar();
    assert.strictEqual(useUiStore.getState().sidebarCollapsed, false);
  });

  it('updates reduceMotion flag', () => {
    const { setReduceMotion } = useUiStore.getState();
    setReduceMotion(true);
    assert.strictEqual(useUiStore.getState().reduceMotion, true);
    setReduceMotion(false);
    assert.strictEqual(useUiStore.getState().reduceMotion, false);
  });

  it('updates deletionEffects flag', () => {
    const { setDeletionEffects } = useUiStore.getState();
    setDeletionEffects(false);
    assert.strictEqual(useUiStore.getState().deletionEffects, false);
    setDeletionEffects(true);
    assert.strictEqual(useUiStore.getState().deletionEffects, true);
  });
});
