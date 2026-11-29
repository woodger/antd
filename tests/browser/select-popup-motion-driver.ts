import type { Page } from '@playwright/test';
import { advanceTreeSelectMotionFrames, setTreeSelectMotionTime } from './tree-select-motion-metrics.ts';

export type SelectPopupMotionAction =
  | { type: 'open' | 'close' | 'rename' | 'focus' | 'draft' | 'escape' }
  | { type: 'caret'; start: number; end: number }
  | { type: 'query'; value: string; start: number; end: number }
  | { type: 'frames'; count: number }
  | { type: 'seek'; time: number }
  | { type: 'end'; target: 'popup' | 'child'; event: 'animationend' | 'transitionend' };

interface SelectPopupMotionScenario {
  css: 'source' | 'animation' | 'transition' | 'none';
  initialOpen?: boolean;
  repeat?: boolean;
  draft?: boolean;
  reopen?: boolean;
}

/** Exercises first open, an interrupted leave, and a settled close around the same panel. */
export function selectPopupMotionActions(sample: SelectPopupMotionScenario): SelectPopupMotionAction[] {
  const seek: SelectPopupMotionAction = { type: 'seek', time: sample.css === 'source' ? 100 : 500 };
  const event = sample.css === 'transition' ? 'transitionend' : 'animationend';
  const end: SelectPopupMotionAction = { type: 'end', target: 'popup', event };
  const childEnd: SelectPopupMotionAction = { type: 'end', target: 'child', event };
  const actions: SelectPopupMotionAction[] = [{ type: 'focus' }];
  if (!sample.initialOpen) {
    actions.push({ type: 'open' });
  }

  actions.push(
    { type: 'frames', count: 2 }, { type: 'frames', count: 2 }, { type: 'frames', count: 2 },
    seek, childEnd, end, { type: 'frames', count: 4 }
  );
  if (sample.draft !== false) {
    actions.push({ type: 'draft' });
  }

  actions.push({ type: 'close' }, { type: 'frames', count: 4 }, seek);
  if (sample.repeat) {
    actions.push(
      { type: 'open' }, { type: 'frames', count: 6 }, seek,
      { type: 'rename' }, { type: 'frames', count: 2 }, seek, end, { type: 'frames', count: 4 },
      { type: 'close' }, { type: 'frames', count: 4 }, seek
    );
  }

  actions.push(end, { type: 'frames', count: 4 });
  if (sample.repeat || sample.reopen) {
    actions.push({ type: 'open' }, { type: 'frames', count: 6 }, end, { type: 'frames', count: 4 });
  }

  return actions;
}

/** Controls public frames and dispatches actions through the fixture's buttons and DOM. */
export async function actSelectPopupMotion(
  page: Page,
  owner: 'select' | 'cascader' | 'picker',
  action: SelectPopupMotionAction
) {
  const popup = page.locator('.motion-audit-popup');
  const fixture = page.locator(`[data-${owner}-motion-case]`);
  const editor = owner === 'picker'
    ? fixture.locator('.motion-anchor input').first()
    : fixture.getByRole('combobox');
  switch (action.type) {
    case 'open':
    case 'close':
    case 'rename':
      await page.locator(`[data-${owner}-motion-${action.type}]`).dispatchEvent('click');
      break;
    case 'focus':
      await editor.focus();
      break;
    case 'escape':
      await editor.press('Escape');
      break;
    case 'query':
    case 'caret':
      if (action.type === 'query') await editor.fill(action.value);
      await editor.evaluate((node: HTMLInputElement, range) => {
        node.setSelectionRange(range.start, range.end);
      }, action);
      break;
    case 'draft':
      await popup.locator('[data-motion-draft]').evaluate((input: HTMLInputElement) => {
        input.value = 'Saved draft';
        input.setSelectionRange(1, 5);
      });
      break;
    case 'frames':
      await page.evaluate(advanceTreeSelectMotionFrames, action.count);
      break;
    case 'seek':
      await page.evaluate(setTreeSelectMotionTime, action.time);
      break;
    case 'end': {
      const target = action.target === 'popup' ? popup : popup.locator(':scope > :first-child');
      await target.evaluate((node, eventName) => {
        const event = eventName === 'animationend'
          ? new AnimationEvent(eventName, { bubbles: true, animationName: 'consumer-effect' })
          : new TransitionEvent(eventName, { bubbles: true, propertyName: 'transform' });
        node.dispatchEvent(event);
      }, action.event);
      break;
    }
  }
}
