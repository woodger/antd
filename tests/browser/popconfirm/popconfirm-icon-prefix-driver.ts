// Measures the portalled warning and authored icons through a real confirmation.
import type { Locator, Page } from '@playwright/test';

export const popconfirmIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-popconfirm', direction: 'ltr' },
  { id: 'shared-rtl', root: 'suite', component: 'suite-popconfirm', direction: 'rtl' },
  { id: 'local', root: 'suite', component: 'review-confirm', direction: 'ltr' }
] as const;
export const popconfirmIconTheme = { token: { motion: false, fontSize: 18, marginXS: 12 } };
type Profile = typeof popconfirmIconProfiles[number];

/** Reads the sizing and spacing that Popconfirm applies to the selected icon namespace. */
function readIconStyle(icon: Locator) {
  return icon.evaluate(node => {
    const { fontSize, lineHeight, marginInlineEnd, color } = getComputedStyle(node);
    return { fontSize, lineHeight, marginInlineEnd, color };
  });
}

/** Records the actual glyph and the public Ant icon classes on its wrapper. */
async function readWarning(slot: Locator) {
  const svg = slot.locator('svg');
  const artwork = await svg.evaluate(node => ({
    classes: [...node.parentElement?.classList ?? []]
      .filter(name => /^(anticon|glyph|moved|pending)(-|$)/.test(name)),
    name: node.getAttribute('data-icon'), viewBox: node.getAttribute('viewBox'),
    paths: [...node.querySelectorAll('path')].map(path => path.getAttribute('d'))
  }));
  const style = await readIconStyle(svg.locator('..'));
  return { artwork, style };
}

/** Changes the provider without focusing the owner control outside the popup. */
async function renameIcons(page: Page, namespace: string) {
  const input = page.getByRole('textbox', { name: 'Popconfirm icon prefix' });
  await input.evaluate((element: HTMLInputElement, value) => {
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }, namespace);
  await page.locator(`[data-popconfirm-icon-namespace=${JSON.stringify(namespace)}]`).waitFor();
}

/** Exercises the visible glyph, an in-flight action, custom marks and a nested reset. */
export async function observePopconfirmIcons(page: Page, profile: Profile) {
  const selector = `[class~=${JSON.stringify(profile.component)}]`;
  const slotSelector = `[class~=${JSON.stringify(`${profile.component}-message-icon`)}]`;
  const popup = page.locator(`${selector}:has(${slotSelector})`);
  const slot = popup.locator(slotSelector);
  const confirm = popup.getByRole('button', { name: 'Remove item', exact: true });
  const cancel = popup.getByRole('button', { name: 'Keep item', exact: true });
  const report = page.locator('#popconfirm-icon-events');

  await confirm.focus();
  const original = await popup.evaluateHandle((panel, slotSelector) => ({
    panel, svg: panel.querySelector(`${slotSelector} svg`), active: document.activeElement
  }), slotSelector);
  const initial = await readWarning(slot);

  await renameIcons(page, 'moved');
  const renamed = await readWarning(slot);
  const retained = await popup.evaluate((panel, { original, slotSelector }) => ({
    panel: panel === original.panel, svg: panel.querySelector(`${slotSelector} svg`) === original.svg,
    focus: document.activeElement === original.active
  }), { original, slotSelector });

  await page.keyboard.press('Enter');
  await report.filter({ hasText: /^\["confirm"\]$/ }).waitFor();
  await renameIcons(page, 'pending');
  const pending = await readWarning(slot);
  const pendingRetained = await popup.evaluate((panel, { original, slotSelector }) => ({
    panel: panel === original.panel, svg: panel.querySelector(`${slotSelector} svg`) === original.svg
  }), { original, slotSelector });
  await original.dispose();

  await page.getByRole('button', { name: 'Settle removal' }).dispatchEvent('click');
  await confirm.waitFor({ state: 'hidden' });
  const events = await report.textContent();

  await page.getByRole('button', { name: 'Show authored icons' }).click();
  const matching = slot.locator('[data-popconfirm-mark="matching"]');
  const plain = slot.locator('[data-popconfirm-mark="plain"]');
  const authored = {
    matching: await readIconStyle(matching), plain: await readIconStyle(plain),
    direct: await matching.evaluate((node, selector) =>
      node.parentElement?.matches(selector) === true, slotSelector)
  };
  await cancel.click();
  await confirm.waitFor({ state: 'hidden' });

  await page.getByRole('button', { name: 'Show default icon prefix' }).click();
  const reset = await readWarning(slot);

  return { initial, renamed, retained, pending, pendingRetained, events, authored, reset };
}
