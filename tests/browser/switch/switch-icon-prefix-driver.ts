// Measures the spinner and the disabled and enabled phases of two real Switch controls.
import type { Locator, Page } from '@playwright/test';

export const switchIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-switch', direction: 'ltr' },
  { id: 'shared-rtl', root: 'suite', component: 'suite-switch', direction: 'rtl' },
  { id: 'local', root: 'suite', component: 'work-switch', direction: 'ltr' }
] as const;
export const switchIconTheme = { token: { motion: false, fontSize: 16 } };

type Profile = typeof switchIconProfiles[number];

/** Reads the glyph and the styles on the element that actually rotates. */
function readLoader(control: Locator, component: string) {
  return control.locator('svg').evaluate((svg, component) => {
    const wrapper = svg.parentElement;
    if (!wrapper) {
      throw new Error('Missing Switch loading wrapper');
    }

    const { top, color, fontSize, position, verticalAlign, animationName, animationDuration }
      = getComputedStyle(wrapper);
    const drawing = getComputedStyle(svg);
    const classes = [...wrapper.classList].filter(name => /^(anticon|glyph|moved)(-|$)/.test(name));
    return { classes, part: wrapper.classList.contains(`${component}-loading-icon`),
      name: svg.getAttribute('data-icon'), viewBox: svg.getAttribute('viewBox'),
      path: svg.querySelector('path')?.getAttribute('d'), top, color, fontSize, position, verticalAlign,
      animationName, animationDuration, width: drawing.width, height: drawing.height,
      svgAnimation: drawing.animationName };
  }, component);
}

/** Renames the nearest provider without interacting with either loading control. */
async function renameLoader(page: Page) {
  const input = page.getByRole('textbox', { name: 'Switch icon prefix' });
  await input.evaluate((element: HTMLInputElement) => {
    element.value = 'moved';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('[data-switch-icon-namespace="moved"]').waitFor();
}

/** Checks both sizes through renaming, the canonical reset, and the next enabled action. */
export async function observeSwitchIcons(page: Page, profile: Profile) {
  const controls = page.getByRole('switch');
  const medium = page.getByRole('switch', { name: 'Medium switch', exact: true });
  const small = page.getByRole('switch', { name: 'Small switch', exact: true });
  const report = page.locator('#switch-icon-events');

  /** Records the icon plus the button state with the same component prefix. */
  async function frame() {
    const icons = { medium: await readLoader(medium, profile.component),
      small: await readLoader(small, profile.component) };
    const buttons = await controls.evaluateAll(nodes => nodes.map(node => ({
      checked: node.getAttribute('aria-checked'), disabled: node.hasAttribute('disabled')
    })));
    return { icons, buttons };
  }

  const initial = await frame();
  const original = await page.evaluateHandle(() => {
    const controls = [...document.querySelectorAll('button[role="switch"]')];
    return controls.map(button => ({ button, svg: button.querySelector('svg') }));
  });

  await renameLoader(page);
  const moved = await frame();
  const retained = await controls.evaluateAll((nodes, previous) => nodes.map((button, index) => ({
    button: button === previous[index]?.button, svg: button.querySelector('svg') === previous[index]?.svg
  })), original);

  await page.getByRole('button', { name: 'Use default icons' }).click();
  const reset = await frame();
  await medium.evaluate((button: HTMLButtonElement) => { button.click(); });
  const blockedEvents = await report.textContent();

  await page.getByRole('button', { name: 'Stop loading' }).click();
  await medium.press('Enter');
  const enabled = await medium.evaluate((node: HTMLButtonElement, previous) => ({
    sameButton: node === previous[0].button, focus: document.activeElement === node,
    checked: node.getAttribute('aria-checked'), disabled: node.disabled,
    glyphRemoved: node.querySelector('svg') === null
  }), original);
  await original.dispose();
  const events = await report.textContent();

  return { initial, moved, retained, reset, blockedEvents, enabled, events };
}
