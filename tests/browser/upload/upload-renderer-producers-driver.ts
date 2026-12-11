import type { UploadFile } from '@woodger/antd';
import type { Page } from '@playwright/test';

export const uploadRendererViewport = { width: 960, height: 720 };
export const uploadRendererListTypes = ['text', 'picture', 'picture-card', 'picture-circle'] as const;
export const uploadRendererLocale = {
  uploading: 'Uploading', downloadFile: 'Download', removeFile: 'Remove',
  uploadError: 'Upload failed', previewFile: 'Preview'
};

/** Gives all renderers the same controlled files, including an already available thumbnail. */
export function createUploadRendererFiles(updated = false): UploadFile<{ caption: string; }>[] {
  const svg = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/%3E';
  const ready = { uid: 'ready', name: 'Ready file', status: 'done', url: '#ready', thumbUrl: svg,
    response: { caption: updated ? 'New image' : 'Ready image' } } as const;
  const pending = { uid: 'pending', name: 'Pending file', status: 'uploading', url: '#pending',
    response: { caption: 'Working' } } as const;
  const broken = { uid: 'broken', name: 'Broken file', status: 'error', error: { message: 'Failure' },
    response: { caption: updated ? 'New error' : 'Failed icon' } } as const;
  return updated ? [broken, ready, pending] : [ready, pending, broken];
}

/** Reads render output and event order without depending on either runtime's internal nodes. */
function readFrame(page: Page) {
  return page.locator('#upload-renderer-producers').evaluate(owner => {
    const containers = owner.querySelectorAll('.ant-upload-list-item-container');
    const items = Array.from(containers, container => {
      const row = container.querySelector('.ant-upload-list-item');
      const text = Array.from(container.childNodes)
        .filter(node => node.nodeType === Node.TEXT_NODE)
        .map(node => node.textContent).join('').trim();
      const preview = row?.querySelector('[aria-label="Preview"]');
      const remove = row?.querySelector<HTMLButtonElement>('button[aria-label="Remove"]');
      const download = row?.querySelector<HTMLButtonElement>('button[aria-label="Download"]');
      return {
        text,
        name: row?.querySelector('.ant-upload-list-item-name')?.textContent?.trim() ?? null,
        icon: row?.querySelector('.ant-upload-list-item-thumbnail')?.textContent?.trim() ?? null,
        image: Boolean(row?.querySelector('.ant-upload-list-item-image')),
        preview: preview?.textContent?.trim() ?? null,
        remove: remove ? [remove.textContent?.trim(), remove.disabled] : null,
        download: download ? [download.textContent?.trim(), download.disabled] : null
      };
    });

    return {
      items,
      events: JSON.parse(owner.querySelector('[data-renderer-events]')?.textContent ?? '[]') as string[]
    };
  });
}

/** Exercises click and keyboard paths, then replaces and reorders the controlled data. */
export async function observeUploadRendererProducers(page: Page) {
  const owner = page.locator('#upload-renderer-producers');
  const ready = owner.locator('.ant-upload-list-item-container', { hasText: 'Ready file' });
  const download = ready.locator('[data-authored-graphic="download"]');
  const remove = ready.getByRole('button', { name: 'Remove' });
  await ready.waitFor();
  const initial = await readFrame(page);

  await ready.hover();
  await download.click();
  await remove.press('Enter');
  await owner.getByRole('button', { name: 'Preview current broken file' }).click();
  const actions = await readFrame(page);

  await owner.getByRole('button', { name: 'Update controlled files' }).dispatchEvent('click');
  await ready.getByText('New image', { exact: true }).waitFor({ state: 'attached' });
  await owner.getByRole('button', { name: 'Preview current broken file' }).click();
  const updated = await readFrame(page);

  return { initial, actions, updated };
}
