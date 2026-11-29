import type { Page } from '@playwright/test';
import type { CascaderMotionCase } from './fixtures/cascader-motion-cases.ts';
import { advanceTreeSelectMotionFrames, setTreeSelectMotionTime } from './tree-select-motion-metrics.ts';

export type CascaderMotionAction =
  | { type: 'open' | 'close' | 'rename' | 'focus' | 'draft' }
  | { type: 'frames'; count: number }
  | { type: 'seek'; time: number }
  | { type: 'end'; target: 'popup' | 'draft'; event: 'animationend' | 'transitionend' };

/** Exercises first open, an interrupted leave, and a settled close around the same panel. */
export function cascaderMotionActions(sample: CascaderMotionCase): CascaderMotionAction[] {
  const seek: CascaderMotionAction = { type: 'seek', time: sample.css === 'source' ? 100 : 500 };
  const event = sample.css === 'transition' ? 'transitionend' : 'animationend';
  const end: CascaderMotionAction = { type: 'end', target: 'popup', event };
  const childEnd: CascaderMotionAction = { type: 'end', target: 'draft', event };
  const actions: CascaderMotionAction[] = [{ type: 'focus' }];
  if (!sample.initialOpen) {
    actions.push({ type: 'open' });
  }

  actions.push(
    { type: 'frames', count: 2 }, { type: 'frames', count: 2 }, { type: 'frames', count: 2 },
    seek, childEnd, end, { type: 'frames', count: 4 }, { type: 'draft' },
    { type: 'close' }, { type: 'frames', count: 4 }, seek
  );
  if (sample.repeat) {
    actions.push(
      { type: 'open' }, { type: 'frames', count: 6 }, seek,
      { type: 'rename' }, { type: 'frames', count: 2 }, seek, end, { type: 'frames', count: 4 },
      { type: 'close' }, { type: 'frames', count: 4 }, seek
    );
  }

  actions.push(end, { type: 'frames', count: 4 });
  if (sample.repeat) {
    actions.push({ type: 'open' }, { type: 'frames', count: 6 }, end, { type: 'frames', count: 4 });
  }

  return actions;
}

/** Controls public frames and dispatches actions through the fixture's buttons and DOM. */
export async function actCascaderMotion(page: Page, action: CascaderMotionAction) {
  const popup = page.locator('.motion-audit-popup');
  switch (action.type) {
    case 'open':
    case 'close':
    case 'rename':
      await page.locator(`[data-cascader-motion-${action.type}]`).dispatchEvent('click');
      break;
    case 'focus':
      await page.getByRole('combobox', { name: 'Cascader motion', exact: true }).focus();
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
      const target = action.target === 'popup' ? popup : popup.locator('[data-motion-draft]');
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
