// Compares the refresh control and preserved QR drawing in the same browser session.
import type { Locator, Page } from '@playwright/test';

export const qrcodeIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-qrcode', direction: 'ltr' },
  { id: 'shared-rtl', root: 'suite', component: 'suite-qrcode', direction: 'rtl' },
  { id: 'local', root: 'suite', component: 'work-code', direction: 'ltr' }
] as const;
export const qrcodeIconTypes = ['canvas', 'svg'] as const;
export const qrcodeIconTheme = { token: { motion: false, fontSize: 18 } };
export const qrcodeIconValue = 'fixture example';
export const qrcodeIconSize = 144;

type Profile = typeof qrcodeIconProfiles[number];
type Drawing = typeof qrcodeIconTypes[number];

/** Reads the measured SVG and its owning refresh button's public text. */
async function readRefresh(button: Locator) {
  const glyph = await button.locator('svg').evaluate(svg => {
    const classes = [...svg.parentElement?.classList ?? []]
      .filter(name => /^(anticon|glyph|moved)(-|$)/.test(name));
    const { width, height } = getComputedStyle(svg);
    return { classes, width, height, name: svg.getAttribute('data-icon'),
      viewBox: svg.getAttribute('viewBox'), path: svg.querySelector('path')?.getAttribute('d') };
  });
  const text = (await button.innerText()).trim();
  return { glyph, text };
}

/** Confirms there is a painted drawing and compares its data only within this browser. */
function readDrawing(drawing: Locator) {
  return drawing.evaluate(node => {
    if (node instanceof HTMLCanvasElement) {
      const copy = document.createElement('canvas');
      copy.width = copy.height = 1;
      const context = copy.getContext('2d');
      if (!context) {
        throw new Error('Missing QR canvas pixel reader');
      }

      context.drawImage(node, 0, 0, 1, 1, 0, 0, 1, 1);
      const painted = context.getImageData(0, 0, 1, 1).data[3] > 0;
      return { painted, data: node.toDataURL() };
    }

    const paths = [...node.querySelectorAll('path')].map(path => ({
      d: path.getAttribute('d'), fill: path.getAttribute('fill')
    }));
    return { painted: Boolean(paths[1]?.d), data: JSON.stringify(paths) };
  });
}

/** Updates the provider without transferring focus from the refresh button. */
async function renameReload(page: Page) {
  const input = page.getByRole('textbox', { name: 'QR icon prefix' });
  await input.evaluate((element: HTMLInputElement) => {
    element.value = 'moved';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('[data-qrcode-icon-namespace="moved"]').waitFor();
}

/** Exercises the expired state, custom status rendering, and an explicit namespace reset. */
export async function observeQRCodeIcons(page: Page, profile: Profile, type: Drawing) {
  const root = page.locator(`[class~=${JSON.stringify(profile.component)}]`);
  const coverSelector = `[class~=${JSON.stringify(`${profile.component}-cover`)}]`;
  const cover = root.locator(coverSelector);
  const refresh = cover.locator('button');
  const drawing = root.locator(`:scope > ${type}`);
  const report = page.locator('#qr-icon-events');

  await refresh.focus();
  const original = await root.evaluateHandle((node, { coverSelector, type }) => ({
    root: node, button: node.querySelector(`${coverSelector} button`),
    svg: node.querySelector(`${coverSelector} button svg`), drawing: node.querySelector(`:scope > ${type}`)
  }), { coverSelector, type });
  const initial = await readRefresh(refresh);
  const before = await readDrawing(drawing);

  await renameReload(page);
  const renamed = await readRefresh(refresh);
  const after = await readDrawing(drawing);
  const retained = await root.evaluate((node, { original, coverSelector, type }) => {
    const button = node.querySelector(`${coverSelector} button`);
    return { root: node === original.root, button: button === original.button,
      icon: button?.querySelector('svg') === original.svg, focus: button === document.activeElement,
      drawing: node.querySelector(`:scope > ${type}`) === original.drawing };
  }, { original, coverSelector, type });
  await original.dispose();

  await page.keyboard.press('Enter');
  await cover.waitFor({ state: 'hidden' });
  const defaultEvents = await report.textContent();

  await page.getByRole('button', { name: 'Show custom status' }).click();
  const authored = { mark: await cover.locator('[data-qrcode-authored]').getAttribute('class'),
    text: await refresh.textContent(), svgCount: await cover.locator('svg').count() };
  await refresh.click();
  await cover.waitFor({ state: 'hidden' });
  const authoredEvents = await report.textContent();

  await page.getByRole('button', { name: 'Show default icon prefix' }).click();
  const reset = await readRefresh(refresh);

  return { initial, renamed, retained, painted: before.painted && after.painted,
    sameDrawing: before.data === after.data, defaultEvents, authored, authoredEvents, reset };
}
