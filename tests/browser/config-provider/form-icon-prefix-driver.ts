import type { Page } from '@playwright/test';

export const formIconProfiles = [
  { id: 'canonical', componentPrefix: undefined },
  { id: 'custom', componentPrefix: 'suite' }
] as const;

export const feedbackStatuses = ['success', 'warning', 'error', 'validating'] as const;
export const formIconTheme = {
  token: { motion: false },
  components: { Button: { onlyIconSize: 20, onlyIconSizeSM: 16, onlyIconSizeLG: 24 } }
};

const prefixes = ['anticon', 'glyph', 'moved', 'local'];

/** Reads the glyph classes on both the React icon spans and the Svelte SVGs. */
async function readIcons(page: Page) {
  return await page.locator('[data-form-icon-field]').evaluateAll((fields, namespaces) => {
    const selector = namespaces.map(prefix => `[class~="${prefix}"]`).join(',');
    const icons: Record<string, string[]> = {};
    for (const field of fields) {
      icons[field.id] = Array.from(field.querySelectorAll(selector), icon => {
        return [...icon.classList].filter(token => namespaces.some(prefix =>
          token === prefix || token.startsWith(`${prefix}-`))).sort().join(' ');
      }).sort();
    }
    return icons;
  }, prefixes);
}

/** Checks the applied Button icon styles independently of the surrounding element tags. */
async function readButtonIconStyles(page: Page, prefix: string) {
  return await page.locator('[data-form-icon-button]').evaluateAll((fields, namespace) => {
    const styles: Record<string, { fontSize: string; alignment: string } | null> = {};
    for (const field of fields) {
      const glyph = field.querySelector(`[class~="${namespace}"]`);
      if (!glyph) {
        styles[field.id] = null;
        continue;
      }
      const { fontSize, verticalAlign } = getComputedStyle(glyph);
      styles[field.id] = { fontSize, alignment: verticalAlign };
    }
    return styles;
  }, prefix);
}

/** Changes only the namespace after editing and records whether the editor and spinner survive. */
export async function observeFormIcons(page: Page) {
  const password = page.locator('#password input');
  await password.waitFor();
  const initial = await readIcons(page);
  const buttonStyles = await readButtonIconStyles(page, 'glyph');
  await password.focus();
  await page.locator('#password svg').click();
  const revealed = (await readIcons(page)).password;
  await password.fill('secret draft');

  const editor = await password.evaluateHandle((input: HTMLInputElement) => {
    input.setSelectionRange(2, 7, 'backward');
    return input;
  });
  const spinner = await page.locator('#search-loading svg').elementHandle();
  try {
    await page.locator('#rename-form-icons').evaluate(button => (button as HTMLButtonElement).click());
    await page.locator('#rename-form-icons[data-icon-prefix="moved"]').waitFor();

    const updated = await readIcons(page);
    const updatedButtonStyles = await readButtonIconStyles(page, 'moved');
    const edit = await password.evaluate((input: HTMLInputElement, previous) => ({
      sameEditor: input === previous,
      focused: document.activeElement === input,
      value: input.value,
      type: input.type,
      selection: [input.selectionStart, input.selectionEnd, input.selectionDirection]
    }), editor);
    const sameSpinner = await page.locator('#search-loading svg').evaluate((svg, previous) =>
      svg === previous, spinner);
    return { initial, revealed, updated, buttonStyles, updatedButtonStyles, edit, sameSpinner };
  }
  finally {
    await editor.dispose();
    await spinner.dispose();
  }
}
