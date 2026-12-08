import type { Page } from '@playwright/test';

/** Waits until the chosen file is handed to the custom transport. */
async function waitForRequest(page: Page, name: string) {
  await page.waitForFunction(name => {
    const text = document.getElementById('upload-release-events')?.textContent ?? '[]';
    const events = JSON.parse(text) as unknown[][];
    return events.some(event => event[0] === 'request' && event[1] === name);
  }, name);
}

/** Sends a file through the native drop target instead of the file input. */
async function dropFile(page: Page, name: string) {
  const dataTransfer = await page.evaluateHandle(name => {
    const transfer = new DataTransfer();
    const file = new File([name], name, { type: 'text/plain' });
    transfer.items.add(file);
    return transfer;
  }, name);
  try {
    await page.locator('#upload-release-host .ant-upload-btn').dispatchEvent('drop', { dataTransfer });
  }
  finally {
    await dataTransfer.dispose();
  }
}

/** Replays the owner and transport actions without changing focus. */
export async function actOnUploadRelease(page: Page, action: string) {
  const [command, name] = action.split(':', 2);
  if (command === 'mount') {
    return;
  }
  if (command === 'pick') {
    await page.locator('#upload-release-host input[type=file]').setInputFiles({
      name,
      mimeType: 'text/plain',
      buffer: Buffer.from(name)
    });
    await waitForRequest(page, name);
    return;
  }
  if (command === 'drop') {
    await dropFile(page, name);
    await waitForRequest(page, name);
    return;
  }

  await page.locator('#upload-release-command').evaluate((element: HTMLButtonElement, action) => {
    element.value = action;
    element.click();
  }, action);
}

/** Reads displayed file names, the public fileList getter, and native focus. */
export async function readUploadRelease(page: Page) {
  await page.locator('#upload-release-inspect').dispatchEvent('click');
  return page.evaluate(() => {
    const names = document.querySelectorAll('#upload-release-host .ant-upload-list-item-name');
    return {
      rows: Array.from(names, node => node.textContent),
      files: JSON.parse(document.getElementById('upload-release-files')?.textContent ?? '[]'),
      events: JSON.parse(document.getElementById('upload-release-events')?.textContent ?? '[]'),
      focused: document.activeElement?.id === 'upload-release-editor'
    };
  });
}
