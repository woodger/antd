import type { ElementHandle, Locator, Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-collapse-height-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, reducedMotion: 'no-preference' });

type Sample = typeof reference.samples[number];
type SourceFrame = Sample['initial' | 'afterClose' | 'afterReopen'];
type Draft = ElementHandle<HTMLElement | SVGElement> | null;

/** Starts reading the phase class and styles of the actual panel painted by the browser. */
async function watchPhases(form: Locator, name: string) {
  await form.evaluate((node, name) => {
    if (!(node instanceof HTMLFormElement)) {
      throw new Error('Missing the Collapse motion fixture form');
    }

    const fixture = node;
    const frames: unknown[] = [];
    function collect() {
      const panel = fixture.querySelector<HTMLElement>('[data-collapse-panel]');
      if (!panel) {
        return;
      }

      const step = ['enter-start', 'enter-active', 'leave-start', 'leave-active', 'appear-active']
        .find(value => panel.classList.contains(name + '-' + value));
      if (!step || fixture.dataset.lastPhase === step) {
        return;
      }

      const draft = fixture.querySelector<HTMLInputElement>('#probe-draft');
      const trigger = fixture.querySelector('[data-collapse-trigger]');
      const events = fixture.querySelector('#probe-events')?.textContent;
      const style = getComputedStyle(panel);
      const data = new FormData(fixture);
      frames.push({
        step,
        height: panel.style.height,
        opacity: panel.style.opacity,
        transitionProperty: style.transitionProperty,
        transitionDuration: style.transitionDuration,
        timing: style.transitionTimingFunction,
        overflow: style.overflow,
        shown: style.display !== 'none',
        expanded: trigger?.getAttribute('aria-expanded') === 'true',
        draft: draft?.value ?? null,
        form: [...data],
        events: JSON.parse(events ?? '[]')
      });
      fixture.dataset.lastPhase = step;
      fixture.dataset.phases = JSON.stringify(frames);
    }

    const observer = new MutationObserver(collect);
    observer.observe(fixture, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style']
    });
  }, name);
}

/** Checks the displayed value, callback order, and the native form's current fields. */
function readFrame(form: Locator, previous: Draft) {
  return form.evaluate((node, previous) => {
    if (!(node instanceof HTMLFormElement)) {
      throw new Error('Missing the Collapse motion fixture form');
    }

    const draft = node.querySelector<HTMLInputElement>('#probe-draft');
    const panel = node.querySelector<HTMLElement>('[data-collapse-panel]');
    const trigger = node.querySelector('[data-collapse-trigger]');
    const events = node.querySelector('#probe-events')?.textContent;
    if (!panel) {
      throw new Error('Missing the stable Collapse panel');
    }

    const data = new FormData(node);
    return {
      shown: getComputedStyle(panel).display !== 'none',
      draft: draft?.value ?? null,
      sameDraft: draft && previous ? draft === previous : null,
      expanded: trigger?.getAttribute('aria-expanded') === 'true',
      form: [...data],
      events: JSON.parse(events ?? '[]')
    };
  }, previous);
}

/** Keeps real CSS leave animations active while the test interrupts or reopens the panel. */
async function pauseLeave(page: Page, name: string) {
  const leaving = page.locator('.' + name + '-leave-active');
  await expect.poll(() => leaving.evaluateAll(panels => {
    const animations = panels.flatMap(panel => panel.getAnimations());
    for (const animation of animations) animation.pause();
    return animations.length;
  })).toBeGreaterThan(0);
}

/** Compares a finished frame. The Native panel element persists to keep aria-controls valid. */
async function expectFrame(form: Locator, source: SourceFrame, previous: Draft = null) {
  const { present: _present, samePanel: _samePanel, phase: _phase, ...frame } = source;
  const panel = form.locator('[data-collapse-panel]');
  await expect.poll(() => panel.evaluate(node => node.style.height)).toBe('');
  await expect.poll(() => readFrame(form, previous)).toEqual(frame);
}

for (const { profile, initial, phases, afterClose, afterReopen } of reference.samples) {
  test(`Collapse follows the pinned height phases for ${profile.name}`, async ({ page }) => {
    await page.goto('/collapse-height.html?profile=' + profile.name);
    const form = page.locator('#probe-form');
    const panel = form.locator('[data-collapse-panel]');
    const trigger = form.getByRole('button', { name: 'Section', exact: true });
    const draft = form.locator('#probe-draft');
    await expect(trigger).toBeVisible();
    const panelId = await panel.getAttribute('id');
    await expect(trigger).toHaveAttribute('aria-controls', panelId ?? '');
    const originalPanel = await panel.elementHandle();
    const name = (profile.prefix ?? 'ant') + '-motion-collapse';
    await watchPhases(form, name);
    await expectFrame(form, initial);

    if (!profile.initial) {
      await trigger.click();
      await expect(draft).toBeVisible();
      await expect.poll(() => panel.evaluate(node => node.style.height)).toBe('');
    }
    const originalDraft = await draft.elementHandle();
    await draft.fill('Kept draft');
    await trigger.click();

    if (profile.rapid) {
      await pauseLeave(page, name);
      await trigger.dispatchEvent('click');
    }
    await expectFrame(form, afterClose, originalDraft);

    if (!profile.rapid) {
      await trigger.click();
    }
    await expectFrame(form, afterReopen, originalDraft);
    await expect.poll(() => form.evaluate(node => JSON.parse(node.dataset.phases ?? '[]')))
      .toEqual(phases);
    expect(await panel.evaluate((node, original) => node === original, originalPanel)).toBe(true);
  });
}

test('Collapse restores focus before visual leave and settles when motion is disabled', async ({ page }) => {
  await page.goto('/collapse-height.html?profile=destroy');
  const panel = page.locator('[data-collapse-panel]');
  const trigger = page.getByRole('button', { name: 'Section', exact: true });
  const draft = page.getByRole('textbox', { name: 'Panel draft' });

  await draft.focus();
  await page.locator('#probe-close').dispatchEvent('click');
  await pauseLeave(page, 'ant-motion-collapse');

  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toHaveAttribute('inert', '');
  await expect(panel).toHaveAttribute('aria-hidden', 'true');
  await panel.dispatchEvent('transitionend', { propertyName: 'opacity', bubbles: true });
  await page.locator('#probe-descendant').dispatchEvent('transitionend', {
    propertyName: 'height', bubbles: true
  });
  await expect(panel).toHaveClass(/ant-motion-collapse-leave-active/);

  await page.locator('#probe-disable').dispatchEvent('click');

  await expect(panel).toBeHidden();
  await expect(panel).not.toHaveClass(/ant-motion-collapse/);
  await expect(page.locator('#probe-draft')).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator('#probe-events')).toHaveText('[]');
});

test('Collapse skips phase styles when the user prefers reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/collapse-height.html?profile=destroy');
  const form = page.locator('#probe-form');
  const trigger = form.getByRole('button', { name: 'Section', exact: true });
  await expect(trigger).toBeVisible();
  await watchPhases(form, 'ant-motion-collapse');

  await trigger.press('Space');

  await expect(form.locator('[data-collapse-panel]')).toBeHidden();
  await expect(form.locator('#probe-draft')).toHaveCount(0);
  await expect(form.locator('#probe-events')).toHaveText('[[]]');
  await expect(form).not.toHaveAttribute('data-phases');
});

test('Collapse hydrates an initially open panel in place and animates the first close', async ({ page }) => {
  const cache = new URL('../../../.upstream/artifacts/collapse-height-ssr-', import.meta.url);
  const cacheDir = await mkdtemp(fileURLToPath(cache));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/collapse-height.server.ts', import.meta.url);
    const { renderCollapseHeight } = await server.ssrLoadModule(fileURLToPath(entry));
    const { body, head } = renderCollapseHeight();
    await page.goto('/collapse-height.html?profile=destroy&hydrate');
    const root = page.locator('#root');
    await expect(root).toHaveAttribute('data-hydration-ready', 'true');
    await root.evaluate((node, markup) => {
      document.head.insertAdjacentHTML('beforeend', markup.head);
      node.innerHTML = markup.body;
    }, { body, head });
    const form = root.locator('#probe-form');
    const panel = form.locator('[data-collapse-panel]');
    const draft = form.getByRole('textbox', { name: 'Panel draft' });
    const original = await draft.elementHandle();
    await watchPhases(form, 'ant-motion-collapse');

    await root.dispatchEvent('hydrate-collapse-height');

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(draft).toBeVisible();
    expect(await draft.evaluate((node, before) => node === before, original)).toBe(true);
    await expect(panel).not.toHaveClass(/ant-motion-collapse/);
    await expect(form).not.toHaveAttribute('data-phases');

    await form.getByRole('button', { name: 'Section', exact: true }).click();

    await expect(panel).toBeHidden();
    await expect(form).toHaveAttribute('data-phases', /"step":"leave-active"/);
    await expect(form.locator('#probe-draft')).toHaveCount(0);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
