// Measures the same visible glyphs and scroll interaction in React and Svelte.
import type { Locator, Page } from '@playwright/test';

export const floatIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-float-btn', direction: 'ltr' },
  { id: 'shared-rtl', root: 'suite', component: 'suite-float-btn', direction: 'rtl' },
  { id: 'local', root: 'suite', component: 'work-float', direction: 'ltr' }
] as const;
export const floatIconTheme = { token: { fontSizeIcon: 18, motion: false } };
export const floatIconPosition = {
  position: 'relative',
  insetInlineEnd: 'auto',
  bottom: 'auto'
} as const;

/** Changes the namespace without moving focus away from the group trigger. */
export async function renameFloatIcons(page: Page, namespace: string) {
  const input = page.getByRole('textbox', { name: 'Float icon prefix' });
  await input.evaluate((element: HTMLInputElement, namespace) => {
    element.value = namespace;
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }, namespace);
  await page.locator(`[data-float-icon-namespace=${JSON.stringify(namespace)}]`).waitFor();
}

/** Reads the rendered icon classes, dimensions, and artwork. */
async function measureGlyph(button: Locator) {
  return button.getByRole('img').evaluate(element => {
    const svg = element.querySelector('svg');
    const classes = [...element.classList].filter(name => /^(anticon|glyph|moved)(-|$)/.test(name));
    return {
      label: element.getAttribute('aria-label'), classes,
      fontSize: getComputedStyle(element).fontSize,
      name: svg?.getAttribute('data-icon'), viewBox: svg?.getAttribute('viewBox'),
      paths: svg ? [...svg.querySelectorAll('path')].map(path => path.getAttribute('d')) : []
    };
  });
}

/** Checks the icon-only sizing against the same authored icon with text. */
async function measureAuthored(button: Locator) {
  return button.locator('[data-float-authored]').evaluate(element => getComputedStyle(element).fontSize);
}

/** Captures the actual controls and SVGs so a replacement can be distinguished from an update. */
function readFloatNodes() {
  const trigger = document.querySelector('button[aria-label="Floating actions"]');
  const item = document.querySelector('button[aria-label="Grouped action"]');
  const backTop = document.querySelector('button[aria-label="Scroll to top"]');
  return { trigger, item, backTop, triggerGlyph: trigger?.querySelector('svg'),
    backTopGlyph: backTop?.querySelector('svg') };
}

/** Changes the namespace during an open menu and continues with the original controls. */
export async function observeFloatIcons(page: Page, root: string) {
  const button = page.getByRole('button', { name: 'Floating button', exact: true });
  const trigger = page.getByRole('button', { name: 'Floating actions', exact: true });
  const item = page.getByRole('button', { name: 'Grouped action', exact: true });
  const backTop = page.getByRole('button', { name: 'Scroll to top', exact: true });
  const reset = page.getByRole('button', { name: 'Default icon prefix', exact: true });
  const authored = page.getByRole('button', { name: 'Authored icon', exact: true });
  const withText = page.getByRole('button', { name: 'Icon with text', exact: true });
  const scroller = page.locator('#float-icon-scroll');

  await scroller.evaluate(element => { element.scrollTop = 180; });
  await backTop.waitFor();
  const closed = await measureGlyph(trigger);
  await trigger.click();
  await item.waitFor();
  await trigger.focus();

  /** Samples the whole mounted set with the group open and scroller away from the top. */
  async function measureFrame() {
    return {
      button: await measureGlyph(button), trigger: await measureGlyph(trigger),
      item: await measureGlyph(item), backTop: await measureGlyph(backTop),
      reset: await measureGlyph(reset), authored: await measureAuthored(authored),
      withText: await measureAuthored(withText),
      scrollTop: await scroller.evaluate(element => element.scrollTop),
      progress: await backTop.evaluate((element: HTMLElement, name) =>
        element.style.getPropertyValue(name), `--${root}-float-btn-progress`)
    };
  }

  const initial = await measureFrame();
  const originalNodes = await page.evaluateHandle(readFloatNodes);

  await renameFloatIcons(page, 'moved');
  const renamed = await measureFrame();
  const currentNodes = await page.evaluateHandle(readFloatNodes);
  const retained = await currentNodes.evaluate((current, original) => ({
    trigger: current.trigger === original.trigger, item: current.item === original.item,
    backTop: current.backTop === original.backTop,
    triggerGlyph: current.triggerGlyph === original.triggerGlyph,
    backTopGlyph: current.backTopGlyph === original.backTopGlyph,
    focused: document.activeElement === current.trigger
  }), originalNodes);
  await Promise.all([currentNodes.dispose(), originalNodes.dispose()]);

  await page.keyboard.press('Enter');
  await item.waitFor({ state: 'hidden' });
  await backTop.click();
  await backTop.waitFor({ state: 'hidden' });
  const finalTop = await scroller.evaluate(element => element.scrollTop);
  const events = await page.locator('#float-icon-events').textContent();

  return { closed, initial, renamed, retained, finalTop, events };
}
