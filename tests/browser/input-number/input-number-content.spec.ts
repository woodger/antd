import type { ElementHandle, Locator, Page } from '@playwright/test';
import reference from '../fixtures/ant-design-input-number-content-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

const stepperSlots = ['prefix', 'suffix', 'action-up', 'action-down'];
const authorSlots = ['prefix', 'suffix'];

/** Reads text and order within the public slots, independent of inter-element whitespace. */
function readFrame(root: Locator, original: (ElementHandle | null)[]) {
  return root.evaluate((control, { stepperSlots, authorSlots, original }) => {
    const input = control.querySelector<HTMLInputElement>('input[role="spinbutton"]');
    const form = control.closest('form');
    if (!input || !form) {
      throw new Error('Missing the InputNumber editor or its form');
    }

    const names = stepperSlots.map(name => '.ant-input-number-' + name);
    const slots = Object.fromEntries(stepperSlots.map((name, index) => {
      const node = control.querySelector(names[index]);
      return [name, node && {
        text: node.textContent,
        parts: Array.from(node.querySelectorAll('[data-part]'), mark =>
          [mark.getAttribute('data-part'), mark.textContent]),
        fallback: Boolean(node.querySelector('svg'))
      }];
    }));
    const order = Array.from(control.querySelectorAll(names.join(',')), node =>
      stepperSlots.find(name => node.classList.contains('ant-input-number-' + name)));
    const parts = authorSlots.map(name => control.querySelector('[data-part="' + name + '"]'));
    const data = new FormData(form);
    const ledger = document.querySelector('#probe-number-events')?.textContent ?? '[]';
    return {
      slots, order, value: input.value, submitted: data.get('weight'), readOnly: input.readOnly,
      focused: document.activeElement === input,
      same: [control, input, ...parts].map((node, index) => node === original[index]),
      events: JSON.parse(ledger) as unknown[][]
    };
  }, { stepperSlots, authorSlots, original });
}

/** Uses pointer and keyboard actions on the same controls as the React capture. */
async function act(action: string, page: Page, root: Locator, input: Locator) {
  switch (action) {
    case 'initial': return;
    case 'increase':
      await root.hover();
      return root.locator('.ant-input-number-action-up').click();
    case 'decrease': return input.press('ArrowDown');
    case 'rename': return page.locator('#probe-change').dispatchEvent('click');
    case 'readonly': return page.locator('#probe-readonly').dispatchEvent('click');
    default: throw new Error(`Unexpected InputNumber action ${action}`);
  }
}

for (const { profile, frames } of reference.cases) {
  test(`InputNumber preserves ${profile.id} slot content and step results`, async ({ page }) => {
    await page.goto('/input-number-content.html?profile=' + profile.id);
    const root = page.locator('.probe-number');
    const input = root.getByRole('spinbutton', { name: 'Weight', exact: true });
    const parts = authorSlots.map(name => root.locator('[data-part="' + name + '"]'));
    const original = await Promise.all([root.elementHandle(), input.elementHandle(), ...parts.map(part =>
      profile.id === 'sentinels' ? null : part.elementHandle())]);
    await expect(root).toHaveCSS('direction', profile.direction);
    const events: unknown[][] = [];

    for (const { action, text: _rootWhitespace, events: emitted, ...frame } of frames) {
      await act(action, page, root, input);
      events.push(...emitted);

      await expect.poll(() => readFrame(root, original), { message: action })
        .toEqual({ ...frame, events });
    }
  });
}
