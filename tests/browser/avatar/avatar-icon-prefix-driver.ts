// Compares the Avatar-owned margin reset and the public content branches in both renderers.
import type { Locator, Page } from '@playwright/test';

type IconCase = {
  id: string;
  kind?: 'failed-image' | 'group' | 'source' | 'bare-source' | 'nested' | 'inline';
  size?: 'small' | 'large';
  fixedPrefix?: string;
};

export const avatarIconProfiles = [
  { id: 'canonical', root: 'ant', avatar: 'ant-avatar', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', avatar: 'work-avatar', direction: 'rtl' }
] as const;
export const avatarIconCases: readonly IconCase[] = [
  { id: 'medium' },
  { id: 'small', size: 'small' },
  { id: 'large', size: 'large', kind: 'failed-image' },
  { id: 'numeric', kind: 'group' },
  { id: 'source', kind: 'source' },
  { id: 'bare-source', kind: 'bare-source' },
  { id: 'previous', fixedPrefix: 'glyph' },
  { id: 'default', fixedPrefix: 'anticon' },
  { id: 'nested', kind: 'nested' },
  { id: 'inline', kind: 'inline' }
];
export const avatarIconTheme = { token: { motion: false } };
export const avatarIconGroupSize = 46;
export const avatarBrokenImage = 'data:image/png;base64,AAAA';
export const avatarIconFixtureCss = '.avatar-glyph-sample { margin: 3px 7px 11px 13px; }';

/** Changes the provider while leaving the source control focused. */
export async function setAvatarIconNamespace(page: Page, namespace: string) {
  await page.locator('#avatar-icon-namespace').evaluate((input, value) => {
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('Missing Avatar namespace input');
    }

    input.value = value;
    const event = new Event('input', { bubbles: true });
    input.dispatchEvent(event);
  }, namespace);
  await page.locator(`[data-avatar-icon-namespace="${namespace}"]`).waitFor();
}

/** Reads the caller margin and the resolved size, independent of the global icon reset. */
export async function snapshotAvatarIcons(owner: Locator) {
  await owner.locator('[data-avatar-glyph="large"]').waitFor({ state: 'attached' });
  return owner.evaluate(element => Array.from(element.querySelectorAll('[data-avatar-glyph]'), glyph => {
    const id = glyph.getAttribute('data-avatar-glyph');
    const avatar = glyph.closest('[data-avatar-icon-case]');
    if (!avatar) {
      throw new Error(`Missing owner for Avatar icon ${id}`);
    }

    const style = getComputedStyle(glyph);
    const { width, height, fontSize, direction } = getComputedStyle(avatar);
    const margin = [style.marginTop, style.marginRight, style.marginBottom, style.marginLeft];
    return { id, margin, width, height, fontSize, direction };
  }));
}

/** Compares geometry before and after a rename and activates the retained source control once. */
export async function observeAvatarIcons(page: Page) {
  const owner = page.locator('[data-avatar-icon-namespace]');
  const before = await snapshotAvatarIcons(owner);
  const button = owner.getByRole('button', { name: 'Use source', exact: true });
  await button.focus();
  const original = await button.elementHandle();
  await setAvatarIconNamespace(page, 'moved');

  const after = await snapshotAvatarIcons(owner);
  const identity = await button.evaluate((element, original) => ({
    sameSource: element === original, focused: element === document.activeElement
  }), original);
  await original.dispose();

  await page.keyboard.press('Enter');
  const activations = await page.locator('#avatar-icon-activations').innerText();
  const errors = await page.locator('#avatar-icon-errors').innerText();
  return { before, after, ...identity, activations, errors };
}
