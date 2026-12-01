import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-picker-authored-focus-reference.json' with { type: 'json' };
import type { PickerAuthoredFocusProfile } from '../fixtures/PickerAuthoredFocusFixture.svelte';
import { expect, test } from '../test';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timezone
});

const fixedTime = new Date(reference.reference.time);
type SourceFrame = typeof reference.samples[number]['frames'][number];

/** The fixture imports the current declarations and components through the public package. */
async function open(page: Page, profile: PickerAuthoredFocusProfile) {
  const query = new URLSearchParams({ profile: JSON.stringify(profile) });
  await page.clock.setFixedTime(fixedTime);
  await page.goto('/picker-authored-focus.html?' + query);
  await expect(page.locator('#probe-start')).toBeAttached();
}

/** Uses actual pointer gestures and keys for the state they establish in the browser. */
async function perform(page: Page, [action, name]: string[]) {
  if (action === 'initial') return;
  if (action === 'key') {
    await page.keyboard.press(name);
    return;
  }
  if (action === 'type') {
    await page.keyboard.press('End');
    await page.keyboard.type(name);
    return;
  }

  const target = page.locator('#probe-' + name);
  switch (action) {
    case 'focus': await target.focus(); break;
    case 'tap': await target.tap(); break;
    case 'remove': await target.dispatchEvent('click'); break;
    default: {
      const inner = name.endsWith('-button') || name.endsWith('-tab') ? target.locator('span') : target;
      await inner.click();
    }
  }
}

/** Reads the active element, callback sequence, and typed text in both kinds of editor. */
function readFrame(page: Page) {
  return page.evaluate(() => {
    const part = window.pickerAuthoredFocusPart;
    const popup = document.querySelector('[data-picker-popup]:not([hidden]):not([inert])');
    const inputs = document.querySelectorAll<HTMLInputElement>('#probe-start,#probe-end');
    const fields = document.querySelectorAll('[data-probe-widgets] input, [contenteditable]');
    const log = document.getElementById('probe-events')?.textContent;

    return {
      open: Boolean(popup), focus: part(document.activeElement),
      values: Array.from(inputs, node => node.value),
      widgets: Array.from(fields).filter(node => node.getClientRects().length > 0).map(node => {
        const value = node instanceof HTMLInputElement ? node.value : node.textContent;
        return [part(node), value];
      }),
      events: JSON.parse(log ?? '[]')
    };
  });
}

/** The direct time aliases report editor events. Outside pointerdown closes the native popup. */
function nativeEvents(profile: PickerAuthoredFocusProfile, frame: SourceFrame) {
  if (profile.kind === 'time') {
    return frame.events.filter(([name, , owner]) => (
      (name !== 'focus' && name !== 'blur') || owner !== 'popup'
    ));
  }

  const [action, target] = frame.step;
  if (action === 'remove') {
    // Svelte reports the native blur when the focused node leaves the DOM.
    const control = profile.remove === 'footer' ? 'footer-button' : 'panel-button';
    const endpoint = profile.kind === 'range' ? 'end' : null;
    return [...frame.events, ['blur', control, 'popup', null, endpoint]];
  }
  if ((action === 'click' || action === 'tap') && target === 'outside') {
    // Hiding the popover blurs the control before the outside button receives focus.
    const [blur, close] = frame.events;
    return [close, ['blur', blur[1], blur[2], null, blur[4]]];
  }

  return frame.events;
}

for (const sample of reference.samples) {
  const profile = sample.profile as PickerAuthoredFocusProfile;
  test.describe(profile.id, () => {
    test.use({ hasTouch: Boolean(profile.touch) });

    test('preserves authored control focus and event order', async ({ page }) => {
      await open(page, profile);
      const events: unknown[][] = [];

      for (const source of sample.frames) {
        const { step, open, focus, values, widgets } = source;
        await test.step(step.join(' '), async () => {
          await perform(page, step);
          events.push(...nativeEvents(profile, source));
          await expect.poll(() => readFrame(page)).toEqual({ open, focus, values, widgets, events });
        });
      }
    });
  });
}

test('keeps the library editor focused when navigating the wrapped calendar', async ({ page }) => {
  await open(page, { id: 'default-date-navigation', kind: 'date', panel: 'wrap' });
  const editor = page.locator('#probe-start');
  await editor.click();
  const panel = page.locator('[data-picker-popup]');

  await panel.locator('.ant-picker-header-next-btn').click();

  await expect(editor).toBeFocused();
  await expect(panel).toBeVisible();
});

test('keeps the library editor focused when selecting the original clock cell', async ({ page }) => {
  await open(page, { id: 'default-clock-control', kind: 'time', cell: 'time' });
  const editor = page.locator('#probe-start');
  await editor.click();
  const panel = page.locator('[data-picker-popup]');

  await panel.getByRole('button', { name: 'minute 14', exact: true }).click();

  await expect(editor).toBeFocused();
  await expect(panel).toBeVisible();
});

test('hydrates an open picker and focuses its original authored control', async ({ page }) => {
  const profile: PickerAuthoredFocusProfile = {
    id: 'hydrated-range', kind: 'range', defaultOpen: true, panel: 'wrap', footer: true
  };
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-picker-authored-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/picker-authored-focus.server.ts', import.meta.url);
    const { renderPickerAuthoredFocus } = await server.ssrLoadModule(fileURLToPath(entry));
    const { body, head } = renderPickerAuthoredFocus(profile);
    const query = new URLSearchParams({ profile: JSON.stringify(profile), hydrate: '' });

    await page.clock.setFixedTime(fixedTime);
    await page.goto('/picker-authored-focus.html?' + query);
    await page.evaluate(({ body, head }) => {
      const root = document.getElementById('root');
      if (!root) throw new Error('Missing server root');

      document.head.insertAdjacentHTML('beforeend', head);
      root.innerHTML = body;
    }, { body, head });

    const editor = page.locator('#probe-end');
    const button = page.locator('#probe-footer-button');
    const previousEditor = await editor.elementHandle();
    const previousButton = await button.elementHandle();

    await page.evaluate(() => window.hydratePickerAuthoredFocus?.());
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await editor.click();
    await button.locator('span').click();

    await expect(button).toBeFocused();
    await expect(page.locator('[data-picker-popup]')).toBeVisible();
    expect(await editor.evaluate((node, previous) => node === previous, previousEditor)).toBe(true);
    expect(await button.evaluate((node, previous) => node === previous, previousButton)).toBe(true);
    expect((await readFrame(page)).events.slice(-2)).toEqual([
      ['focus', 'footer-button', 'popup', 'end', 'end'], ['action', 'footer-button']
    ]);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
