import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-picker-tag-producer-reference.json' with { type: 'json' };
import type { renderPickerTagProducer } from '../fixtures/picker-tag-producer.server';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/picker-tag-producer.client.ts' };
const { locale, timeZone } = reference.reference;
test.use({ locale, timezoneId: timeZone, reducedMotion: 'reduce' });

type TagView = Pick<typeof reference.removal[number]['before' | 'after'], 'value' | 'tag' | 'summary'>;

/** Compares selected values, authored content, and the built-in overflow count. */
async function checkTagView(page: Page, view: TagView) {
  const form = page.getByRole('form', { name: 'Picker form' });
  const summary = form.locator('[data-picker-selection-rest]:not([inert])');
  await expect(form.getByRole('combobox', { name: 'Picker tags' })).toHaveValue(view.value);
  await expect(form.locator('[data-picker-selection-tag]:not([inert])')).toHaveText(view.tag);
  if (view.summary === null) {
    await expect(summary).toHaveCount(0);
  }
  else {
    await expect(summary).toHaveText(view.summary);
  }
  expect(await form.evaluate((node: HTMLFormElement) => {
    const fields = new FormData(node);
    return fields.get('picker-tags');
  })).toBe(view.value);
}

for (const sample of reference.removal) {
  test(`${sample.id} removes a produced tag with the source selection events`, async ({ page }) => {
    await page.goto(`${route}?family=${sample.id}`);
    await page.addScriptTag(client);
    const input = page.getByRole('combobox', { name: 'Picker tags' });
    await input.focus();
    const original = await input.elementHandle();
    await checkTagView(page, sample.before);

    try {
      await page.getByRole('button', { name: 'Remove selected date' }).click();

      await checkTagView(page, sample.after);
      const events = sample.after.events.map(event => sample.id === 'date' && event[0] === 'calendar'
        ? [...event.slice(0, 3), { source: 'date' }] : event);
      await expect(page.locator('#picker-tag-events')).toHaveText(JSON.stringify(events));
      await expect(input).toBeFocused();
      await expect(input).toHaveAttribute('aria-expanded', 'false');
      expect(await input.evaluate((element, original) => element === original, original)).toBe(true);
    }
    finally {
      await original.dispose();
    }
  });
}

/** Renders the built package in a separate Vite cache for strict hydration. */
async function serverMarkup() {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-picker-tag-producer-'));
  let server: ViteDevServer | undefined;
  try {
    const config = new URL('../vite.config.ts', import.meta.url);
    const entry = new URL('../fixtures/picker-tag-producer.server.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderPickerTagProducer = fixture.renderPickerTagProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates the authored date tag and returns keyboard focus to the field on removal', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?family=date&hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const input = page.getByRole('combobox', { name: 'Picker tags' });
  const button = page.getByRole('button', { name: 'Remove selected date' });
  const [originalInput, originalButton] = await Promise.all([input.elementHandle(), button.elementHandle()]);

  try {
    await page.addScriptTag(client);
    await expect(root).toHaveAttribute('data-hydrated', 'true');
    expect(await input.evaluate((node, original) => node === original, originalInput)).toBe(true);
    expect(await button.evaluate((node, original) => node === original, originalButton)).toBe(true);
    await button.press('Enter');

    await expect(input).toHaveValue('2025/02/19');
    await expect(input).toBeFocused();
  }
  finally {
    await Promise.all([originalInput.dispose(), originalButton.dispose()]);
  }
});

test('measures authored tags in responsive mode and keeps all dates in the field', async ({ page }) => {
  await page.goto(`${route}?family=date&responsive`);
  await page.addScriptTag(client);
  const form = page.getByRole('form', { name: 'Picker form' });
  const tags = form.getByRole('button', { name: 'Remove selected date' });
  const visibleSummary = form.locator('[data-picker-selection-rest]:not([inert])');
  const input = form.getByRole('combobox', { name: 'Picker tags' });
  await input.focus();
  await expect(visibleSummary).toHaveCount(1);
  await expect(tags).not.toHaveCount(2);

  await form.evaluate(node => { node.style.width = '420px'; });

  await expect(tags).toHaveCount(2);
  await expect(visibleSummary).toHaveCount(0);
  await expect(input).toHaveValue('2025/01/03,2025/02/19');
  await expect(input).toBeFocused();
});
