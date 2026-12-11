import { expect, test } from '../test';
import reference from '../fixtures/ant-design-rate-tooltip-anchor-reference.json' with { type: 'json' };
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { observeRateTooltipAnchors, rateTooltipProfiles } from './rate-tooltip-anchor-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of rateTooltipProfiles) {
  test(`Rate keeps the source star anchor for ${profile} tooltips`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/rate-tooltip-anchor.client.ts' });

    const frames = await observeRateTooltipAnchors(page, profile);
    // React remounts the stars when tooltip composition changes. The native list keeps its stars.
    // Native Tooltip also preserves the rating's focus on a noninteractive popup click.
    const expected = reference.cases[profile].map(frame => ({
      ...frame,
      retained: true,
      focus: frame.step === 'remove-tooltips' || frame.step === 'click-popup' ? 1 : frame.focus
    }));
    expect(frames).toEqual(expected);
    if (profile === 'hover') {
      await expect(page.locator('[role="tooltip"]')).toHaveCount(0);
    }
  });
}

test('Rate keeps a keyboard description and the authored tooltip trigger styles', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=hover&native');
  await page.addScriptTag({ type: 'module', url: '/rate-tooltip-anchor.client.ts' });
  const first = page.getByRole('radio', { name: '1', exact: true });
  await first.focus();
  await expect(first).toHaveAccessibleDescription('First');
  await first.hover();
  await page.mouse.move(10, 10);
  await expect(first).toHaveAccessibleDescription('First');
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
  await expect(first).toHaveAccessibleDescription('');

  await page.goto('/select-components-hydration.html?profile=hover&styled');
  await page.addScriptTag({ type: 'module', url: '/rate-tooltip-anchor.client.ts' });
  const wrapper = page.locator('#rate-anchor > .authored-trigger');
  await expect(wrapper).toHaveCSS('display', 'contents');
  await expect(wrapper).toHaveCSS('--probe-trigger', 'red');
  await wrapper.getByRole('radio').hover();
  await expect(page.getByRole('tooltip', { name: 'Styled first' })).toBeVisible();
});

test('Rate keeps its server-rendered stars and focused radio during hydration', async ({ page }) => {
  const cache = new URL('../../../.upstream/artifacts/rate-anchor-hydration-', import.meta.url);
  const cacheDir = await mkdtemp(fileURLToPath(cache));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/rate-tooltip-anchor.server.ts', import.meta.url);
    const { renderRateTooltipAnchor } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head }: { body: string; head: string; } = renderRateTooltipAnchor();
    await page.goto('/select-components-hydration.html?profile=hover&native&hydrate');
    await page.addScriptTag({ type: 'module', url: '/rate-tooltip-anchor.client.ts' });
    const root = page.locator('#root');
    await expect(root).toHaveAttribute('data-hydration-ready', 'true');
    await root.evaluate((node, initial) => {
      document.head.insertAdjacentHTML('beforeend', initial.head);
      node.innerHTML = initial.body;
    }, { body, head });

    const stars = page.locator('#rate-anchor > li');
    await expect(stars).toHaveCount(3);
    const originals = await stars.elementHandles();
    const first = stars.nth(0).getByRole('radio');
    await first.focus();
    await root.dispatchEvent('hydrate-rate-tooltips');

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(first).toBeFocused();
    expect(await stars.evaluateAll((nodes, before) =>
      nodes.length === before.length && nodes.every((node, index) => node === before[index]), originals))
      .toBe(true);

    const second = stars.nth(1).getByRole('radio');
    await second.focus();
    await expect(second).toHaveAccessibleDescription('Second');
    await second.press('Enter');
    await expect(second).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#rate-tooltip-events')).toHaveText('[["change",2]]');
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
