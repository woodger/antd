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
    const expected = reference.cases[profile].map(frame => {
      // The authored CSS lives on the Svelte span. The popup still uses the li within it.
      const styled = profile === 'styled';
      // Eager hidden content sits after the span before the popup first visits its portal.
      const styledChildren = frame.step === 'initial' ? ['SPAN', 'SPAN', 'LI', 'LI']
        : ['SPAN', 'LI', 'LI'];
      // The native direct body keeps the ID that React removes with the default container.
      const directBody = profile === 'body' && frame.popups.length !== 0;
      return {
        ...frame,
        direct: styled ? styledChildren : frame.direct,
        portalTrigger: styled && frame.portalTrigger ? 'LI:' : frame.portalTrigger,
        described: directBody ? [0] : frame.described,
        retained: true,
        focus: frame.step === 'remove-tooltips' || frame.step === 'click-popup' ? 1 : frame.focus
      };
    });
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

  await page.goto('/select-components-hydration.html?profile=styled');
  await page.addScriptTag({ type: 'module', url: '/rate-tooltip-anchor.client.ts' });
  const wrapper = page.locator('#rate-anchor > .authored-trigger');
  const styled = wrapper.getByRole('radio');
  await expect(wrapper).toHaveCSS('display', 'contents');
  await expect(wrapper).toHaveCSS('--probe-trigger', 'red');
  await styled.focus();
  await expect(styled).toHaveAccessibleDescription('Styled first');
  await expect(page.getByRole('tooltip', { name: 'Styled first' })).toBeVisible();
  await expect(wrapper.locator('li')).not.toHaveAttribute('aria-describedby');

  await page.locator('#rate-tooltip-next').dispatchEvent('click');
  await expect(styled).toBeFocused();
  await expect(styled).toHaveAccessibleDescription('Updated first');
  await page.locator('#rate-tooltip-outside').focus();
  await expect(styled).not.toHaveAttribute('aria-describedby');

  await styled.hover();
  await expect(page.getByRole('tooltip', { name: 'Updated first' })).toBeVisible();
});

for (const profile of ['hover', 'styled'] as const) {
  test(`Rate keeps its server-rendered ${profile} stars and focused radio during hydration`, async ({ page }) => {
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
      const { body, head }: { body: string; head: string; } = renderRateTooltipAnchor(profile);
      const params = new URLSearchParams({ profile, hydrate: '' });
      if (profile === 'hover') {
        params.set('native', '');
      }
      await page.goto(`/select-components-hydration.html?${params}`);
      await page.addScriptTag({ type: 'module', url: '/rate-tooltip-anchor.client.ts' });
      const root = page.locator('#root');
      await expect(root).toHaveAttribute('data-hydration-ready', 'true');
      await root.evaluate((node, initial) => {
        document.head.insertAdjacentHTML('beforeend', initial.head);
        node.innerHTML = initial.body;
      }, { body, head });

      const stars = page.locator('#rate-anchor li');
      await expect(stars).toHaveCount(3);
      const originals = await stars.elementHandles();
      const first = stars.nth(0).getByRole('radio');
      await first.focus();
      await root.dispatchEvent('hydrate-rate-tooltips');

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(first).toBeFocused();
      expect(await stars.evaluateAll((nodes, before) =>
        nodes.length === before.length && nodes.every((node, index) => node === before[index]),
      originals)).toBe(true);

      const second = stars.nth(1).getByRole('radio');
      await second.focus();
      await expect(second).toHaveAccessibleDescription('Second');
      await second.press('Enter');
      await expect(second).toHaveAttribute('aria-checked', 'true');
      await expect(page.locator('#rate-tooltip-events')).toHaveText('[["change",2]]');

      if (profile === 'styled') {
        await first.focus();
        await expect(first).toHaveAccessibleDescription('Styled first');
        await expect(page.locator('.authored-trigger')).toHaveCSS('--probe-trigger', 'red');
      }
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
