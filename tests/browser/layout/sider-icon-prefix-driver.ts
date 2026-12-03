// Compares the stock Sider controls while preserving the native editor and button contracts.
import type { Locator, Page } from '@playwright/test';

export const siderIconProfiles = [
  { id: 'canonical', root: 'ant', sider: 'ant-layout-sider', direction: 'ltr', compact: false },
  { id: 'local-rtl', root: 'suite', sider: 'work-sider', direction: 'rtl', compact: false },
  { id: 'compact', root: 'ant', sider: 'ant-layout-sider', direction: 'ltr', compact: true }
] as const;
export const siderIconCases = [
  { id: 'normal', width: 160, collapsedWidth: 64, reverseArrow: false, defaultCollapsed: false },
  { id: 'reverse', width: 160, collapsedWidth: 64, reverseArrow: true, defaultCollapsed: false },
  { id: 'zero', width: 160, collapsedWidth: 0, reverseArrow: true, defaultCollapsed: true },
  { id: 'authored', width: 160, collapsedWidth: 64, reverseArrow: false, defaultCollapsed: false }
] as const;
export const siderIconGridStyle = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' };
export const siderIconFrameStyle = {
  minHeight: '144px', paddingInline: '58px', transform: 'translateZ(0)'
};
export const siderIconTheme = { token: { motion: false } };
const stockCases = ['normal', 'reverse', 'zero'] as const;

type Profile = typeof siderIconProfiles[number];

/** Reads the drawn paths, glyph namespace, and owning control geometry. */
function measureSiderGlyph(control: Locator, namespace: string) {
  return control.evaluate((button, namespace) => {
    const svg = button.querySelector('svg');
    const owner = svg?.parentElement;
    if (!svg || !owner) {
      throw new Error('Missing Sider trigger glyph');
    }

    const { width, height, color, fillRule } = getComputedStyle(svg);
    const controlStyle = getComputedStyle(button);
    return {
      classes: [...owner.classList].filter(name => name === namespace
        || name.startsWith(namespace + '-')),
      name: svg.getAttribute('data-icon'),
      viewBox: svg.getAttribute('viewBox'),
      paths: [...svg.querySelectorAll('path')].map(path => path.getAttribute('d')),
      width: Number.parseFloat(width), height: Number.parseFloat(height), color, fillRule,
      control: [Number.parseFloat(controlStyle.width), Number.parseFloat(controlStyle.height)]
    };
  }, namespace);
}

/** Updates the provider without moving focus from the draft or trigger. */
export async function setSiderIconNamespace(page: Page, namespace: string) {
  await page.locator('#sider-icon-namespace').evaluate((node: HTMLInputElement, value) => {
    node.value = value;
    const event = new Event('input', { bubbles: true });
    node.dispatchEvent(event);
  }, namespace);
  await page.locator(`#sider-icon-fixture[data-sider-icon-namespace="${namespace}"]`).waitFor();
}

/** Exercises stock, reversed, and zero-width controls under a live icon setting. */
export async function observeSiderIcons(page: Page, profile: Profile) {
  const controls = stockCases.map(kind => {
    const part = kind === 'zero' ? 'zero-width-trigger' : 'trigger';
    return page.locator(`#sider-icon-${kind} [class~="${profile.sider}-${part}"]`);
  });
  const [normal, , zero] = controls;
  const editor = page.locator('#sider-icon-draft');
  const initial = await Promise.all(controls.map(control => measureSiderGlyph(control, 'glyph')));
  const reverseSide = await zero.evaluate((node, prefix) =>
    node.classList.contains(`${prefix}-zero-width-trigger-right`), profile.sider);
  const authored = await page.locator('#sider-icon-authored [data-authored-sider-icon]')
    .evaluate(node => ({
      name: node.getAttribute('data-icon'),
      width: Number.parseFloat(getComputedStyle(node).width)
    }));

  await editor.fill('Sidebar draft');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
  const originalEditor = await editor.elementHandle();
  const originalTrigger = await normal.elementHandle();
  const originalSvg = await normal.locator('svg').elementHandle();

  await setSiderIconNamespace(page, 'moved');

  const updated = await Promise.all(controls.map(control => measureSiderGlyph(control, 'moved')));
  const retained = {
    editor: await editor.evaluate((node, previous) => node === previous, originalEditor),
    trigger: await normal.evaluate((node, previous) => node === previous, originalTrigger),
    glyph: await normal.locator('svg').evaluate((node, previous) => node === previous, originalSvg),
    focus: await editor.evaluate(node => document.activeElement === node),
    value: await editor.inputValue(),
    selection: await editor.evaluate((node: HTMLInputElement) =>
      [node.selectionStart, node.selectionEnd])
  };
  await originalEditor.dispose();
  await originalTrigger.dispose();
  await originalSvg.dispose();

  await normal.click();
  const collapsed = await measureSiderGlyph(normal, 'moved');
  await zero.click();
  const expandedZero = await measureSiderGlyph(zero, 'moved');
  const zeroPanelWidth = await page.locator('#sider-icon-zero').evaluate(node =>
    Number.parseFloat(getComputedStyle(node).width));
  const events = await page.locator('#sider-icon-events').textContent();

  return {
    initial, moved: updated.map(icon => icon.classes), reverseSide, authored,
    retained, collapsed, expandedZero, zeroPanelWidth, events
  };
}
