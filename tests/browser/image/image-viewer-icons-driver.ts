// Observes the stock preview controls in their live provider and portal.
import type { Locator, Page } from '@playwright/test';

export const imageViewerIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-image', direction: 'ltr' },
  { id: 'global-rtl', root: 'suite', component: 'suite-image', direction: 'rtl' }
] as const;
export const imageViewerIconTheme = { token: { motion: false } };
const photo = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#1677ff"/></svg>'
);
export const imageViewerIconItems = ['First', 'Second', 'Third'].map((alt, index) => ({
  src: `${photo}#${index}`, alt
}));
const actions = [
  'close', 'switch-prev', 'switch-next', 'actions-action-flipY', 'actions-action-flipX',
  'actions-action-rotateLeft', 'actions-action-rotateRight', 'actions-action-zoomIn',
  'actions-action-zoomOut'
] as const;

type Profile = typeof imageViewerIconProfiles[number];

/** Compares the SVG and its namespace separately from the surrounding control. */
function measureGlyph(svg: Locator, namespace: string) {
  return svg.evaluate((node, namespace) => {
    const owner = node.parentElement;
    if (!owner) {
      throw new Error('Missing Image preview icon owner');
    }

    const { width, height, color, fillRule, transform } = getComputedStyle(node);
    let quarterTurn = false;
    if (transform !== 'none') {
      const matrix = new DOMMatrixReadOnly(transform);
      quarterTurn = Math.abs(matrix.a) < 0.0001 && Math.abs(matrix.b - 1) < 0.0001;
    }

    return {
      classes: [...owner.classList].filter(name => name === namespace
        || name.startsWith(namespace + '-')),
      name: node.getAttribute('data-icon'), viewBox: node.getAttribute('viewBox'),
      paths: [...node.querySelectorAll('path')].map(path => path.getAttribute('d')),
      width: Number.parseFloat(width), height: Number.parseFloat(height), color, fillRule, quarterTurn
    };
  }, namespace);
}

/** Changes the provider while keeping the preview controls and their focus live. */
export async function observeImageViewerIcons(page: Page, profile: Profile) {
  const preview = `${profile.component}-preview`;
  const viewer = page.locator(`[class~="${preview}"]:visible`);
  const zoom = viewer.locator(`[class~="${preview}-actions-action-zoomIn"]`);
  const zoomGlyph = zoom.locator('svg');
  const close = viewer.locator(`[class~="${preview}-close"]`);

  await page.locator('#image-viewer-open-group').click();
  await viewer.waitFor({ state: 'visible' });
  const initial = [];
  for (const action of actions) {
    const glyph = viewer.locator(`[class~="${preview}-${action}"] svg`);
    const appearance = await measureGlyph(glyph, 'glyph');
    initial.push({ action, appearance });
  }

  await zoom.focus();
  const originalViewer = await viewer.elementHandle();
  const originalZoom = await zoom.elementHandle();
  const originalGlyph = await zoomGlyph.elementHandle();

  await page.locator('#image-viewer-icon-namespace').evaluate((input: HTMLInputElement) => {
    input.value = 'moved';
    const event = new Event('input', { bubbles: true });
    input.dispatchEvent(event);
  });
  await page.locator('#image-viewer-icons-fixture[data-image-icons="moved"]').waitFor();

  const moved = [];
  for (const action of actions) {
    const glyph = viewer.locator(`[class~="${preview}-${action}"] svg`);
    const { classes } = await measureGlyph(glyph, 'moved');
    moved.push(classes);
  }
  const retained = {
    viewer: await viewer.evaluate((node, previous) => node === previous, originalViewer),
    control: await zoom.evaluate((node, previous) => node === previous, originalZoom),
    glyph: await zoomGlyph.evaluate((node, previous) => node === previous, originalGlyph),
    focus: await zoom.evaluate(node => document.activeElement === node)
  };
  await originalViewer.dispose();
  await originalZoom.dispose();
  await originalGlyph.dispose();

  await viewer.locator(`[class~="${preview}-switch-next"]`).click();
  const next = viewer.locator(`[class~="${preview}-img"][src$="#1"]`);
  await next.waitFor({ state: 'visible' });
  const progress = await viewer.locator(`[class~="${preview}-progress"]`).textContent();
  await close.click();
  await viewer.waitFor({ state: 'hidden' });
  const events = await page.locator('#image-viewer-icon-events').textContent();

  await page.locator('#image-viewer-open-single').click();
  await viewer.waitFor({ state: 'visible' });
  const authored = await close.locator('[data-image-authored-close]').textContent();
  const nested = await measureGlyph(zoomGlyph, 'anticon');
  await close.click();
  await viewer.waitFor({ state: 'hidden' });

  return { initial, moved, retained, progress, events, authored, nested: nested.classes };
}
