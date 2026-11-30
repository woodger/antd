import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-badge-ribbon-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads direct child content, the ribbon slots and the owner's focus and click state. */
function readFrame(wrapper: Locator, prefix: string, original: ElementHandle[]) {
  return wrapper.evaluate((node, { prefix, original }) => {
    const owner = node.querySelector('[data-probe-owner]');
    const detail = node.querySelector('[data-probe-details]');
    const caption = node.querySelector<HTMLElement>('.probe-caption');
    const indicator = node.querySelector<HTMLElement>('.probe-indicator');
    if (!owner || !detail || !caption || !indicator) {
      throw new Error('Missing ribbon content or semantic slot');
    }

    return {
      children: [owner.textContent, detail.textContent],
      authoredCaption: caption.querySelector('[data-probe-caption]')?.textContent ?? null,
      text: caption.textContent,
      inline: [caption.style.outlineOffset, indicator.style.top],
      classes: [
        indicator.classList.contains(prefix),
        caption.classList.contains(prefix + '-content'),
        Boolean(indicator.querySelector('.' + prefix + '-corner'))
      ],
      focused: owner === document.activeElement,
      same: [node, owner, caption].every((element, index) => element === original[index]),
      events: Number(document.getElementById('probe-events')?.textContent)
    };
  }, { prefix, original });
}

for (const { profile, frames } of reference.cases) {
  test('Badge.Ribbon renders structured caption and children for ' + profile.id, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await page.addScriptTag({ type: 'module', url: '/badge-ribbon-content.client.ts' });
    const wrapper = page.locator('.probe-wrapper');
    const owner = wrapper.locator('[data-probe-owner]');
    await owner.focus();
    const original = await Promise.all(
      [wrapper, owner, wrapper.locator('.probe-caption')].map(target => target.elementHandle())
    );

    await expect.poll(() => readFrame(wrapper, profile.prefix, original)).toEqual(frames[0]);
    await setStylePhase(page, 1);
    await expect.poll(() => readFrame(wrapper, profile.prefix, original)).toEqual(frames[1]);

    await owner.click();

    await expect.poll(() => readFrame(wrapper, profile.prefix, original)).toEqual(frames[2]);
  });
}

test('Badge.Ribbon hydrates the focused owner and authored caption in place', async ({ page }) => {
  const sample = reference.cases.find(sample => sample.profile.id === 'start-rtl');
  if (!sample) {
    throw new Error('Missing RTL Ribbon reference');
  }

  const { profile, frames } = sample;
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-badge-ribbon-hydration-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/badge-ribbon-content.server.ts', import.meta.url);
    const { renderRibbonContent } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderRibbonContent(profile.id) as { body: string; head: string; };

    await page.goto(`/select-components-hydration.html?profile=${profile.id}&hydrate`);
    await page.addScriptTag({ type: 'module', url: '/badge-ribbon-content.client.ts' });
    const root = page.locator('#root');
    await expect(root).toHaveAttribute('data-hydration-ready', 'true');
    await root.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });

    const wrapper = root.locator('.probe-wrapper');
    const owner = wrapper.locator('[data-probe-owner]');
    const original = await Promise.all(
      [wrapper, owner, wrapper.locator('.probe-caption')].map(target => target.elementHandle())
    );
    await owner.focus();
    await expect.poll(() => readFrame(wrapper, profile.prefix, original)).toEqual(frames[0]);

    await root.dispatchEvent('hydrate-ribbon');

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect.poll(() => readFrame(wrapper, profile.prefix, original)).toEqual(frames[0]);
    await setStylePhase(page, 1);
    await expect.poll(() => readFrame(wrapper, profile.prefix, original)).toEqual(frames[1]);
    await page.keyboard.press('Enter');
    await expect.poll(() => readFrame(wrapper, profile.prefix, original)).toEqual(frames[2]);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
