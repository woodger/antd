// Compares the visible Tour close control and its glyph in the portal.
import type { Locator, Page } from '@playwright/test';

export const tourIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-tour', direction: 'ltr' },
  { id: 'shared-rtl', root: 'suite', component: 'suite-tour', direction: 'rtl' },
  { id: 'local', root: 'suite', component: 'walk-tour', direction: 'ltr' }
] as const;
export const tourIconTheme = {
  token: { motion: false },
  components: { Tour: { closeBtnSize: 28 } }
};
export const tourIconStyles = { close: { fontSize: '18px' } };
export const tourIconSteps = [
  { title: 'Opening step' }, { title: 'Stored step' }, { title: 'Last step' }
];

type Profile = typeof tourIconProfiles[number];

/** Reads the public classes, artwork and computed size of the built-in close icon. */
function readCloseGlyph(close: Locator, component: string) {
  return close.evaluate((button, component) => {
    const svg = button.querySelector('svg');
    const wrapper = svg?.parentElement;
    if (!svg || !wrapper) {
      return null;
    }

    const glyph = getComputedStyle(svg);
    const control = getComputedStyle(button);
    const classes = [...wrapper.classList].filter(name => /^(anticon|glyph|moved)(-|$)/.test(name));
    return {
      classes, semanticClass: wrapper.classList.contains(`${component}-close-icon`),
      name: svg.getAttribute('data-icon'), viewBox: svg.getAttribute('viewBox'),
      fillRule: svg.getAttribute('fill-rule'), path: svg.querySelector('path')?.getAttribute('d'),
      width: glyph.width, height: glyph.height, color: glyph.color,
      buttonWidth: control.width, buttonHeight: control.height
    };
  }, component);
}

/** Renames the active provider without taking focus from its portalled button. */
async function renameTourIcons(page: Page) {
  const input = page.getByRole('textbox', { name: 'Tour icon prefix' });
  await input.evaluate((element: HTMLInputElement) => {
    element.value = 'moved';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('[data-tour-icon-namespace="moved"]').waitFor();
}

/** Closes a focused step after renaming, then checks authored and explicit default icons. */
export async function observeTourIcons(page: Page, profile: Profile) {
  const selector = `[class~="${profile.component}"]`;
  const panel = page.locator(selector);
  const close = panel.getByRole('button', { name: 'Close', exact: true });
  const title = panel.locator(`[class~="${profile.component}-title"]`);

  await close.focus();
  const initial = await readCloseGlyph(close, profile.component);
  const portal = await panel.evaluate(node => node.ownerDocument.body.contains(node)
    && node.closest('#tour-icon-prefix-fixture') === null);
  const original = await close.evaluateHandle((button, selector) => ({
    button, panel: button.closest(selector), svg: button.querySelector('svg')
  }), selector);

  await renameTourIcons(page);
  const renamed = await readCloseGlyph(close, profile.component);
  const retained = await close.evaluate((button, { original, selector }) => ({
    button: button === original.button, popup: button.closest(selector) === original.panel,
    svg: button.querySelector('svg') === original.svg, focus: document.activeElement === button
  }), { original, selector });
  const step = await title.textContent();
  await original.dispose();
  await page.keyboard.press('Enter');
  await close.waitFor({ state: 'hidden' });

  await page.getByRole('button', { name: 'Show authored close' }).click();
  const dismiss = panel.getByRole('button', { name: 'Dismiss guide', exact: true });
  const mark = dismiss.locator('[data-tour-authored]');
  const authored = {
    className: await mark.getAttribute('class'), svgCount: await dismiss.locator('svg').count()
  };
  await dismiss.click();
  await dismiss.waitFor({ state: 'hidden' });

  await page.getByRole('button', { name: 'Show default icon prefix' }).click();
  const reset = await readCloseGlyph(close, profile.component);
  await close.click();
  await close.waitFor({ state: 'hidden' });
  const events = await page.locator('#tour-icon-events').textContent();

  return { initial, portal, renamed, retained, step, authored, reset, events };
}
