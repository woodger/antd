import type { Page } from '@playwright/test';
import type { GridScreenMap } from '@woodger/antd';
import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-grid-breakpoint-hook-reference.json' with { type: 'json' };
import { test, expect } from '../test';

const labels = {
  standard: 'Default breakpoints',
  configured: 'Theme breakpoints',
  inherited: 'Inherited breakpoints',
  reset: 'Reset breakpoints'
};

/** Locates a map exposed by a fixture's public Grid hook. */
function output(page: Page, name: string) {
  return page.getByRole('status', { name, exact: true });
}

/** Waits for matchMedia notifications and checks all keys, including inactive breakpoints. */
function expectScreens(page: Page, name: string, expected: GridScreenMap) {
  return expect.poll(async () => {
    const content = await output(page, name).textContent();
    return JSON.parse(content ?? '{}');
  }).toEqual(expected);
}

/** Loads a fresh client fixture with either the standard or the captured custom theme. */
async function mountFixture(page: Page, shifted = false) {
  const query = shifted ? '?shifted' : '';
  await page.goto(`/grid-breakpoint-hook.html${query}`);
  await page.addScriptTag({ type: 'module', url: '/grid-breakpoint-hook.client.ts' });
}

/** Tracks the live browser subscriptions without replacing media query results. */
function recordSubscriptions() {
  const active = new Map<string, number>();
  const matchMedia = window.matchMedia.bind(window);

  window.matchMedia = query => {
    const media = matchMedia(query);
    if (!/^\((min|max)-width: \d+px\)$/.test(query)) {
      return media;
    }

    const events: EventTarget = media;
    const listeners = new Set<EventListenerOrEventListenerObject>();
    const add = events.addEventListener.bind(events);
    const remove = events.removeEventListener.bind(events);

    /** Publishes a count by query so replacements and cleanup are observable in the test. */
    function update(change: number) {
      const count = (active.get(query) ?? 0) + change;
      if (count === 0) {
        active.delete(query);
      }
      else {
        active.set(query, count);
      }
      const counts = Object.fromEntries(active);
      document.documentElement.dataset.gridSubscriptions = JSON.stringify(counts);
    }

    events.addEventListener = (type, listener, options) => {
      add(type, listener, options);
      if (type === 'change' && listener && !listeners.has(listener)) {
        listeners.add(listener);
        update(1);
      }
    };
    events.removeEventListener = (type, listener, options) => {
      remove(type, listener, options);
      if (type === 'change' && listener && listeners.delete(listener)) {
        update(-1);
      }
    };

    return media;
  };
}

test(
  'Grid.useBreakpoint matches the official map at all seven standard boundaries',
  async ({ page }) => {
    await mountFixture(page);

    for (const { width, matches } of reference.standard) {
      await page.setViewportSize({ width, height: 720 });

      await expect(output(page, labels.standard)).toHaveText(JSON.stringify(matches));
      await expect(output(page, labels.standard)).toHaveAttribute('data-md', String(matches.md));
    }
  }
);

test(
  'Grid.useBreakpoint reads configured, inherited and reset screen thresholds',
  async ({ page }) => {
    await mountFixture(page, true);

    for (const { width, configured, reset } of reference.scoped) {
      await page.setViewportSize({ width, height: 720 });

      await expectScreens(page, labels.configured, configured);
      await expectScreens(page, labels.inherited, configured);
      await expectScreens(page, labels.reset, reset);
      await expectScreens(page, labels.standard, reset);
    }
  }
);

test(
  'Grid.useBreakpoint replaces live theme subscriptions and disposes them with the owner',
  async ({ page }) => {
    const { width, before, resizedTo } = reference.providerUpdate;
    const shifted = reference.scoped.find(sample => sample.width === width);
    const resized = reference.scoped.find(sample => sample.width === resizedTo);
    if (!shifted || !resized) {
      throw new Error('The reference must contain fresh themed maps at both widths');
    }

    await page.setViewportSize({ width, height: 720 });
    await page.addInitScript(recordSubscriptions);
    await mountFixture(page);
    const mounted = page.getByRole('checkbox', { name: 'Mount breakpoint probes' });
    const configured = output(page, labels.configured);

    // The observer writes the current query counts on the document element.
    const subscriptions = () => page.evaluate(() =>
      JSON.parse(document.documentElement.dataset.gridSubscriptions ?? '{}'));

    await expectScreens(page, labels.configured, before);
    await expect.poll(subscriptions).toMatchObject({ '(min-width: 768px)': 4 });
    const previous = await configured.elementHandle();

    await page.getByRole('button', { name: 'Shift Grid thresholds' }).click();

    await expectScreens(page, labels.configured, shifted.configured);
    await expectScreens(page, labels.inherited, shifted.configured);
    await expectScreens(page, labels.reset, shifted.reset);
    await expect.poll(subscriptions).toMatchObject({
      '(min-width: 768px)': 2,
      '(min-width: 900px)': 2
    });
    expect(await configured.evaluate((current, old) => current === old, previous)).toBe(true);

    await page.setViewportSize({ width: resizedTo, height: 720 });

    await expectScreens(page, labels.configured, resized.configured);
    await expectScreens(page, labels.standard, resized.reset);

    await page.getByRole('button', { name: 'Restore Grid thresholds' }).click();

    await expectScreens(page, labels.configured, resized.reset);
    await expect.poll(subscriptions).toMatchObject({ '(min-width: 768px)': 4 });

    await mounted.uncheck();

    await expect(configured).toHaveCount(0);
    await expect.poll(subscriptions).toEqual({});

    await mounted.check();

    await expectScreens(page, labels.configured, resized.reset);
    await expect.poll(subscriptions).toMatchObject({ '(min-width: 768px)': 4 });
  }
);

test(
  'Grid.useBreakpoint hydrates the empty map and updates the same node after resize',
  async ({ page }) => {
    const [initial, resized] = reference.standard;
    const cache = await mkdtemp(join(tmpdir(), 'antd-grid-hook-hydration-'));
    let server: ViteDevServer | undefined;
    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir: cache
      });
      const fixturePath = fileURLToPath(new URL('../fixtures/grid-breakpoint-hook.server.ts',
        import.meta.url));
      const module = await server.ssrLoadModule(fixturePath);
      const { head, body } = module.renderGridBreakpointHook();
      await page.setViewportSize({ width: initial.width, height: 720 });
      await page.goto('/grid-breakpoint-hook.html');
      await page.evaluate(({ head, body }) => {
        const target = document.getElementById('root');
        if (!target) {
          throw new Error('The SSR fixture needs a mount target');
        }
        document.head.insertAdjacentHTML('beforeend', head);
        target.innerHTML = body;
      }, { head, body });
      const standard = output(page, labels.standard);
      const previous = await standard.elementHandle();

      await expect(standard).toHaveText(JSON.stringify(reference.ssr.screens));

      await page.addScriptTag({ type: 'module', url: '/grid-breakpoint-hook.client.ts' });
      await expectScreens(page, labels.standard, initial.matches);
      await page.setViewportSize({ width: resized.width, height: 720 });

      await expectScreens(page, labels.standard, resized.matches);
      expect(await standard.evaluate((current, old) => current === old, previous)).toBe(true);
    }
    finally {
      await server?.close();
      await rm(cache, { recursive: true, force: true });
    }
  }
);
