import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-slider-trigger-events-reference.json' with { type: 'json' };
import type { renderSliderTriggerEvents } from '../fixtures/slider-trigger-events.server';
import registry from '../../porting-registry';
import {
  observeSliderTriggerEvents, sliderTriggerProfiles, type SliderTriggerProfile
} from './slider-trigger-events-driver';

/** Projects the React capture onto the native range input's event types and activation rules. */
function expectedEvents(profile: SliderTriggerProfile) {
  const captured: Record<string, { values: number[]; events: { event: string; }[]; }> =
    reference.cases[profile];
  return Object.fromEntries(Object.entries(captured).map(([name, frame]) => {
    const { values } = frame;
    // A disabled native input declines click() before the event reaches its handlers.
    if (profile === 'disabled' && name === 'activate') return [name, { values, events: [] }];

    const events = frame.events.map(entry => {
      if (entry.event === 'focus' || entry.event === 'blur') {
        return { ...entry, type: entry.event };
      }
      if (entry.event === 'enter' || entry.event === 'leave') {
        const native = entry.event === 'enter' ? 'mouseenter' : 'mouseleave';
        return { ...entry, type: profile === 'pinned-range' ? native : 'mousemove' };
      }
      if (entry.event === 'down' && profile === 'pinned-range') {
        return { ...entry, type: 'pointerdown', prevented: true };
      }
      return entry;
    });
    return [name, { values, events }];
  }));
}

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone
});

for (const profile of sliderTriggerProfiles) {
  test.describe(profile, () => {
    test.use({ hasTouch: profile.startsWith('touch') });

    test('delivers native Slider tooltip trigger callbacks', async ({ page }) => {
      expect(reference.reference).toMatchObject({
        version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
      });
      await page.goto(`/select-components-hydration.html?profile=${profile}`);
      await page.addScriptTag({ type: 'module', url: '/slider-trigger-events.client.ts' });

      expect(await observeSliderTriggerEvents(page, profile)).toEqual(expectedEvents(profile));
    });
  });
}

test('hydrates the native range handles with their Tooltip listeners', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-slider-trigger-events-'));
  let server: ViteDevServer | undefined;

  try {
    const config = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/slider-trigger-events.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(fixture));
    const render: typeof renderSliderTriggerEvents = module.renderSliderTriggerEvents;
    await page.goto('/select-components-hydration.html?profile=pinned-range&hydrate');
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render('pinned-range'));
    const input = page.getByRole('slider').first();
    const original = await input.elementHandle();
    const outside = page.locator('#slider-events-outside');
    await outside.focus();
    await page.addScriptTag({ type: 'module', url: '/slider-trigger-events.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(outside).toBeFocused();
    expect(await observeSliderTriggerEvents(page, 'pinned-range')).toEqual(expectedEvents('pinned-range'));
    expect(await input.evaluate((node, before) => node === before, original)).toBe(true);
    await original.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { force: true, recursive: true });
  }
});
