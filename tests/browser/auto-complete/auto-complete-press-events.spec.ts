import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-auto-complete-press-events-observation.json'
  with { type: 'json' };
import ownerObservation from '../../reference/ant-design-auto-complete-selection-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

/** Resolve the live editor and option in the published component. */
async function mount(page: Page, profile: string) {
  await page.goto('/auto-complete-press-events.html?' + new URLSearchParams({ profile }));
  const editor = page.locator(profile === 'raw' ? '#replacement' : '#source-search');
  const popup = page.locator('.ant-select-dropdown:popover-open');
  const option = popup.locator('[data-ant-auto-complete-item-option] > span').first();
  await editor.waitFor();
  return { editor, popup, option };
}

/** Compare event receivers and cancellation, with each implementation's option markup. */
function project(events: unknown[][]) {
  return events.map(entry => entry.slice(0, 3));
}

/** Replay the independently recorded sequence against the built Svelte package. */
async function replay(page: Page, profile: string, steps: (typeof observation.react)[number]['steps']) {
  const { editor, option } = await mount(page, profile);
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

    const expected = project(events);
    // Native handlers on the authored root hear the events from its nested popup.
    if (profile === 'raw' && action === 'option press') {
      expected.push(['own-down', 'replacement', true]);
    }
    if (profile === 'raw' && action === 'option release') {
      const close = expected.findIndex(([name, state]) => name === 'open' && state === false);
      if (close < 0) throw new Error('Missing the authored root close in the React capture');
      expected.splice(close, 0, ['own-click', 'replacement', false]);
    }
    log.push(...expected);

    await expect.poll(async () => {
      const frame = await editor.evaluate(node => {
        const active = node.ownerDocument.activeElement;
        const text = node.ownerDocument.querySelector('#press-events')?.textContent ?? '[]';
        return {
          focused: node === active ? 'editor' : active?.id || active?.localName,
          expanded: Boolean(node.ownerDocument.querySelector('.ant-select-dropdown:popover-open')),
          events: JSON.parse(text) as unknown[][]
        };
      });
      return { ...frame, events: project(frame.events) };
    }, { message: action }).toEqual({ focused, expanded, events: log });
  }
}

for (const { profile, steps } of observation.react.filter(item => item.profile !== 'touch')) {
  test(`matches AutoComplete press events for ${profile}`, async ({ page }) => {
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

test('a nested option can unmount the field inside onChange', async ({ page }) => {
  const { editor, option } = await mount(page, 'unmount');
  await editor.click();

  await option.click();

  const expected = observation.unmountReact.steps.flatMap(({ events }) => project(events));
  const selection = expected.findIndex(([name]) => name === 'select');
  if (selection < 0) throw new Error('Missing the selection after removal in the React capture');
  // The connected native editor emits blur during removal, before onSelect resumes.
  const selected = expected.splice(selection, 1);
  expected.push(...selected);

  await expect(editor).toHaveCount(0);
  await expect(page.locator('.ant-select-dropdown')).toHaveCount(0);
  await expect.poll(async () => {
    const text = await page.locator('#press-events').textContent() ?? '[]';
    return project(JSON.parse(text) as unknown[][]);
  }).toEqual(expected);
});

for (const { profile, events } of ownerObservation.react) {
  const action = profile === 'remove' ? 'removes' : 'replaces';
  test(`uses the committed selection when onChange ${action} its option`, async ({ page }) => {
    const { editor, popup, option } = await mount(page, profile);
    await editor.click();

    await option.click();

    await expect(popup).toHaveCount(0);
    await expect(editor).toBeFocused();
    await expect.poll(async () => {
      const text = await page.locator('#press-events').textContent() ?? '[]';
      const ledger = JSON.parse(text) as unknown[][];
      return ledger.filter(([name]) => name === 'change' || name === 'select');
    }).toEqual(events);
  });
}
