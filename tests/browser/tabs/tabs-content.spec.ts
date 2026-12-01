import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-tabs-content-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads the visible headers, side slots, pane draft and edit controls. */
function readFrame(root: Locator, original: ElementHandle[]) {
  return root.evaluate((node, { count, original }) => {
    const tabs = Array.from(node.querySelectorAll('[role="tab"]')).slice(0, count);
    const active = tabs.find(tab => tab.getAttribute('aria-selected') === 'true');
    const panelId = active?.getAttribute('aria-controls');
    const panel = panelId ? node.ownerDocument.getElementById(panelId) : null;
    const editor = panel?.querySelector('input');
    if (!panel || !editor) {
      throw new Error('Missing the active tab draft');
    }

    const left = node.querySelector('[data-probe-left]');
    const label = node.querySelector('[data-probe-alpha]');
    return {
      tabs: tabs.map(tab => ({
        text: tab.textContent, icon: tab.querySelector('.ant-tabs-tab-icon')?.textContent ?? null,
        selected: tab.getAttribute('aria-selected')
      })),
      extras: Array.from(node.querySelectorAll('.ant-tabs-extra-content'), slot => slot.textContent),
      panel: panel.textContent,
      edit: ['.ant-tabs-nav-add', '.ant-tabs-tab-remove', '.ant-tabs-nav-more']
        .map(selector => node.querySelector(selector)?.textContent ?? null),
      value: editor.value,
      selection: [editor.selectionStart, editor.selectionEnd],
      same: [node, editor, left, label].map((node, index) => node ? node === original[index] : null),
      focused: editor === document.activeElement
    };
  }, { count: reference.settings.tabKeys.length, original });
}

for (const { profile, frames, action } of reference.cases) {
  test(`Tabs renders structured navigation and panels for ${profile.id}`, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await page.evaluate(direction => { document.documentElement.dir = direction; }, profile.direction);
    await page.addScriptTag({ type: 'module', url: '/tabs-content.client.ts' });
    const root = page.locator('#probe-tabs');
    const editor = root.getByRole('textbox', { name: 'Panel draft' });
    const original = await Promise.all(
      [root, editor, root.locator('[data-probe-left]'), root.locator('[data-probe-alpha]')]
        .map(locator => locator.elementHandle())
    );
    await editor.fill('Edited draft');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 6));

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);

      await expect.poll(() => readFrame(root, original)).toEqual(frame);
    }

    const events = page.locator('#probe-events');
    if (action.menu && typeof action.panel === 'string') {
      await root.getByRole('button', { name: 'Menu ▾ 0' }).click();
      const menu = page.getByRole('listbox');
      const item = menu.locator('[data-probe-job="terminal"]');
      await expect(item).toBeVisible();
      const option = await item.evaluate(node => ({
        label: node.parentElement?.textContent,
        removal: node.closest('li')?.querySelector('button[aria-label="remove"]')?.textContent
      }));

      expect(option).toEqual(action.menu);
      await item.click();
      const panel = root.getByRole('tabpanel', { name: 'Hidden job terminal 0' });
      await expect(panel).toHaveText(action.panel);
    }
    else {
      await root.locator('.ant-tabs-nav-list .ant-tabs-nav-add').click();
      await root.locator('.ant-tabs-tab-active .ant-tabs-tab-remove').click();
    }
    await expect(events).toHaveText(action.events);
  });
}
