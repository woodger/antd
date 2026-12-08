import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-popup-stretch-reference.json' with { type: 'json' };
import type { renderPopupStretch } from '../fixtures/popup-stretch.server';
import { expect, test } from '../test';
import registry from '../../porting-registry';
import {
  delegatedStretchAnchors, observePopupStretch, popupStretchMotionCss, popupStretchProfiles, type PopupStretchFrame,
  type PopupStretchProfile
} from './popup-stretch-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'no-preference'
});

/** Compares CSS and viewport units at the precision of the measured portal. */
function expectNumbers(actual: number[], expected: number[], tolerance: number, context: string) {
  expect(actual, context).toHaveLength(expected.length);
  for (const [index, value] of expected.entries()) {
    expect(Math.abs(actual[index] - value), `${context} [${index}] ${actual[index]} vs ${value}`)
      .toBeLessThanOrEqual(tolerance);
  }
}

/** Checks dimension ownership independently of the known native shell and projection boundaries. */
function compareStretch(
  profile: PopupStretchProfile,
  actual: PopupStretchFrame[],
  expected: PopupStretchFrame[]
) {
  if (delegatedStretchAnchors[profile]) {
    const live = compareDelegateToAnchor(profile, actual);
    const source = compareDelegateToAnchor(profile, expected);
    expect(live).toEqual(source);
    return;
  }

  expect(actual.map(frame => frame.step)).toEqual(expected.map(frame => frame.step));
  for (const [index, frame] of actual.entries()) {
    const source = expected[index];
    expect(frame.anchor).toEqual(source.anchor);
    // The native Slider keeps the inactive range tooltip's hidden shell.
    if (profile === 'slider-range' && source.boxes.length === 0) {
      expect(frame.boxes).toHaveLength(1);
      expect(frame.boxes[0].visible).toBe(false);
      expect(frame.boxes[0].dimensions).toEqual(['', '', '', '']);
      continue;
    }

    expect(frame.boxes).toHaveLength(source.boxes.length);
    for (const [order, live] of frame.boxes.entries()) {
      const raw = source.boxes[order];
      const context = `${profile} ${frame.step} panel ${order}`;
      // Rounding the painted/content ratio to 0.001 can settle in adjacent CSS values.
      const contentBox = profile === 'tooltip-layers' && ['content-box', 'small'].includes(frame.step);
      const tolerance = profile === 'tooltip-rotated' ? 0.15 : contentBox ? 0.1 : 0.05;
      expect(live.visible, context).toBe(raw.visible);
      // Dropdown paints its trigger minimum through the existing CSS variable.
      const dimensions = profile === 'dropdown' ? ['', '', '', ''] : raw.dimensions;
      expect(live.dimensions).toHaveLength(dimensions.length);
      for (const [axis, value] of dimensions.entries()) {
        const observed = live.dimensions[axis];
        if (value.endsWith('%')) {
          // The native top layer receives the used dimensions from the source portal plane.
          expect(observed).toMatch(/px$/);
          expectNumbers([parseFloat(observed)], [raw.used[axis]], tolerance, `${context} relative axis ${axis}`);
        }
        else if (value.endsWith('px')) {
          expect(observed).toMatch(/px$/);
          expectNumbers([parseFloat(observed)], [parseFloat(value)], tolerance, `${context} inline axis ${axis}`);
        }
        else {
          expect(observed).toBe(value);
        }
      }
      expectNumbers(live.used, raw.used, tolerance, `${context} used CSS size`);
      expectNumbers(live.size, raw.size, tolerance, `${context} painted size`);
      expectNumbers(live.point ?? [], raw.point ?? [], tolerance, `${context} painted origin`);
    }
  }
}

/** Verifies each delegate against its own anchor, including retention while hidden. */
function compareDelegateToAnchor(profile: PopupStretchProfile, frames: PopupStretchFrame[]) {
  // The default bottomLeft Tooltip clamps its painted width to the 34px corner minimum.
  const cornerMinWidth = 34;
  let sampledSize: number[] | undefined;
  for (const frame of frames) {
    const context = `${profile} ${frame.step}`;
    expect(frame.anchor, context).toHaveLength(1);
    expect(frame.boxes, context).toHaveLength(1);
    const [anchor] = frame.anchor;
    const [box] = frame.boxes;
    const [width, height, minWidth, minHeight] = box.dimensions;
    expect([minWidth, minHeight], context).toEqual(['', '']);
    if (box.visible) {
      expect(anchor.every(value => value > 0), context).toBe(true);
      sampledSize = anchor;
      const painted = [Math.max(anchor[0], cornerMinWidth), anchor[1]];
      expectNumbers(box.used, painted, 0.05, `${context} used CSS size`);
      expectNumbers(box.size, painted, 0.05, `${context} painted size`);
    }
    if (sampledSize) {
      expect(width, context).toMatch(/px$/);
      expect(height, context).toMatch(/px$/);
      expectNumbers([parseFloat(width), parseFloat(height)], sampledSize, 0.05, context);
    }
    else {
      expect([width, height], context).toEqual(['', '']);
    }
  }

  return frames.map(frame => ({ step: frame.step, visible: frame.boxes[0].visible }));
}

for (const profile of popupStretchProfiles) {
  test(`${profile} uses the upstream popup sizing contract`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addStyleTag({ content: popupStretchMotionCss });
    await page.addScriptTag({ type: 'module', url: '/popup-stretch.client.ts' });

    compareStretch(profile, await observePopupStretch(page, profile), reference.cases[profile]);
  });
}

test('hydrates a prepared Tooltip before measuring its popup in the scaled portal', async ({ page }) => {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  const cache = await mkdtemp(fileURLToPath(new URL('popup-stretch-hydration-', artifacts)));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir: cache
    });
    const path = fileURLToPath(new URL('../fixtures/popup-stretch.server.ts', import.meta.url));
    const module = await server.ssrLoadModule(path);
    const render: typeof renderPopupStretch = module.renderPopupStretch;
    await page.goto('/select-components-hydration.html?profile=tooltip-scaled&hydrate');
    const root = page.locator('#root');
    await root.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render('tooltip-scaled'));
    const popup = page.locator('.probe-stretch-popup');
    const original = await popup.elementHandle();
    const trigger = page.locator('#probe-stretch-trigger');
    await trigger.focus();
    await page.addScriptTag({ type: 'module', url: '/popup-stretch.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    compareStretch('tooltip-scaled', await observePopupStretch(page, 'tooltip-scaled'),
      reference.cases['tooltip-scaled']);
    expect(await popup.evaluate((node, before) => node === before, original)).toBe(true);
    await original.dispose();
  }
  finally {
    await server?.close();
    await rm(cache, { recursive: true });
  }
});
