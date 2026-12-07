// Measures glyphs separately from the native and React dialog shells that contain them.
import type { Locator, Page } from '@playwright/test';

export const dialogIconProfiles = [
  { id: 'canonical', root: 'ant', modal: 'ant-modal', drawer: 'ant-drawer', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', modal: 'work-modal', drawer: 'work-drawer', direction: 'rtl' }
] as const;
export const dialogIconTheme = { token: { motion: false } };
export const staticIconTheme = { token: { ...dialogIconTheme.token, colorWarning: '#c06b00' } };
export const dialogIconCases = [
  'drawer', 'modal', 'confirm', 'info', 'success', 'error', 'warning', 'static'
] as const;

type Profile = typeof dialogIconProfiles[number];
export type DialogIconCase = typeof dialogIconCases[number];

/** Reads the SVG and the actual size and color inherited from the containing dialog. */
function measureGlyph(glyph: Locator, namespace: string) {
  return glyph.evaluate((svg, namespace) => {
    const wrapper = svg.parentElement;
    if (!wrapper) {
      throw new Error('Missing dialog icon wrapper');
    }

    const { width, height, color, fill, fillRule } = getComputedStyle(svg);
    const classes = [...wrapper.classList].filter(name => name === namespace
      || name.startsWith(`${namespace}-`));
    return { classes, name: svg.getAttribute('data-icon'), viewBox: svg.getAttribute('viewBox'),
      path: svg.querySelector('path')?.getAttribute('d'), width, height, color, fill, fillRule };
  }, namespace);
}

/** Renames the enclosing provider without moving focus inside the open dialog. */
async function renameIcons(page: Page) {
  await page.locator('#dialog-icon-namespace').evaluate((input: HTMLInputElement) => {
    input.value = 'moved';
    const inputEvent = new Event('input', { bubbles: true });
    input.dispatchEvent(inputEvent);
  });
  await page.locator('[data-dialog-icons="moved"]').waitFor({ state: 'attached' });
}

/** Drives the public close controls and provider settings in either implementation. */
export async function observeDialogIcons(page: Page, profile: Profile, kind: DialogIconCase) {
  const isStatic = kind === 'static';
  const isDrawer = kind === 'drawer';
  const isConfirmation = !isDrawer && kind !== 'modal';
  const component = isDrawer ? profile.drawer : isStatic ? 'ant-modal' : profile.modal;
  const initialPrefix = isStatic ? 'global-glyph' : 'glyph';
  const dialog = page.getByRole('dialog');
  const close = dialog.locator(`[class~="${component}-close"]`);
  const glyph = close.locator('svg');
  const statusSelector = `[class~="${component}-confirm-body"] > span > svg`;
  const status = dialog.locator(statusSelector);
  const opener = page.getByRole('button', { name: `Open ${kind}`, exact: true });
  await opener.click();

  /** Pairs the close button's hit area with the glyphs and spacing around the confirmation title. */
  async function frame(namespace: string) {
    const control = await close.evaluate(node => {
      const style = getComputedStyle(node);
      return { width: style.width, height: style.height, end: style.marginInlineEnd,
        start: style.marginInlineStart };
    });
    const closeIcon = await measureGlyph(glyph, namespace);
    const componentClass = !isDrawer && await glyph.evaluate((svg, name) =>
      Boolean(svg.parentElement?.classList.contains(`${name}-close-icon`)), component);
    const confirmation = isConfirmation ? {
      icon: await measureGlyph(status, namespace),
      spacing: await status.evaluate(svg => {
        const style = getComputedStyle(svg.parentElement ?? svg);
        return { margin: style.marginInlineEnd, top: style.marginTop };
      })
    } : null;
    return { control, closeIcon, componentClass, confirmation };
  }

  const initial = await frame(initialPrefix);
  const portalled = await dialog.evaluate(node => !node.closest('[data-dialog-icons]'));
  let transition = null;
  if (isStatic || isDrawer || kind === 'modal' || kind === 'confirm') {
    await close.focus();
    const old = await close.evaluateHandle((node, statusSelector) => {
      const root = node.closest('[role="dialog"], dialog');
      return { node, root, drawing: node.querySelector('svg'), status: root?.querySelector(statusSelector) };
    }, statusSelector);
    const nextPrefix = isStatic ? 'global-moved' : 'moved';
    if (isStatic) {
      await page.locator('#dialog-move-global-icons').dispatchEvent('click');
      await dialog.locator(`[class~="${component}-confirm-body"] > [class~="global-moved"]`)
        .waitFor({ state: 'attached' });
    }
    else {
      await renameIcons(page);
    }

    const moved = await frame(nextPrefix);
    const retained = await close.evaluate((node, { old, statusSelector }) => {
      const root = node.closest('[role="dialog"], dialog');
      return { button: node === old.node, svg: node.querySelector('svg') === old.drawing,
        dialog: root === old.root, status: root?.querySelector(statusSelector) === old.status,
        focus: document.activeElement === node };
    }, { old, statusSelector });
    await old.dispose();

    if (!isStatic) {
      await page.locator('#dialog-use-default-icons').dispatchEvent('click');
      await page.locator('[data-dialog-icons="anticon"]').waitFor({ state: 'attached' });
    }
    transition = { moved, retained, reset: isStatic ? null : await frame('anticon') };
  }

  await close.press('Enter');
  await dialog.waitFor({ state: 'hidden' });
  await page.waitForFunction(kind => document.querySelector('#dialog-icon-actions')?.textContent === kind,
    kind);

  return { initial, portalled, transition, dismissed: kind };
}
