import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-standalone-multiple-time-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

/** Reads the visible selection, cascade, form value, and ordered callback ledger. */
function readFrame(root: Locator, original: ElementHandle[]) {
  return root.evaluate((node, original) => {
    const input = node.querySelector('input');
    const form = node.closest('form');
    if (!input || !form) {
      throw new Error('Missing the multiple TimePicker editor or its form');
    }

    const style = getComputedStyle(node);
    const data = new FormData(form);
    const ledger = document.querySelector('#probe-time-events')?.textContent ?? '[]';
    return {
      tags: Array.from(node.querySelectorAll('.ant-picker-selection-item-content'), tag => tag.textContent),
      open: input.getAttribute('aria-expanded') === 'true',
      same: [node, input].map((element, index) => element === original[index]),
      field: { value: input.value, name: input.name, data: data.get('time') },
      appearance: {
        layers: Array.from(node.classList).filter(name => name.startsWith('probe-layer-')).sort(),
        filled: node.classList.contains('ant-picker-filled'),
        radius: style.borderTopLeftRadius,
        padding: style.paddingInlineStart
      },
      events: JSON.parse(ledger) as unknown[][]
    };
  }, original);
}

/** Performs the same panel and tag interactions used for the source frames. */
async function act(action: string, root: Locator, popup: Locator) {
  switch (action) {
    case 'initial': return;
    case 'open': return root.click();
    case 'hour': return popup.getByRole('button', { name: 'hour 16', exact: true }).click();
    case 'confirm': return popup.locator('.ant-picker-ok button').click();
    case 'remove': return root.locator('[data-picker-tag-remove]').first().click();
    case 'clear': return root.locator('[data-picker-clear]').click();
    default: throw new Error(`Unexpected multiple TimePicker action ${action}`);
  }
}

for (const { profile, frames } of reference.cases) {
  test(`standalone TimePicker keeps its multiple selection and wrapper styles for ${profile.id}`,
    async ({ page }) => {
      const time = new Date('2024-09-15T12:34:56.789Z');
      await page.clock.setFixedTime(time);
      const path = '/standalone-multiple-time.html';
      await page.goto(path + (profile.controlled ? '?controlled' : ''));

      const root = page.locator('.probe-time');
      const input = root.locator('input');
      const popup = page.getByRole('dialog');
      const original = await Promise.all([root.elementHandle(), input.elementHandle()]);
      await expect(page.locator('#probe-time-ref')).toHaveText('DIV');
      await expect(root).toHaveCSS('direction', profile.direction);
      const events: unknown[][] = [];

      for (const { action, field, events: emitted, ...frame } of frames) {
        await act(action, root, popup);

        // The native clear contract reports an empty selection, including for an uncontrolled field.
        if (action === 'clear' && !profile.controlled) {
          expect(emitted[0]).toEqual(['calendar', [null, null], ['', ''], {}]);
          events.push(['calendar', [], [], {}], ...emitted.slice(1));
        }
        else {
          events.push(...emitted);
        }

        await expect.poll(() => readFrame(root, original)).toEqual({
          ...frame, field: { value: field.value, name: 'time', data: field.value }, events
        });
      }

      await expect(input).toBeFocused();
      await expect(popup).toHaveCount(0);
    }
  );
}
