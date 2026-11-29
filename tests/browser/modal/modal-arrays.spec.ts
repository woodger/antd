import type { ElementHandle, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-modal-arrays-reference.json' with { type: 'json' };
import type { ModalArrayProfile } from '../fixtures/modal-arrays.types';

/** Mounts one unambiguous public entry point from the current built package. */
async function openProfile(page: Page, sample: string, options: Record<string, string> = {}) {
  const search = new URLSearchParams({ fixture: 'modal-arrays', sample, ...options });
  await page.goto(`/?${search}`);
  await expect(page.locator('#modal-arrays-fixture')).toBeAttached();
  const opener = page.getByRole('button', { name: 'Open structured modal', exact: true });
  const dialog = page.locator('dialog.structured-modal');
  await opener.click();
  await expect(dialog).toBeVisible();
  return { dialog, opener };
}

/** Exercises a controlled owner update without moving the dialog's current focus. */
async function invoke(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true, includeHidden: true })
    .evaluate((button: HTMLButtonElement) => button.click());
}

/** Compares the content slots, direct footer, and native dialog after each owner action. */
async function snapshot(page: Page, family: ModalArrayProfile['family'], initial?: ElementHandle) {
  return page.locator('dialog.structured-modal').evaluate((dialog, { family, initial }) => {
    const title = dialog.querySelector('.ant-modal-title, .ant-modal-confirm-title');
    const nameId = dialog.getAttribute('aria-labelledby');
    const bodySelector = family === 'modal' ? '.ant-modal-body' : '.ant-modal-confirm-content';
    const body = dialog.querySelector(bodySelector);
    const close = dialog.querySelector('.ant-modal-close');
    const icon = dialog.querySelector('.ant-modal-confirm-body');
    const mainFooter = dialog.querySelector('.ant-modal-footer, .ant-modal-confirm-btns');
    const afterConfirmation = dialog.querySelector('.ant-modal-confirm-body-wrapper');

    /** Reads the text and marked author elements inside a single slot. */
    function describe(node: Element | null) {
      if (!node) {
        return null;
      }
      return {
        text: node.textContent.trim(),
        marks: [...node.querySelectorAll<HTMLElement>('[data-modal-mark]')]
          .map(mark => mark.dataset.modalMark)
      };
    }

    /** Removes renderer comments and outer formatting spaces from a group's authored parts. */
    function partsText(parts: ChildNode[]) {
      return parts.filter(part => part.nodeType !== Node.COMMENT_NODE)
        .map(part => part.textContent).join('').trim();
    }

    const actions = [...mainFooter?.querySelectorAll('.ant-btn') ?? []].map(button => {
      const actionIcon = button.querySelector('.ant-btn-icon');
      const label = [...button.childNodes].filter(part => part !== actionIcon);
      return {
        icon: describe(actionIcon),
        text: partsText(label),
        marks: [...button.querySelectorAll<HTMLElement>('[data-modal-mark]')]
          .filter(mark => !actionIcon?.contains(mark)).map(mark => mark.dataset.modalMark)
      };
    });
    const footerParts = actions.length ? [] : family === 'modal' ? [...mainFooter?.childNodes ?? []]
      : [...afterConfirmation?.childNodes ?? []].filter(node => node.nodeType === Node.TEXT_NODE
        || node instanceof HTMLElement && node.matches('[data-modal-mark]'));
    const iconParts = [...icon?.childNodes ?? []].filter(node => node.nodeType === Node.TEXT_NODE
      || node instanceof Element && !node.classList.contains('ant-modal-confirm-paragraph'));

    return {
      title: describe(title),
      accessibleTitle: nameId
        ? dialog.ownerDocument.getElementById(nameId)?.textContent.trim() ?? null : null,
      body: describe(body),
      close: describe(close),
      icon: icon ? {
        text: partsText(iconParts),
        marks: [...icon.querySelectorAll<HTMLElement>(':scope > [data-modal-mark]')]
          .map(mark => mark.dataset.modalMark)
      } : null,
      actions,
      footer: {
        wrapper: Boolean(mainFooter),
        text: partsText(footerParts),
        marks: footerParts.filter((node): node is HTMLElement =>
          node instanceof HTMLElement && node.matches('[data-modal-mark]'))
          .map(node => node.dataset.modalMark)
      },
      visible: dialog.matches('dialog[open]'),
      retained: initial ? initial === dialog : null
    };
  }, { family, initial });
}

for (const sample of reference.cases) {
  test(`structured dialog content follows ${sample.name}`, async ({ page }) => {
    const { dialog, opener } = await openProfile(page, sample.name);
    let initial: ElementHandle | undefined;
    for (const { frame, ...expected } of sample.frames) {
      if (frame === 'closed') {
        await invoke(page, 'Close structured modal');
      }
      else if (frame === 'updated') {
        await invoke(page, 'Update structured content');
      }
      else if (frame === 'reopened') {
        await opener.click();
      }

      await expect.poll(() => snapshot(page, sample.family as ModalArrayProfile['family'], initial))
        .toEqual(expected);
      if (frame === 'initial') {
        initial = await dialog.elementHandle();
      }
    }
  });
}

test('lazy Modal retains hidden arrays and keeps the mounted Snippet draft and selection', async ({
  page
}) => {
  const { dialog, opener } = await openProfile(page, 'modal-state', { mutable: 'true', draft: 'true' });
  const field = dialog.getByRole('textbox', { name: 'Structured draft', includeHidden: true });
  const title = dialog.locator('[data-ant-modal-title]');
  await field.fill('Kept draft');
  await field.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5));
  const original = await field.elementHandle();

  await invoke(page, 'Update structured content');

  await expect(title).toHaveText('Title 2 Title');
  await expect(field).toBeFocused();
  await invoke(page, 'Close structured modal');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await invoke(page, 'Update structured content');
  await invoke(page, 'Update mounted Snippet');

  await expect(title).toHaveText('Title 2 Title');
  await expect(dialog.locator('[data-ant-modal-body]')).toHaveText('Body 2 Body edited');
  await opener.click();

  await expect(dialog).toHaveAccessibleName('Title 3 Title');
  await expect(dialog.locator('[data-ant-modal-body]')).toHaveText('Body 3 Body edited');
  await expect(field).toHaveValue('Kept draft');
  expect(await field.evaluate((node, before) => node === before, original)).toBe(true);
  expect(await field.evaluate((node: HTMLInputElement) =>
    [node.selectionStart, node.selectionEnd])).toEqual([1, 5]);
});

test('keeps the default eager Svelte dialog and updates its closed content', async ({ page }) => {
  await page.goto('/?fixture=modal-arrays&sample=modal-state&eager');
  const dialog = page.locator('dialog.structured-modal');
  await expect(dialog).toBeAttached();
  const original = await dialog.elementHandle();
  await expect(dialog).toBeHidden();

  await invoke(page, 'Update structured content');

  await expect(dialog.locator('[data-ant-modal-title]')).toHaveText('Title 2 Title');
  await page.getByRole('button', { name: 'Open structured modal', exact: true }).click();
  await expect(dialog).toHaveAccessibleName('Title 2 Title');
  expect(await dialog.evaluate((node, before) => node === before, original)).toBe(true);
});

test('updates contextual confirmation arrays without replacing the pending action', async ({ page }) => {
  const { dialog, opener } = await openProfile(page, 'confirm-state');
  const ok = dialog.locator('[data-ant-modal-action="ok"]');
  const original = await ok.elementHandle();
  await expect(ok).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(ok).toBeDisabled();

  await invoke(page, 'Update structured content');
  await invoke(page, 'Update structured content');

  await expect(dialog).toHaveAccessibleName('Title 3 Title');
  await expect(ok).toContainText('Confirm 3 Confirm');
  await expect(ok).toBeDisabled();
  expect(await ok.evaluate((node, before) => node === before, original)).toBe(true);
  await expect(page.locator('#structured-presses')).toHaveText('1');
  await expect(page.locator('#structured-result')).toHaveText('pending');

  await invoke(page, 'Resolve structured confirmation');

  await expect(dialog).toHaveCount(0);
  await expect(page.locator('#structured-result')).toHaveText('true');
  await expect(opener).toBeFocused();
});
