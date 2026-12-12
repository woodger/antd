import { strict as assert } from 'node:assert';
import type { ElementHandle, Page } from '@playwright/test';
import observation from '../../reference/ant-design-notice-container-refresh-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

/** Reads the actual portal parent, retained notice, and the separate editor. */
function readFrame(page: Page, first: ElementHandle) {
  return page.evaluate(previous => {
    const editor = document.getElementById('outside-editor');
    const entries = [...document.querySelectorAll<HTMLElement>('[data-notice-value]')].map(node => {
      const parent = node.closest('[popover]')?.parentElement;
      return {
        key: node.dataset.noticeValue,
        name: node.textContent,
        target: parent === document.body ? 'body' : parent?.id ?? null
      };
    }).sort((a, b) => (a.key ?? '').localeCompare(b.key ?? ''));

    return {
      entries,
      sameFirst: document.querySelector('[data-notice-value="one"]') === previous,
      focused: document.activeElement === editor,
      selection: editor instanceof HTMLInputElement ? [editor.selectionStart, editor.selectionEnd] : null,
      closed: JSON.parse(document.getElementById('notice-closed')?.textContent ?? '[]')
    };
  }, first);
}

for (const sample of observation.cases) {
  test(`${sample.kind} re-resolves a stable ${sample.owner} container after commands`, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'notice-container-refresh', kind: sample.kind, owner: sample.owner
    });
    await page.goto('/?' + query);
    const first = page.locator('[data-notice-value="one"]');
    const editor = page.getByRole('textbox', { name: 'Outside editor' });
    await page.locator('#first').click();
    const original = await first.elementHandle();
    assert.ok(original);
    let retained: ElementHandle | undefined;
    try {
      await editor.evaluate((node: HTMLInputElement) => {
        node.focus();
        node.setSelectionRange(2, 6);
      });
      await expect.poll(() => readFrame(page, original)).toEqual(sample.initial);

      const one = page.locator('#target-one');
      await one.evaluate(node => node.setAttribute('data-notice-target', ''));
      await expect.poll(() => readFrame(page, original)).toEqual(sample.beforeCommand);
      await page.locator('#second').evaluate((button: HTMLButtonElement) => button.click());
      await expect.poll(() => readFrame(page, original)).toEqual(sample.opened);

      const relocated = await first.elementHandle();
      assert.ok(relocated);
      retained = relocated;
      await page.locator('#update').evaluate((button: HTMLButtonElement) => button.click());
      await expect.poll(() => readFrame(page, relocated)).toEqual(sample.updated);

      await one.evaluate(node => node.removeAttribute('data-notice-target'));
      await page.locator('#target-two').evaluate(node => node.setAttribute('data-notice-target', ''));
      await page.locator('#close').evaluate((button: HTMLButtonElement) => button.click());
      // The Svelte queue reports the close even when the command moves the surface.
      await expect.poll(() => readFrame(page, relocated)).toEqual({ ...sample.destroyed, closed: ['two'] });
    }
    finally {
      await retained?.dispose();
      await original.dispose();
    }
  });
}
