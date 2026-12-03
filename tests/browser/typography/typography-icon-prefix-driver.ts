import type { Page, Locator } from '@playwright/test';

export const typographyIconProfiles = [
  { id: 'canonical', componentPrefix: undefined, editorPrefix: undefined },
  { id: 'custom', componentPrefix: 'suite', editorPrefix: 'prose' }
] as const;

export const typographyIconTheme = {
  token: { motion: false, fontSize: 16, colorLink: '#21558a', colorSuccess: '#346536' }
};
export const typographyClipboardText = 'Prepared clipboard text';
const draftText = 'Draft kept while renaming';
const namespaces = ['anticon', 'glyph', 'moved', 'edited', 'local'];

/** Reads visible glyph tokens without counting component or framework classes. */
async function readIcons(page: Page) {
  return page.locator('[data-typography-icon-field]').evaluateAll((fields, prefixes) => {
    const selector = prefixes.map(prefix => `[class~="${prefix}"]`).join(',');
    return Object.fromEntries(fields.map(field => {
      const icons = Array.from(field.querySelectorAll(selector), icon => {
        const classes = [...icon.classList].filter(token => prefixes.some(prefix =>
          token === prefix || token.startsWith(`${prefix}-`))).sort().join(' ');
        const { color, fontSize } = getComputedStyle(icon);
        return { classes, color, fontSize };
      });
      return [field.id, icons];
    }));
  }, namespaces);
}

/** Records the animation's CSS name and duration without sampling its rotating geometry. */
async function readAnimation(glyph: Locator) {
  return glyph.evaluate(node => node.getAnimations({ subtree: true }).flatMap(animation => {
    if (!(animation instanceof CSSAnimation)) {
      return [];
    }
    return [{ name: animation.animationName, duration: animation.effect?.getTiming().duration }];
  }));
}

/** Updates only the provider value and leaves the focused field and pointer in place. */
async function renameIcons(page: Page, prefix: string) {
  await page.locator('#typography-icon-prefix-value').evaluate((input: HTMLInputElement, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, prefix);
  await page.locator(`[data-typography-icon-prefix="${prefix}"]`).waitFor();
}

/** Records a pending copy while its button keeps focus and its tooltip remains open. */
async function observePendingCopy(page: Page) {
  const copy = page.getByRole('button', { name: 'Copy draft', exact: true });
  await copy.click();
  await copy.locator('[class~="glyph-loading"], [class~="anticon-loading"]').waitFor();
  await copy.hover();
  await page.clock.runFor(600);

  const tooltip = page.getByRole('tooltip', { name: 'Copy draft', exact: true });
  const glyph = copy.locator('span').first();
  const oldTooltip = await tooltip.elementHandle();
  const oldGlyph = await glyph.elementHandle();
  const oldButton = await copy.elementHandle();
  try {
    const initial = (await readIcons(page)).copy;
    const animation = await readAnimation(glyph);
    await renameIcons(page, 'moved');
    const { copy: icons, inherit, local, reset } = await readIcons(page);
    const focus = await copy.evaluate((button, previous) => ({
      sameButton: button === previous, focused: document.activeElement === button
    }), oldButton);

    return {
      initial, animation, icons, inherit, local, reset, focus,
      renamedAnimation: await readAnimation(glyph),
      sameGlyph: await glyph.evaluate((node, previous) => node === previous, oldGlyph),
      sameTooltip: await tooltip.evaluate((node, previous) => node === previous, oldTooltip)
    };
  }
  finally {
    await oldTooltip.dispose();
    await oldGlyph.dispose();
    await oldButton.dispose();
  }
}

/** Renames the editor icon while a draft and backward selection are still active. */
async function observeEditing(page: Page) {
  const edit = page.getByRole('button', { name: 'Edit draft', exact: true });
  await edit.click();
  const editor = page.locator('#editor textarea');
  await editor.fill(draftText);
  const originalEditor = await editor.evaluateHandle((input: HTMLTextAreaElement) => {
    input.setSelectionRange(3, 11, 'backward');
    return input;
  });
  try {
    const before = (await readIcons(page)).editor;
    await renameIcons(page, 'edited');
    const after = (await readIcons(page)).editor;
    const draft = await editor.evaluate((input: HTMLTextAreaElement, previous) => ({
      sameEditor: input === previous,
      focused: document.activeElement === input,
      value: input.value,
      selection: [input.selectionStart, input.selectionEnd, input.selectionDirection]
    }), originalEditor);
    return { before, after, draft };
  }
  finally {
    await originalEditor.dispose();
  }
}

/** Runs copy and edit from user actions, then releases the async clipboard producer. */
export async function observeTypographyIconPrefix(page: Page) {
  const edit = page.getByRole('button', { name: 'Edit draft', exact: true });
  await edit.waitFor();
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(time.valueOf() + 1000);
  const initial = await readIcons(page);
  const pending = await observePendingCopy(page);
  const editing = await observeEditing(page);

  await page.locator('#finish-typography-copy').evaluate(button => (button as HTMLButtonElement).click());
  const success = page.getByRole('button', { name: 'Draft copied', exact: true });
  await success.waitFor();
  await page.locator('#typography-copy-count').filter({ hasText: /^1$/ }).waitFor();
  const editor = page.locator('#editor textarea');
  const completed = {
    icons: (await readIcons(page)).copy,
    clipboard: await page.evaluate(() => navigator.clipboard.readText()),
    editorFocused: await editor.evaluate(node => document.activeElement === node)
  };

  // Enter's native newline would replace the selected text before the keyup saves the draft.
  await editor.evaluate((input: HTMLTextAreaElement) => {
    input.setSelectionRange(input.value.length, input.value.length);
  });
  await editor.press('Enter');
  await edit.waitFor();
  const saved = {
    value: await page.locator('#typography-saved-draft').textContent(),
    focusRestored: await edit.evaluate(node => document.activeElement === node)
  };
  await page.clock.runFor(3100);
  await page.getByRole('button', { name: 'Copy draft', exact: true }).waitFor();
  const restored = (await readIcons(page)).copy;

  await page.getByRole('button', { name: 'Edit authored', exact: true }).click();
  const authoredEnter = await page.locator('[data-authored-icon="enter"]').getAttribute('class');
  return { initial, pending, editing, completed, saved, restored, authoredEnter };
}
