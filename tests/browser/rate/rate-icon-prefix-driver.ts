// Measures both star layers in the published React build and the Svelte package.
import type { Locator, Page } from '@playwright/test';

export const rateIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-rate', direction: 'ltr' },
  { id: 'shared-rtl', root: 'suite', component: 'suite-rate', direction: 'rtl' },
  { id: 'local', root: 'suite', component: 'work-rate', direction: 'ltr' }
] as const;
export const rateIconTheme = {
  token: { motion: false },
  components: { Rate: { starSizeLG: 29 } }
};

type Profile = typeof rateIconProfiles[number];

/** Changes the provider without moving focus to its input. */
async function renameRateIcons(page: Page) {
  const input = page.getByRole('textbox', { name: 'Rate icon prefix' });
  await input.evaluate((element: HTMLInputElement) => {
    element.value = 'moved';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('[data-rate-icon-namespace="moved"]').waitFor();
}

/** Records the glyph class and SVG geometry in each rendered layer. */
function readIcons(icons: Locator) {
  return icons.evaluateAll(nodes => nodes.map(svg => {
    const wrapper = svg.parentElement;
    const classes = wrapper && [...wrapper.classList].filter(name =>
      /^(anticon|glyph|moved)(-|$)/.test(name)
    );
    const { width, height, color } = getComputedStyle(svg);
    return {
      classes, name: svg.getAttribute('data-icon'), viewBox: svg.getAttribute('viewBox'),
      path: svg.querySelector('path')?.getAttribute('d'), width, height, color
    };
  }));
}

/** Verifies the live prefix change on a focused half star before a real keyboard increment. */
export async function observeRateIcons(page: Page, profile: Profile) {
  const group = page.locator('#rate-icon-half');
  const radio = group.getByRole('radio').nth(1);
  const first = radio.locator(`[class~="${profile.component}-star-first"]`);
  const themed = page.locator('#rate-icon-large');
  const reset = page.locator('#rate-icon-reset');
  const authored = page.locator('#rate-icon-authored');
  const report = page.locator('#rate-icon-events');

  /** Counts the three displayed fills and reads the cumulative radio selection. */
  async function selection() {
    return {
      full: await group.locator(`[class~="${profile.component}-star-full"]`).count(),
      half: await group.locator(`[class~="${profile.component}-star-half"]`).count(),
      checked: await group.locator('[role="radio"][aria-checked="true"]').count(),
      events: await report.textContent()
    };
  }

  /** Samples the clipped half, configured large size, and independent authored or reset icons. */
  async function frame() {
    return {
      half: await readIcons(radio.locator('svg')),
      large: await readIcons(themed.locator('svg').first()),
      reset: await readIcons(reset.locator('svg').first()),
      authored: await authored.locator('[data-rate-authored]').evaluateAll(nodes =>
        nodes.map(node => node.className)),
      clip: await first.evaluate(layer => {
        const { width, overflowX, insetInlineStart, opacity } = getComputedStyle(layer);
        return { width, overflowX, insetInlineStart, opacity };
      }),
      selection: await selection()
    };
  }

  await radio.focus();
  const initial = await frame();
  const original = await radio.evaluateHandle(node => ({
    node, glyphs: [...node.querySelectorAll('svg')]
  }));

  await renameRateIcons(page);
  const renamed = await frame();
  const retained = await radio.evaluate((node, original) => {
    const glyphs = [...node.querySelectorAll('svg')];
    return {
      control: node === original.node,
      focus: node === document.activeElement,
      glyphs: glyphs.length === original.glyphs.length
        && glyphs.every((icon, index) => icon === original.glyphs[index])
    };
  }, original);
  await original.dispose();

  await page.keyboard.press(profile.direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
  const afterKey = await selection();

  return { initial, renamed, retained, afterKey };
}
