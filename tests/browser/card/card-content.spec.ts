import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-card-content-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads Card's public slots and the nested Grid, Meta, and tab headers across updates. */
function readFrame(root: Locator, prefix: string, original: ElementHandle[]) {
  return root.evaluate((node, { prefix, original }) => {
    const body = node.querySelector('.probe-card-body');
    const editor = body?.querySelector('input') ?? null;
    const title = node.querySelector<HTMLElement>('.probe-card-title');
    const extra = node.querySelector('.probe-card-extra');
    const cover = node.querySelector<HTMLElement>('.probe-card-cover');
    const meta = body?.querySelector('.' + prefix + '-meta');
    const grid = body?.querySelector('[data-card-grid-value]');
    const loading = Boolean(body?.querySelector('.ant-skeleton'));
    const actions = node.querySelectorAll('.' + prefix + '-actions > li');
    return {
      slots: [title, extra, cover].map(slot => slot?.textContent ?? null),
      styles: [title?.style.outlineOffset ?? null, cover?.style.letterSpacing ?? null],
      actions: Array.from(actions, action => action.textContent),
      meta: meta ? ['avatar', 'title', 'description'].map(name =>
        meta.querySelector('.' + prefix + '-meta-' + name)?.textContent ?? null) : null,
      grid: grid?.textContent ?? null,
      gridFlag: node.classList.contains(prefix + '-contain-grid'),
      body: Boolean(body),
      plain: !editor && !loading ? body?.textContent ?? null : null,
      loading,
      draft: editor ? [editor.value, editor.selectionStart, editor.selectionEnd] : null,
      focus: editor && document.activeElement === editor ? 'editor'
        : document.activeElement?.id === 'probe-neighbor' ? 'neighbor' : null,
      same: [node, editor, grid, meta].map((node, index) => node ? node === original[index] : null),
      tabs: Array.from(node.querySelectorAll('[role="tab"]'), tab => tab.textContent),
      tabExtra: node.querySelector('.ant-tabs-extra-content')?.textContent
    };
  }, { prefix, original });
}

for (const { profile, frames, action } of reference.cases) {
  test(`Card renders structured content and header tabs for ${profile.id}`, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await page.evaluate(direction => { document.documentElement.dir = direction; }, profile.direction);
    await page.addScriptTag({ type: 'module', url: '/card-content.client.ts' });
    const root = page.locator('.probe-card-root');
    const editor = root.getByRole('textbox', { name: 'Card editor' });
    const neighbor = page.getByRole('textbox', { name: 'Neighbor' });
    const grid = root.locator('[data-card-grid-value]');
    const meta = root.locator('.' + profile.prefix + '-meta');
    const original = await Promise.all([root, editor, grid, meta]
      .map(locator => locator.elementHandle()));
    await root.locator('[data-card-action]').click();
    await editor.fill('Edited draft');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 6));

    for (const [phase, frame] of frames.entries()) {
      if (phase === 2) {
        await neighbor.focus();
      }
      await setStylePhase(page, phase);

      await expect.poll(() => readFrame(root, profile.prefix, original)).toEqual(frame);
    }

    const tab = root.getByRole('tab', { name: 'Beta 0' });
    await tab.click();

    await expect(tab).toHaveAttribute('aria-selected', action.selected);
    await expect(page.locator('#probe-events')).toHaveText(action.events);
    await expect(neighbor).toHaveValue('Neighbor');
  });
}
