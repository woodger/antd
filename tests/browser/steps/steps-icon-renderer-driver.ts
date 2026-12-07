import type { Page } from '@playwright/test';

export const stepsIconViewport = { width: 1200, height: 740 };
export const stepsIconModes = ['Original', 'Build icon', 'Zero', 'Empty'] as const;
export const stepsIconItems = [
  { key: 0, title: 'Stage 0' },
  { title: 'Stage 1', status: 'error' },
  { title: 'Stage 2', icon: 'Mark' },
  { key: 42, title: 'Stage 3', classNames: { icon: 'row-icon' },
    styles: { icon: { outlineOffset: 4 } } },
  { title: 'Stage 4', disabled: true },
  { key: 'five', title: 'Stage 5' },
  { title: 'Stage 6' },
  { key: 'tail', title: 'Stage 7' }
] as const;

/** Records the callback data and the icon elements in the displayed step order. */
function readFrame(page: Page, step: string) {
  return page.locator('#steps-icon-renderer').evaluate((owner, step) => {
    const prefix = owner.getAttribute('data-icon-prefix');
    const list = owner.querySelector('.comparison-steps');
    if (!prefix || !list) throw new Error('Missing the Steps icon renderer fixture');

    const items = Array.from(list.children, item => {
      const wrapper = item.querySelector(`.${prefix}-item-wrapper`);
      if (!wrapper) throw new Error('Missing a displayed step wrapper');

      const directText = Array.from(wrapper.childNodes)
        .filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('').trim();
      const meta = wrapper.querySelector('[data-icon-meta]')?.getAttribute('data-icon-meta');
      const icons = Array.from(wrapper.querySelectorAll(`.${prefix}-item-icon`), node => {
        const styles = getComputedStyle(node);
        return {
          classes: Array.from(node.classList), text: node.textContent?.trim() ?? '',
          outlineOffset: styles.outlineOffset, marginStart: styles.marginInlineStart,
          authored: node.hasAttribute('data-built-icon'), nested: node.hasAttribute('data-nested-icon'),
          glyphs: Array.from(node.querySelectorAll('svg[data-icon]'), svg => svg.getAttribute('data-icon'))
        };
      });
      return {
        title: item.querySelector(`.${prefix}-item-title`)?.textContent?.trim() ?? '',
        active: item.classList.contains(`${prefix}-item-active`),
        ellipsis: item.classList.contains(`${prefix}-item-ellipsis`),
        directText, icons, metadata: meta ? JSON.parse(meta) as unknown[] : null,
        progress: Boolean(wrapper.querySelector(`.${prefix}-item-progress-icon-svg`))
      };
    });
    return {
      step, items, prefix, dir: getComputedStyle(list).direction,
      events: JSON.parse(owner.querySelector('[data-icon-events]')?.textContent ?? '[]') as unknown[],
      refs: JSON.parse(owner.querySelector('[data-icon-refs]')?.textContent ?? '[]') as unknown[]
    };
  }, step);
}

/** Exercises composed output, both collapse windows, clicks, and native element attachments. */
export async function observeStepsIconRenderer(page: Page) {
  const owner = page.locator('#steps-icon-renderer');
  const list = owner.locator('.comparison-steps');
  await list.waitFor();
  const frames = [await readFrame(page, 'collapsed original')];

  /** Updates the owner without focusing the controls outside the step list. */
  function control(label: string) {
    return owner.getByRole('button', { name: label, exact: true }).dispatchEvent('click');
  }

  await control('Build icon');
  await list.locator('[data-built-icon]').first().waitFor();
  await control('Read icon ref');
  frames.push(await readFrame(page, 'rebuilt icons'));

  await control('Change icon prefix');
  await owner.locator('.review-steps').waitFor();
  await control('Read icon ref');
  frames.push(await readFrame(page, 'updated icon context'));

  await control('Empty');
  await list.locator('[data-built-icon]').first().waitFor({ state: 'detached' });
  await control('Read icon ref');
  frames.push(await readFrame(page, 'empty slots'));

  await control('Zero');
  frames.push(await readFrame(page, 'zero slots'));

  await control('Original');
  await control('Toggle collapsed steps');
  await list.getByText('Stage 2', { exact: true }).waitFor();
  frames.push(await readFrame(page, 'expanded original'));

  await list.getByText('Stage 7', { exact: true }).click();
  frames.push(await readFrame(page, 'choose last step'));

  await control('Toggle collapsed steps');
  await list.getByText('Stage 2', { exact: true }).waitFor({ state: 'detached' });
  frames.push(await readFrame(page, 'collapsed at end'));

  await control('Use inline steps');
  frames.push(await readFrame(page, 'inline original'));

  return frames;
}
