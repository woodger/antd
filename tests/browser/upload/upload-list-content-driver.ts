// Shares the inputs and observable file-list sequence with the published React build.
import type { Page } from '@playwright/test';
import type { UploadFile } from '@woodger/antd';

export const uploadListContentProfiles = [
  { id: 'text', dragger: false, direction: 'ltr', hasPreview: true },
  { id: 'picture', dragger: true, direction: 'rtl', hasPreview: false },
  { id: 'picture-card', dragger: false, direction: 'ltr', hasPreview: true },
  { id: 'picture-circle', dragger: true, direction: 'rtl', hasPreview: true }
] as const;

export type UploadListContentProfile = (typeof uploadListContentProfiles)[number];
export type ContentFile = UploadFile<{ caption: string }>;
export const uploadListContentViewport = { width: 960, height: 740 };
export const uploadListContentPhases = [
  'composed', 'file-content', 'updated-file', 'zero', 'empty-array',
  'false', 'empty-string', 'true', 'absent'
] as const;
export type ContentPhase = (typeof uploadListContentPhases)[number];
export const uploadListStaticContent = {
  zero: 0, 'empty-array': [], false: false, 'empty-string': '', true: true, absent: null
} as const;

/** Uses web preview links without loading image or upload resources. */
export function createContentFiles(): ContentFile[] {
  return [
    { uid: 'first', name: 'alpha.txt', status: 'done', url: '#alpha', response: { caption: 'A' } },
    { uid: 'second', name: 'beta.txt', status: 'done', url: '#beta' },
    { uid: 'third', name: 'gamma.txt', status: 'done', thumbUrl: '#gamma' },
    { uid: 'pending', name: 'pending.txt', status: 'uploading' }
  ];
}

/** Replaces the payload for the first row while retaining its UID and preview destination. */
export function updateContentFiles(files: ContentFile[]): ContentFile[] {
  return files.map(file => file.uid === 'first' ? { ...file, response: { caption: 'B' } } : file);
}

/** Reads file content independently of renderer markers and filename control tags. */
function snapshotUploadListContent() {
  /** Records the authored elements as well as the visible text of the slot. */
  function content(node: Element) {
    return {
      text: node.textContent?.trim() ?? '',
      parts: [...node.querySelectorAll('[data-upload-list-part]')].map(part => ({
        tag: part.localName,
        name: part.getAttribute('data-upload-list-part'),
        text: part.textContent
      }))
    };
  }

  const rows = document.querySelectorAll('#upload-list-content .ant-upload-list-item');
  return [...rows].map(row => {
    const name = row.querySelector('.ant-upload-list-item-name');
    const extra = name?.querySelector('.ant-upload-list-item-extra');
    const actions = row.querySelectorAll('.ant-upload-list-item-actions > [aria-label]');
    return {
      name: name?.getAttribute('title'),
      extra: extra ? content(extra) : null,
      actions: [...actions].map(action => ({
        label: action.getAttribute('aria-label'),
        title: action.getAttribute('title'),
        iconOnly: action.classList.contains('ant-btn-icon-only'),
        defaultGraphic: Boolean(action.querySelector('svg')),
        ...content(action)
      }))
    };
  });
}

/** Exercises pointer actions, controlled content changes and a keyboard removal. */
export async function observeUploadListContent(page: Page, profile: UploadListContentProfile) {
  const host = page.locator('#upload-list-content');
  const row = host.locator('.ant-upload-list-item').first();
  const actions = row.locator('.ant-upload-list-item-actions');
  const preview = actions.getByLabel('Preview file', { exact: true });
  const download = actions.getByLabel('Download file', { exact: true });
  const remove = actions.getByLabel('Remove file', { exact: true });
  const advance = host.getByRole('button', { name: 'Update file-list content' });
  await row.waitFor();
  const frames = [{ phase: 'composed', rows: await page.evaluate(snapshotUploadListContent) }];

  await row.hover();
  if (profile.id === 'picture-card' || profile.id === 'picture-circle') {
    await preview.locator('[data-upload-list-part]').click();
  }
  await download.locator('[data-upload-list-part]').click();
  await remove.locator('[data-upload-list-part]').click();
  await page.waitForFunction(() => {
    const output = document.querySelector('#upload-list-events');
    return output?.textContent?.includes('"remove:first"');
  });

  const controls = [row, download, remove, host.locator('input[type=file]')];
  const originals = await Promise.all(controls.map(control => control.elementHandle()));
  await download.focus();

  try {
    for (const phase of uploadListContentPhases.slice(1)) {
      await advance.dispatchEvent('click');
      await page.waitForFunction(phase => {
        return document.querySelector('#upload-list-content')?.getAttribute('data-phase') === phase;
      }, phase);
      frames.push({ phase, rows: await page.evaluate(snapshotUploadListContent) });
    }

    const sameControls = await Promise.all(controls.map((control, index) =>
      control.evaluate((node, original) => node === original, originals[index])));
    const retainedFocus = await download.evaluate(node => document.activeElement === node);
    await remove.press('Enter');
    await page.waitForFunction(() => {
      return document.querySelectorAll('#upload-list-content .ant-upload-list-item').length === 3;
    });

    const events = await page.locator('#upload-list-events').textContent();
    return { frames, sameControls, retainedFocus, events };
  }
  finally {
    await Promise.all(originals.map(original => original.dispose()));
  }
}
