// Reads stock Collapse and Steps artwork without comparing the two frameworks' control markup.
import type { Locator, Page } from '@playwright/test';

export const navigationIconProfiles = [
  { id: 'canonical', root: 'ant', collapse: 'ant-collapse', steps: 'ant-steps', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', collapse: 'work-collapse', steps: 'work-steps', direction: 'rtl' }
] as const;
export const navigationIconTheme = { token: { motion: false } };
export const limitedStepItems = Array.from({ length: 7 }, (_, index) => ({
  key: `limited-${index}`, title: `Limited step ${index + 1}`
}));

type Profile = typeof navigationIconProfiles[number];

/** Reads the icon wrapper and SVG separately because RTL and expansion rotate different nodes. */
function readGlyph(svg: Locator, namespace: string, part?: string) {
  return svg.evaluate((node, { namespace, part }) => {
    const wrapper = node.parentElement;
    if (!wrapper) {
      throw new Error('Missing navigation icon wrapper');
    }

    /** Keeps equivalent computed matrices independent of the browser's float serialization. */
    function rotation(element: Element) {
      const { transform } = getComputedStyle(element);
      if (transform === 'none') {
        return 0;
      }

      const { a, b } = new DOMMatrixReadOnly(transform);
      const degrees = Math.round(Math.atan2(b, a) * 180 / Math.PI);
      return degrees === -180 ? 180 : degrees || 0;
    }

    const { width, height, color, fill, fillRule } = getComputedStyle(node);
    const namespaceClasses = [...wrapper.classList].filter(name => name === namespace
      || name.startsWith(`${namespace}-`));
    return { namespaceClasses, part: part === undefined ? null : wrapper.classList.contains(part),
      name: node.getAttribute('data-icon'), viewBox: node.getAttribute('viewBox'),
      path: node.querySelector('path')?.getAttribute('d'), width: Number.parseFloat(width),
      height: Number.parseFloat(height), color, fill, fillRule,
      wrapperRotation: rotation(wrapper), svgRotation: rotation(node) };
  }, { namespace, part });
}

/** Updates the provider while the Collapse trigger keeps keyboard focus. */
async function renameIcons(page: Page) {
  await page.locator('#navigation-icon-namespace').evaluate((input: HTMLInputElement) => {
    input.value = 'moved';
    const change = new Event('input', { bubbles: true });
    input.dispatchEvent(change);
  });
  await page.locator('[data-navigation-icons="moved"]').waitFor({ state: 'attached' });
}

/** Observes status glyphs, expansion angles, focus retention, and the visible selection requests. */
export async function observeNavigationIcons(page: Page, profile: Profile) {
  const collapse = page.locator('#navigation-stock-collapse');
  const trigger = collapse.getByRole('button', { name: 'Stock panel', exact: true });
  const arrow = collapse.locator(`[class~="${profile.collapse}-arrow"] svg`);
  const steps = page.locator('#navigation-stock-steps');
  const navigation = page.locator('#navigation-tabbed-steps');
  const limited = page.locator('#navigation-limited-steps');
  const item = `[class~="${profile.steps}-item"]`;
  const icon = `[class~="${profile.steps}-item-icon"] svg`;
  const finishPart = `${profile.steps}-item-icon-finish`;
  const errorPart = `${profile.steps}-item-icon-error`;
  const capped = limited.locator(`[class~="${profile.steps}-item-ellipsis"] ${icon}`);

  /** Reads the stock statuses in one Steps layout. */
  async function stepGlyphs(root: Locator, namespace: string) {
    const finish = await readGlyph(root.locator(item).nth(0).locator(icon), namespace, finishPart);
    const error = await readGlyph(root.locator(item).nth(1).locator(icon), namespace, errorPart);
    return { finish, error };
  }

  /** Measures both layouts and the synthetic ellipsis marker while the items are alive. */
  async function frame(namespace: string) {
    const collapseGlyph = await readGlyph(arrow, namespace, `${profile.collapse}-arrow`);
    const regular = await stepGlyphs(steps, namespace);
    const tabbed = await stepGlyphs(navigation, namespace);
    const ellipsis = await readGlyph(capped.first(), namespace);
    const count = await capped.count();
    const authored = await steps.locator('svg[data-authored-step]').evaluate(svg => ({
      viewBox: svg.getAttribute('viewBox'), icon: svg.getAttribute('data-icon'),
      width: Number.parseFloat(getComputedStyle(svg).width),
      height: Number.parseFloat(getComputedStyle(svg).height)
    }));
    return { collapse: collapseGlyph, regular, tabbed, ellipsis, count, authored };
  }

  const closed = await frame('glyph');
  await trigger.press('Enter');
  await collapse.getByRole('button', { name: 'Stock panel', expanded: true }).waitFor();
  const opened = await readGlyph(arrow, 'glyph', `${profile.collapse}-arrow`);
  const before = await trigger.evaluateHandle((button, selector) => ({
    button, arrow: button.querySelector('svg'), step: document.querySelector(selector)
  }), `#navigation-stock-steps ${item} ${icon}`);

  await renameIcons(page);
  const moved = await frame('moved');
  const retained = await trigger.evaluate((button, { before, selector }) => ({
    trigger: button === before.button, arrow: button.querySelector('svg') === before.arrow,
    focus: document.activeElement === button, step: document.querySelector(selector) === before.step
  }), { before, selector: `#navigation-stock-steps ${item} ${icon}` });
  await before.dispose();

  await page.locator('#navigation-default-icons').dispatchEvent('click');
  await page.locator('[data-navigation-icons="anticon"]').waitFor({ state: 'attached' });
  const reset = await frame('anticon');
  await trigger.press('Enter');
  await collapse.getByRole('button', { name: 'Stock panel', expanded: false }).waitFor();
  const reclosed = await readGlyph(arrow, 'anticon', `${profile.collapse}-arrow`);

  await steps.getByText('Complete step', { exact: true }).click();
  await page.waitForFunction(() =>
    document.querySelector('#navigation-icon-events')?.textContent === 'pane:stock|pane:|step:0');
  const events = await page.locator('#navigation-icon-events').textContent();

  return { closed, opened, moved, retained, reset, reclosed, events };
}
