import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-tree-select-press-events-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

/** Read the popup and editor state through the built package and the real DOM. */
async function mount(page: Page, profile: string) {
  await page.goto('/tree-select-press-events.html?' + new URLSearchParams({ profile }));
  const editor = page.locator(['raw', 'controlled'].includes(profile) ? '#replacement' : '#source-search');
  const popup = page.locator('.ant-select-dropdown:popover-open');
  const option = popup.getByText('Alpha', { exact: true });
  await editor.waitFor();
  const read = () => editor.evaluate(node => {
    const doc = node.ownerDocument;
    const active = doc.activeElement;
    const text = doc.querySelector('#press-events')?.textContent ?? '[]';
    return {
      focused: node === active ? 'editor' : active?.id || active?.localName,
      expanded: Boolean(doc.querySelector('.ant-select-dropdown:popover-open')),
      events: JSON.parse(text) as unknown[][]
    };
  });
  return { editor, option, read };
}

/** Replay mouse and touch actions from the pinned React capture in order. */
async function replay(page: Page, profile: string, steps: (typeof observation.react)[number]['steps']) {
  const { editor, option, read } = await mount(page, profile);
  const log: unknown[][] = [];

  for (const { action, events, expanded, focused } of steps) {
    const target = action.startsWith('option') ? option : editor;
    if (action.endsWith('press')) {
      await target.hover();
      await page.mouse.down();
    }
    else if (action.endsWith('tap')) {
      await target.tap();
    }
    else {
      await page.mouse.up();
    }

    log.push(...events);
    // The Svelte root's authored handlers also see events along its physical DOM path.
    if (profile === 'raw' && action === 'option press') {
      log.push(['own-down', 'replacement', true, 'span']);
    }
    if (profile === 'raw' && action === 'option release') {
      log.push(['own-click', 'replacement', false, 'span']);
    }
    await expect.poll(read, { message: action }).toEqual({ focused, expanded, events: log });
  }
}

for (const { profile, steps } of observation.react.filter(item => item.profile !== 'touch')) {
  test(`matches TreeSelect press events for ${profile}`, async ({ page }) => {
    await replay(page, profile, steps);
  });
}

test.describe('touch press', () => {
  test.use({ hasTouch: true });

  test('reports the popup press before selection when tapped', async ({ page }) => {
    const sample = observation.react.find(item => item.profile === 'touch');
    if (!sample) throw new Error('Missing the pinned touch capture');

    await replay(page, sample.profile, sample.steps);
  });
});

test('keeps the replacement popup open when the owner rejects the close request', async ({ page }) => {
  const { editor, option, read } = await mount(page, 'controlled');
  await editor.click();

  await option.click();

  await expect.poll(read).toEqual({ focused: 'editor', expanded: true, events: [
    ['own-down', 'replacement', false, 'replacement'],
    ['open', true],
    ['click', 'replacement', false, 'replacement'],
    ['own-click', 'replacement', false, 'replacement'],
    ['down', 'popup', true, 'span'],
    ['own-down', 'replacement', true, 'span'],
    ['change', 'a'],
    ['open', false],
    ['own-click', 'replacement', false, 'span']
  ] });
});
