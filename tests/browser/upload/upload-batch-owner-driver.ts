import type { Page } from '@playwright/test';

export interface UploadBatchOwnerCase {
  id: 'function-data' | 'object-data' | 'selected-batch' | 'ref-batch';
  drag: boolean;
}

export const uploadBatchOwnerCases: UploadBatchOwnerCase[] = [
  { id: 'function-data', drag: false },
  { id: 'object-data', drag: true },
  { id: 'selected-batch', drag: false },
  { id: 'ref-batch', drag: true }
];

/** Uploads through the public input or ref and records the same owner changes in both runtimes. */
export async function observeUploadBatchOwner(page: Page, sample: UploadBatchOwnerCase) {
  const prepared = sample.id === 'function-data' || sample.id === 'object-data';
  const viaRef = sample.id === 'ref-batch';
  const files = ['a.txt', 'b.txt', 'manual.txt', 'skip.txt'];
  const steps = [];

  if (viaRef) {
    await useControl(page, 'run-batch');
  }
  else {
    await selectFiles(page, files);
  }

  if (prepared) {
    await waitForRecord(page, 'action', 2);
    steps.push({ step: 'preparing', ...await readBatch(page) });
    await useControl(page, 'sign-b');
    await waitForRecord(page, sample.id === 'function-data' ? 'data' : 'signed', 1);
    steps.push({ step: 'second-action-resolved', ...await readBatch(page) });

    await useControl(page, 'sign-a');
    if (sample.id === 'function-data') {
      await waitForRecord(page, 'data-ready', 1);
      steps.push({ step: 'waiting-for-second-data', ...await readBatch(page) });
      await useControl(page, 'finish-b-data');
    }
  }

  await waitForRecord(page, viaRef ? 'change' : 'request', viaRef ? 3 : 2);
  steps.push({ step: 'batch', ...await readBatch(page) });

  if (!prepared) {
    await selectFiles(page, ['later.txt']);
    await waitForRecord(page, 'request', viaRef ? 1 : 3);
    steps.push({ step: 'next-selection', ...await readBatch(page) });
  }

  return steps;
}

/** Selects real files without a platform picker or a network request. */
async function selectFiles(page: Page, names: string[]) {
  await page.locator('#upload-batch-host input[type=file]').setInputFiles(names.map(name => ({
    name, mimeType: 'text/plain', buffer: Buffer.from(name)
  })));
}

/** Changes the fixture owner without introducing a focus or blur event. */
async function useControl(page: Page, id: string) {
  await page.locator('#' + id).evaluate((button: HTMLButtonElement) => button.click());
}

/** Waits for a completed stage using the public callback ledger. */
async function waitForRecord(page: Page, kind: string, count: number) {
  await page.waitForFunction(({ kind, count }) => {
    const text = document.getElementById('upload-batch-events')?.textContent;
    const events = text ? JSON.parse(text) as unknown[][] : [];
    return events.filter(event => event[0] === kind).length >= count;
  }, { kind, count });
}

/** Reads the callback sequence together with the accepted list at a settled boundary. */
async function readBatch(page: Page) {
  return page.evaluate(() => {
    const events = document.getElementById('upload-batch-events')?.textContent;
    const list = document.getElementById('upload-batch-list')?.textContent;
    if (!events || !list) throw new Error('Missing the upload batch records');
    return { events: JSON.parse(events) as unknown[][], files: JSON.parse(list) as unknown[][] };
  });
}
