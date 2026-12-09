export const EXIT_CONFIRM_WINDOW_MS = 2500;
export const EXIT_TOAST_MESSAGE = 'اضغط رجوع مرة أخرى لإغلاق التطبيق';

export type BackRouteView = 'home' | 'category' | 'admin';

export type BackDecision =
  | { action: 'close-modal'; modalId: string }
  | { action: 'exit-preview' }
  | { action: 'navigate-home' }
  | { action: 'show-exit-toast'; timestamp: number }
  | { action: 'allow-exit' };

export interface BackDecisionInput {
  openModalIds: string[];
  currentView: BackRouteView;
  isPreviewingDraft: boolean;
  lastHomeBackAt: number | null;
  nowMs: number;
  windowMs?: number;
}

/**
 * Pure decision function for mobile/browser hardware back button presses.
 * Priority:
 * 1. Close topmost open modal/dialog.
 * 2. If in category view while previewing draft, step back to preview home;
 *    if on preview home, exit preview back to admin.
 * 3. If on any sub-page (category/admin), step back to Home.
 * 4. On Home: first press shows subtle toast without exiting; second press within window exits.
 */
export function decideBackAction(input: BackDecisionInput): BackDecision {
  const windowMs = input.windowMs ?? EXIT_CONFIRM_WINDOW_MS;

  if (input.openModalIds.length > 0) {
    const topModalId = input.openModalIds[input.openModalIds.length - 1];
    return { action: 'close-modal', modalId: topModalId };
  }

  if (input.isPreviewingDraft) {
    if (input.currentView === 'category') {
      return { action: 'navigate-home' };
    }
    return { action: 'exit-preview' };
  }

  if (input.currentView !== 'home') {
    return { action: 'navigate-home' };
  }

  if (
    input.lastHomeBackAt !== null &&
    input.nowMs - input.lastHomeBackAt <= windowMs
  ) {
    return { action: 'allow-exit' };
  }

  return { action: 'show-exit-toast', timestamp: input.nowMs };
}
