import type { Page } from '@playwright/test';
import { test, expect } from '../test';
import reference from '../../reference/ant-design-select-active-keys-reference.json'
  with { type: 'json' };

const editor = '#select-active-input';
const mutations: Record<string, string> = {
  reorder: '#reorder-keys', drop: '#drop-keys', disable: '#disable-key'
};

/** Reads the active option and only the notifications from the current action. */
function readFrame(page: Page, previousEvents: number) {
  return page.locator(editor).evaluate((node, previousEvents) => {
    if (!(node instanceof HTMLInputElement)) throw new Error('The choice editor is missing');

    const open = node.getAttribute('aria-expanded') === 'true';
    const active = open ? document.querySelector('.ant-select-item-option-active') : undefined;
    const text = active?.textContent?.trim() || null;
    const trace = document.getElementById('select-active-events')?.textContent;
    const events: unknown[][] = JSON.parse(trace ?? '[]');

    return { open, text, input: node.value, focused: node.matches(':focus'),
      events: events.slice(previousEvents) };
  }, previousEvents);
}

/** Updates the list without moving focus away or driving the components' own handlers. */
async function perform(page: Page, step: string) {
  const input = page.locator(editor);
  if (step === 'search') await input.fill('amber');
  else if (step === 'no-match') await input.fill('missing');
  else if (mutations[step]) await page.locator(mutations[step]).dispatchEvent('click');
  else await input.press(step);
}

for (const { profile, frames } of reference.cases) {
  test(`Choice editor matches active keyboard transitions for ${profile.id}`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'select-active-keys' });
    for (const [name, value] of Object.entries(profile)) {
      if (value !== undefined && name !== 'steps') query.set(name, String(value));
    }
    await page.goto('/?' + query);
    await expect(page.locator('#select-active-keys-fixture')).toBeVisible();
    await page.locator(editor).focus();

    const singleSelect = profile.mode === undefined;
    let accepted = profile.retain ? 'outside' : undefined;
    let previousEvents = 0;
    for (const { step, ...frame } of frames) {
      if (step !== 'initial') await perform(page, step);
      await page.evaluate(async () => {
        for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
      });
      const selection = frame.events.find(([name]) => name === 'change');
      const value = selection?.[1];
      if (singleSelect && typeof value === 'string') accepted = value;
      // A closed native single editor carries the plain selected text.
      const expected = singleSelect && !frame.open && accepted !== undefined
        ? { ...frame, input: accepted } : frame;
      await expect.poll(() => readFrame(page, previousEvents), { message: step }).toEqual(expected);
      previousEvents += frame.events.length;
    }
  });
}
