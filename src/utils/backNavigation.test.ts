import test from 'node:test';
import assert from 'node:assert/strict';
import { decideBackAction, EXIT_CONFIRM_WINDOW_MS } from './backNavigation';

test('closes topmost open modal before navigating away', () => {
  const res = decideBackAction({
    openModalIds: ['ios-guide', 'confirm-dialog'],
    currentView: 'home',
    isPreviewingDraft: false,
    lastHomeBackAt: 1000,
    nowMs: 1200,
  });
  assert.deepEqual(res, { action: 'close-modal', modalId: 'confirm-dialog' });
});

test('steps back from category or admin page to home', () => {
  assert.deepEqual(
    decideBackAction({
      openModalIds: [],
      currentView: 'category',
      isPreviewingDraft: false,
      lastHomeBackAt: null,
      nowMs: 5000,
    }),
    { action: 'navigate-home' },
  );

  assert.deepEqual(
    decideBackAction({
      openModalIds: [],
      currentView: 'admin',
      isPreviewingDraft: false,
      lastHomeBackAt: null,
      nowMs: 5000,
    }),
    { action: 'navigate-home' },
  );
});

test('steps gracefully out of draft preview mode', () => {
  assert.deepEqual(
    decideBackAction({
      openModalIds: [],
      currentView: 'category',
      isPreviewingDraft: true,
      lastHomeBackAt: null,
      nowMs: 5000,
    }),
    { action: 'navigate-home' },
  );

  assert.deepEqual(
    decideBackAction({
      openModalIds: [],
      currentView: 'home',
      isPreviewingDraft: true,
      lastHomeBackAt: null,
      nowMs: 5000,
    }),
    { action: 'exit-preview' },
  );
});

test('on Home: first back shows subtle toast, second within window exits, expired press shows toast again', () => {
  const first = decideBackAction({
    openModalIds: [],
    currentView: 'home',
    isPreviewingDraft: false,
    lastHomeBackAt: null,
    nowMs: 10_000,
  });
  assert.deepEqual(first, { action: 'show-exit-toast', timestamp: 10_000 });

  const secondWithinWindow = decideBackAction({
    openModalIds: [],
    currentView: 'home',
    isPreviewingDraft: false,
    lastHomeBackAt: 10_000,
    nowMs: 10_000 + EXIT_CONFIRM_WINDOW_MS - 300,
  });
  assert.deepEqual(secondWithinWindow, { action: 'allow-exit' });

  const secondAfterWindow = decideBackAction({
    openModalIds: [],
    currentView: 'home',
    isPreviewingDraft: false,
    lastHomeBackAt: 10_000,
    nowMs: 10_000 + EXIT_CONFIRM_WINDOW_MS + 500,
  });
  assert.deepEqual(secondAfterWindow, {
    action: 'show-exit-toast',
    timestamp: 10_000 + EXIT_CONFIRM_WINDOW_MS + 500,
  });
});
