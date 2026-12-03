import type { Page } from '@playwright/test';

export const treeLoadWidgets = ['tree', 'tree-select'] as const;
export const treeLoadCases = [
  { widget: 'tree', scenario: 'overlapping' },
  { widget: 'tree', scenario: 'retry' },
  { widget: 'tree-select', scenario: 'overlapping' },
  { widget: 'tree-select', scenario: 'retry' },
  { widget: 'tree-select', scenario: 'filtered' }
] as const;
export type TreeLoadWidget = (typeof treeLoadWidgets)[number];
export type TreeLoadCase = (typeof treeLoadCases)[number]['scenario'];

// Drives controlled expansion and request settlement through the same fixture controls.
export async function observeTreeLoadOwner(page: Page, scenario: TreeLoadCase) {
  if (scenario === 'filtered') {
    return observeFilteredTreeLoad(page);
  }

  if (scenario === 'retry') {
    await useControl(page, 'start-retry');
    const first = await readEvents(page, 'start', 1);
    await useControl(page, 'reject-retry');
    const second = await readEvents(page, 'start', 2);
    await useControl(page, 'finish-retry');
    const finished = await readEvents(page, 'finish', 1);

    return [
      { step: 'first-attempt', events: first },
      { step: 'second-attempt', events: second },
      { step: 'retry-finished', events: finished }
    ];
  }

  await useControl(page, 'start-a');
  const first = await readEvents(page, 'start', 1);
  await useControl(page, 'start-b');
  const second = await readEvents(page, 'start', 2);
  await useControl(page, 'finish-b');
  const finishedB = await readEvents(page, 'finish', 1);
  await useControl(page, 'finish-a');
  const finishedA = await readEvents(page, 'finish', 2);

  return [
    { step: 'first-pending', events: first },
    { step: 'both-pending', events: second },
    { step: 'second-finished', events: finishedB },
    { step: 'first-finished', events: finishedA }
  ];
}

// Changes between the actual tree and the empty popup while its first request is pending.
export async function observeFilteredTreeLoad(page: Page, restoreBeforeCompletion = false) {
  await useControl(page, 'start-a');
  const started = await readEvents(page, 'start', 1);
  await useControl(page, 'filter-branches');
  await page.getByText('No matching branches', { exact: true }).waitFor();

  if (restoreBeforeCompletion) {
    const restored = await restoreTree(page);
    await useControl(page, 'finish-original-a');
    const finished = await readEvents(page, 'finish', 1);
    return [
      { step: 'first-pending', events: started },
      { step: 'restored-pending', events: restored },
      { step: 'first-finished', events: finished }
    ];
  }

  await useControl(page, 'finish-original-a');
  const finished = await readEvents(page, 'finish', 1);
  const restored = await restoreTree(page);
  return [
    { step: 'first-pending', events: started },
    { step: 'finished-while-empty', events: finished },
    { step: 'restored-after-finish', events: restored }
  ];
}

// Waits for the restored branch and allows a new Tree's load effect to run.
async function restoreTree(page: Page) {
  await useControl(page, 'restore-branches');
  await page.getByText('Branch 0/0', { exact: true }).waitFor();
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  return readEvents(page, 'start', 1);
}

// Invokes an owner action without shifting focus out of an open TreeSelect.
async function useControl(page: Page, id: string) {
  await page.locator('#' + id).evaluate((button: HTMLButtonElement) => button.click());
}

// Waits for a callback boundary and reads its complete trace in one browser evaluation.
async function readEvents(page: Page, kind: string, count: number) {
  const snapshot = await page.waitForFunction(({ kind, count }) => {
    const output = document.getElementById('tree-load-events');
    const events = JSON.parse(output?.textContent || '[]') as unknown[][];
    return events.filter(event => event[0] === kind).length >= count ? events : false;
  }, { kind, count }, { timeout: 8_000 });
  try {
    return await snapshot.jsonValue() as unknown[][];
  }
  finally {
    await snapshot.dispose();
  }
}
