import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-segmented-owner-reference.json' with { type: 'json' };

type Frame = (typeof source.profiles)[number]['frames'][number];
const controls = new Map(Object.entries(source.controls));

// Svelte preserves single arrow requests, focus recovery, checked state after reset,
// and function-binding rejection with an undefined value.
const svelteFrames = new Map<string, Partial<Frame>>([
  ['prop-rejects-arrows/ArrowRight Weekly', { events: [['change', 0, 'month']] }],
  ['prop-rejects-arrows/ArrowRight Monthly', { focus: 'Monthly', events: [['change', 0, 'month']] }],
  ['prop-rejects-arrows/ArrowLeft Monthly', { focus: 'Zero' }],
  ['prop-rejects-arrows/ArrowUp Zero', { focus: 'Zero', events: [['change', 0, 0]] }],
  ['binding-normalizes/ArrowLeft Monthly', { events: [['change', 1, 'week']] }],
  ['release-default/Reset', { checked: ['Weekly'] }],
  ['local-options/Remove month', { focus: 'Final' }],
  ['local-options/Restore month', { focus: 'Final' }],
  ['local-options/Reset', { checked: ['Monthly'], focus: 'Final' }],
  ['empty-initial-options/Reset', { checked: ['Weekly'], form: ['on'] }],
  ['release-refused-by-binding/Weekly', { checked: [], selected: [], form: [] }],
  ['release-refused-by-binding/ArrowRight Weekly', {
    checked: [], selected: [], focus: 'Zero', form: [], events: [['change', 0, 0]]
  }],
  ['release-refused-by-binding/Reset', { checked: [], selected: [], focus: 'Zero', form: [] }]
]);

test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Keeps focus when applying external changes and uses actual pointer and key events on radios. */
async function activate(page: Page, action: string) {
  const control = controls.get(action);
  if (control) {
    await page.locator(control).dispatchEvent('click');
    return;
  }

  const root = page.locator('#owner-segmented');
  const [key, name] = action.split(' ');
  if (name) await root.getByRole('radio', { name, exact: true }).press(key);
  else await root.getByText(action, { exact: true }).click();
}

/** Checks styled selection, native radio state, focus, form data, and the original prop. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const root = document.getElementById('owner-segmented');
    const labels = root?.querySelectorAll('label');
    const selected: string[] = [];
    const checked: string[] = [];
    let focus: string | null = null;

    for (const label of labels ?? []) {
      const title = label.textContent.trim();
      const radio = label.querySelector('input');
      if (label.classList.contains('ant-segmented-item-selected-text')) selected.push(title);
      if (radio?.checked) checked.push(title);
      if (radio === document.activeElement) focus = title;
    }

    const prefix = 'owner-value-';
    const ownerClass = root && [...root.classList].find(name => name.startsWith(prefix));
    const value = ownerClass ? decodeURIComponent(ownerClass.slice(prefix.length)) : null;
    const form = document.querySelector<HTMLFormElement>('#segmented-owner-form');
    const data = new FormData(form ?? undefined);
    const report = document.getElementById('segmented-owner-events');

    return { mounted: Boolean(root), value, selected, checked, focus, form: data.getAll('period'),
      events: JSON.parse(report?.textContent ?? '[]') };
  });
}

for (const { scenario, initial, frames, errors } of source.profiles) {
  test('Segmented preserves native selection and its callbacks during ' + scenario.id, async ({ page }) => {
    expect(errors).toEqual([]);
    await page.goto('/?fixture=segmented-owner&profile=' + scenario.id);
    await expect(page.locator('#segmented-owner-form')).toBeVisible();
    await expect.poll(() => snapshot(page)).toEqual(initial);

    const events: Frame['events'][number][] = [...initial.events];
    let ownerValue = scenario.initial;
    const bindingEvents: unknown[][] = [];

    for (const frame of frames) {
      const { action, events: next, ...state } = {
        ...frame,
        ...svelteFrames.get(scenario.id + '/' + frame.action)
      };
      await test.step(action, async () => {
        await activate(page, action);
        events.push(...next);

        await expect.poll(() => snapshot(page)).toEqual({ ...state, events });
        if (scenario.owner === 'binding') {
          if (action === 'Release') ownerValue = undefined;
          for (const [, , requested] of next) {
            if (!scenario.reject) ownerValue = scenario.substitute ?? requested;
            bindingEvents.push(['write', requested], ['read', ownerValue]);
          }
          await expect(page.locator('#segmented-owner-binding')).toHaveText(JSON.stringify(bindingEvents));
        }
      });
    }
  });
}
