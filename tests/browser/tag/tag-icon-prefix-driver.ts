// Measures the glyph and label slots shared by the React and Svelte Tag implementations.
import type { Locator, Page } from '@playwright/test';

export const tagIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-tag', direction: 'ltr' },
  { id: 'shared-rtl', root: 'suite', component: 'suite-tag', direction: 'rtl' },
  { id: 'local', root: 'suite', component: 'work-tag', direction: 'ltr' }
] as const;
export const tagIconTheme = { token: { motion: false } };

/** Reads the built-in outline inside the accessible close control. */
async function readClose(close: Locator, namespace: string, component: string) {
  return close.evaluate((control, { namespace, component }) => {
    const svg = control.querySelector('svg');
    const wrapper = svg?.parentElement;
    if (!svg || !wrapper) {
      throw new Error('Missing Tag close glyph');
    }

    const { color, width, height } = getComputedStyle(svg);
    const classes = [...wrapper.classList].filter(name => name === namespace
      || name === `${namespace}-close`);
    return { classes, part: control.classList.contains(`${component}-close-icon`),
      viewBox: svg.getAttribute('viewBox'), name: svg.getAttribute('data-icon'),
      path: svg.querySelector('path')?.getAttribute('d'), color, width, height };
  }, { namespace, component });
}

/** Measures authored artwork and the gap to the content slot in the inline direction. */
async function readContent(root: Locator, bare: boolean) {
  return root.evaluate((node, bare) => {
    const svg = node.querySelector('svg');
    const label = node.lastElementChild;
    if (!svg || !label) {
      throw new Error('Missing Tag icon or content');
    }

    const { display, verticalAlign, marginBlockEnd, width, height } = getComputedStyle(svg);
    return { width, height, text: label.textContent,
      spacing: getComputedStyle(label).marginInlineStart,
      alignment: bare ? { display, verticalAlign, marginBlockEnd } : null };
  }, bare);
}

/** Normalizes the separate native pressed and React checked states. */
async function isChecked(checkable: Locator) {
  return await checkable.getAttribute('aria-pressed') === 'true'
    || await checkable.getAttribute('aria-checked') === 'true';
}

/** Reads the same icon, spacing, focus, and keyboard observations in both builds. */
export async function observeTagIcons(page: Page, component: string) {
  const close = page.locator('#tag-icon-close').getByRole('button', { name: 'Remove preview' });
  const wrapped = page.locator('#tag-icon-wrapped');
  const bare = page.locator('#tag-icon-bare');
  const checkable = page.locator('#tag-icon-checkable');
  const report = page.locator('#tag-icon-closes');
  await page.addStyleTag({ content: 'svg { display: block; }' });

  /** Reads all three authored slots and the close glyph before or after a namespace change. */
  async function frame(namespace: string) {
    return { close: await readClose(close, namespace, component),
      wrapped: await readContent(wrapped, false), bare: await readContent(bare, true),
      checkable: await readContent(checkable, true) };
  }

  const initial = await frame('glyph');
  await close.focus();
  const original = await close.evaluateHandle(button => ({ button, svg: button.querySelector('svg') }));
  await page.getByRole('textbox', { name: 'Tag icon prefix' }).evaluate((input: HTMLInputElement) => {
    input.value = 'moved';
    const inputEvent = new Event('input', { bubbles: true });
    input.dispatchEvent(inputEvent);
  });
  await page.locator('[data-tag-icons="moved"]').waitFor();
  const moved = await frame('moved');
  const retained = await close.evaluate((node, previous) => ({
    button: node === previous.button, glyph: node.querySelector('svg') === previous.svg,
    focus: document.activeElement === node
  }), original);
  await original.dispose();

  await page.getByRole('button', { name: 'Use default icons' }).click();
  const reset = await frame('anticon');
  await close.press('Enter');
  await close.waitFor();
  const canceled = await report.textContent();
  await close.press('Space');
  await close.waitFor({ state: 'detached' });
  const dismissed = await report.textContent();

  const checkedBefore = await isChecked(checkable);
  await checkable.press('Space');
  const checkedAfter = await isChecked(checkable);

  return { initial, moved, retained, reset, canceled, dismissed, checkedBefore, checkedAfter };
}
