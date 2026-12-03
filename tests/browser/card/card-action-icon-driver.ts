// Measures Card's action styles and control identity independently of the rendering framework.
import type { Locator, Page } from '@playwright/test';

export const cardActionProfiles = [
  { id: 'canonical', root: 'ant', card: 'ant-card', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', card: 'work-card', direction: 'rtl' }
] as const;

export const cardActionTheme = {
  token: { motion: false, colorIcon: '#176354', colorPrimary: '#0364b8',
    colorTextDescription: '#526477' },
  components: { Card: { fontSize: 18, lineHeight: 1.4 } }
};

/** Updates the provider without moving focus from an authored action. */
export async function setCardActionNamespace(page: Page, namespace: string) {
  await page.locator('#card-action-namespace').evaluate((input, value) => {
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('Missing Card namespace input');
    }

    input.value = value;
    const event = new Event('input', { bubbles: true });
    input.dispatchEvent(event);
  }, namespace);
  await page.locator(`[data-card-action-namespace="${namespace}"]`).waitFor();
}

/** Reads the properties applied by Card independently of the global icon reset for inactive classes. */
export async function snapshotCardActions(card: Locator, namespace: string) {
  return card.evaluate((root, namespace) => {
    const actions = Array.from(root.querySelectorAll('[data-card-action-kind]'), action => {
      const kind = action.getAttribute('data-card-action-kind');
      const wrapper = action.parentElement;
      if (!wrapper) {
        throw new Error(`Missing wrapper for Card action ${kind}`);
      }

      const { color, display, fontSize, lineHeight } = getComputedStyle(action);
      const width = action.getBoundingClientRect().width;
      const wrapperWidth = wrapper.getBoundingClientRect().width;
      const linkOrActiveIcon = action.matches('a') || action.classList.contains(namespace);
      return {
        kind, color, fontSize, inlineBlock: display === 'inline-block',
        fillsCell: Math.abs(width - wrapperWidth) < 0.5,
        lineHeight: linkOrActiveIcon ? lineHeight : null
      };
    });

    return { direction: getComputedStyle(root).direction, actions };
  }, namespace);
}

/** Measures hover styling and keyboard activation around an in-place namespace change. */
export async function observeCardActionIcons(page: Page) {
  const card = page.locator('#card-action-surface');
  const action = card.getByRole('button', { name: 'Apply action', exact: true });
  const icon = card.locator('[data-card-action-kind="current"]');
  const before = await snapshotCardActions(card, 'glyph');

  await action.hover();
  const hoverBefore = await icon.evaluate(element => getComputedStyle(element).color);
  await page.mouse.move(1, 1);
  await action.focus();
  const original = await action.elementHandle();
  await setCardActionNamespace(page, 'moved');

  const after = await snapshotCardActions(card, 'moved');
  const identity = await action.evaluate((element, original) => ({
    sameAction: element === original, focused: element === document.activeElement
  }), original);
  await original.dispose();

  await action.hover();
  const hoverAfter = await icon.evaluate(element => getComputedStyle(element).color);
  await page.keyboard.press('Enter');
  const events = await page.locator('#card-action-events').innerText();
  return { before, after, hoverBefore, hoverAfter, ...identity, events };
}
