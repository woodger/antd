import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-statistic-content-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Captures the four public content slots, their styles, and the focused title control. */
function readFrame(root: Locator, prefix: string, original: ElementHandle[]) {
  return root.evaluate((node, { prefix, original }) => {
    const owner = node.querySelector('[data-title-button]');
    const parts = ['title', 'prefix', 'value', 'suffix'].map(name =>
      node.querySelector<HTMLElement>('.probe-' + name)
    );
    const [title, before, value, after] = parts;
    const focus = document.activeElement;
    const styles = [title?.style.outlineOffset, before?.style.letterSpacing,
      value?.style.outlineOffset, after?.style.paddingInlineEnd];
    return {
      parts: parts.map(part => part?.textContent ?? null),
      styles: styles.map(value => value ?? null),
      marker: node.querySelector('[data-formatted-mark]')?.textContent ?? null,
      wrapped: Boolean(value?.closest('[data-value-owner]')),
      loading: Boolean(node.querySelector('.' + prefix + '-skeleton')),
      same: [node, owner, title].map((node, index) => node ? node === original[index] : null),
      focus: owner && focus === owner ? 'title' : focus?.id === 'probe-editor' ? 'editor' : null
    };
  }, { prefix, original });
}

for (const { profile, frames } of reference.cases) {
  test(`Statistic renders structured slots and preserves focus for ${profile.id}`, async ({ page }) => {
    await page.clock.setFixedTime(reference.settings.clock);
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await page.evaluate(direction => { document.documentElement.dir = direction; }, profile.direction);
    await page.addScriptTag({ type: 'module', url: '/statistic-content.client.ts' });
    const root = page.locator('.probe-root');
    const owner = root.locator('[data-title-button]');
    const editor = page.getByRole('textbox', { name: 'Draft' });
    const initial = await Promise.all(
      [root, owner, root.locator('.probe-title')].map(locator => locator.elementHandle())
    );
    await owner.press('Enter');

    for (const [phase, frame] of frames.entries()) {
      if (phase === 3) {
        await editor.focus();
      }
      await setStylePhase(page, phase);

      await expect.poll(() => readFrame(root, profile.prefix, initial)).toEqual(frame);
    }

    await expect(editor).toHaveValue('Draft');
  });
}
