import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-picker-focus-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone
});

/** Applies the same focus movement and owner updates as the pinned React fixture. */
async function act(page: Page, action: string, multiple: boolean | undefined) {
  if (action.startsWith('focus-')) {
    await page.locator('#probe-' + action.slice('focus-'.length)).focus();
  }
  else if (action.startsWith('open-')) {
    if (multiple) {
      await page.locator('.probe-owner').dispatchEvent('click');
    }
    else {
      await page.locator('#probe-' + action.slice('open-'.length)).click();
    }
  }
  else if (action !== 'initial') {
    await page.locator('#probe-' + action).dispatchEvent('click');
  }
}

/** Reads actual focus, portal visibility, editor values, and delivered callback arguments. */
function readFrame(page: Page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    const focused = active?.classList.contains('ant-picker-panel-container') ? 'panel'
      : active?.id || active?.localName;
    const panel = document.getElementById('probe-panel-a');
    const editors = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      '#probe-start, #probe-end'
    );
    const output = document.getElementById('probe-events')?.textContent;

    return {
      focused,
      open: Boolean(panel?.getClientRects().length),
      values: Array.from(editors, editor => editor.value),
      events: JSON.parse(output ?? '[]')
    };
  });
}

/** The initially open Native panel uses the enabled endpoint while React starts at the first. */
function reportEnabledEndpoint(events: unknown[][]) {
  return events.map(event => {
    const [name, version, range, keys, target, owner, related] = event;
    if (range === 'start' && owner === 'panel') {
      return [name, version, 'end', keys, target, owner, related];
    }
    return event;
  });
}

for (const { profile, frames } of reference.samples) {
  test(`Picker composite focus follows React for ${profile.id}`, async ({ page }) => {
    await page.goto('/picker-focus.html?profile=' + profile.id);
    const editor = page.locator('#probe-start');
    await expect(editor).toBeAttached();
    const original = await editor.elementHandle();
    const events: unknown[][] = [];
    if (profile.blocked) {
      await expect(editor).toBeDisabled();
      await expect(page.locator('#probe-end')).toHaveAttribute('aria-expanded', 'true');
    }

    for (const { action, events: next, ...state } of frames) {
      await test.step(action, async () => {
        await act(page, action, profile.multiple);
        const expected = profile.blocked ? reportEnabledEndpoint(next) : next;
        events.push(...expected);

        await expect.poll(() => readFrame(page)).toEqual({ ...state, events });
      });
    }

    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
  });
}

test('Composite focus runs alongside the native input hooks', async ({ page }) => {
  await page.goto('/picker-focus.html?profile=range&native');
  const start = page.locator('#probe-start');
  await start.click();
  await page.locator('#probe-panel-a').focus();
  await page.locator('#probe-outside').focus();

  await expect.poll(async () => (await readFrame(page)).events).toEqual([
    ['native-focus', 'probe-start'],
    ['focus', 0, 'start', 'range', 'probe-start', 'probe-start', null],
    ['open', true],
    ['native-blur', 'probe-start'],
    ['blur', 0, 'start', 'range', 'probe-start', 'probe-start', 'probe-panel-a'],
    ['focus', 0, 'start', 'range', 'probe-panel-a', 'panel', 'probe-start'],
    ['blur', 0, 'start', 'range', 'probe-panel-a', 'panel', 'probe-outside'],
    ['open', false]
  ]);
});

test('The accessible multiple picker editor participates in Native focus events', async ({ page }) => {
  await page.goto('/picker-focus.html?profile=multiple-editor&native');
  const editor = page.locator('#probe-start');
  const reactEditor = reference.observations[0].frames.find(frame => frame.action === 'focus-start');
  expect(reactEditor).toMatchObject({ focused: 'body', events: [] });

  await editor.focus();
  await expect(editor).toBeFocused();
  await expect.poll(async () => (await readFrame(page)).events).toEqual([
    ['native-focus', 'probe-start'],
    ['focus', 0, null, '', 'probe-start', 'probe-start', null]
  ]);

  await page.locator('#probe-outside').focus();
  await expect.poll(async () => (await readFrame(page)).events.slice(-2)).toEqual([
    ['native-blur', 'probe-start'],
    ['blur', 0, null, '', 'probe-start', 'probe-start', 'probe-outside']
  ]);
});
