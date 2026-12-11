import type { Page } from '@playwright/test';

export const paginationProducerViewport = { width: 1152, height: 800 };
export const paginationProducerRows = Array.from({ length: 200 }, (_, index) => ({
  key: index + 1,
  name: `Record ${index + 1}`
}));
export const paginationProducerModes = [
  'Full', 'Trim left', 'Trim right', 'Empty size', 'Simple'
] as const;

/** Reads the complete ordered list of public pager roles and their visible content. */
function readFrame(page: Page, step: string) {
  return page.locator('#pagination-producers').evaluate((root, step) => {
    const types = ['prev', 'jump-prev', 'jump-next', 'next', 'total-text', 'simple-pager', 'options'];

    /** Uses the pinned classes to identify slots even when their contents are empty. */
    function pager(name: string) {
      const list = root.querySelector(`#producer-${name} .ant-pagination`);
      if (!list) throw new Error(`Missing ${name} pagination`);

      return Array.from(list.children, item => {
        const page = [...item.classList].find(value => /^ant-pagination-item-\d+$/.test(value));
        const type = types.find(role => item.classList.contains(`ant-pagination-${role}`));
        const index = page ? Number(page.slice('ant-pagination-item-'.length)) : null;
        return {
          type: index === null ? type ?? null : 'page', page: index,
          active: item.classList.contains('ant-pagination-item-active'),
          afterJump: item.classList.contains('ant-pagination-item-after-jump-prev'),
          beforeJump: item.classList.contains('ant-pagination-item-before-jump-next'),
          text: item.textContent.trim(),
          draft: item.querySelector<HTMLInputElement>('input')?.value ?? null
        };
      });
    }

    return {
      step, primary: pager('primary'), table: pager('table'),
      firstRecord: root.querySelector('#producer-table tbody td')?.textContent ?? null,
      events: JSON.parse(root.querySelector('[data-pager-events]')?.textContent ?? '[]') as unknown[]
    };
  }, step);
}

/** Replays the same value changes and authored control actions on both libraries. */
export async function observePaginationProducers(page: Page) {
  const root = page.locator('#pagination-producers');
  const primary = root.locator('#producer-primary');
  const table = root.locator('#producer-table');
  const frames = [await readFrame(page, 'full')];

  await root.getByRole('button', { name: 'Trim left', exact: true }).click();
  frames.push(await readFrame(page, 'trim left'));

  await primary.locator('[data-produced-next]').click();
  frames.push(await readFrame(page, 'authored next'));

  await table.locator('[data-produced-next]').click();
  frames.push(await readFrame(page, 'table next'));

  // The original link in React and the native button have different hit areas with adjacent text.
  await primary.locator('.ant-pagination-jump-next .ant-pagination-item-container')
    .dispatchEvent('click');
  frames.push(await readFrame(page, 'original jump'));

  await root.getByRole('button', { name: 'Trim right', exact: true }).click();
  frames.push(await readFrame(page, 'trim right'));

  await primary.locator('[data-produced-size]').click();
  frames.push(await readFrame(page, 'change size'));

  await root.getByRole('button', { name: 'Empty size', exact: true }).click();
  frames.push(await readFrame(page, 'empty size'));

  await root.getByRole('button', { name: 'Simple', exact: true }).click();
  frames.push(await readFrame(page, 'simple'));

  return frames;
}
