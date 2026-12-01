import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-picker-confirmation-owner-observation.json'
  with { type: 'json' };
import clearReference from '../../reference/ant-design-picker-clear-owner-observation.json'
  with { type: 'json' };
import choice from '../../reference/ant-design-picker-panel-selection-owner-observation.json'
  with { type: 'json' };
import range from '../../reference/ant-design-picker-range-owner-observation.json'
  with { type: 'json' };
import rangeChoice from '../../reference/ant-design-picker-range-panel-owner-observation.json'
  with { type: 'json' };
import rangeMode from '../../reference/ant-design-picker-range-mode-owner-observation.json'
  with { type: 'json' };
import replacement from '../../reference/ant-design-picker-replacement-owner-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

const popup = '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):visible';
const now = new Date(reference.reference.now);
test.use({
  viewport: { width: 1000, height: 720 }, timezoneId: 'UTC', locale: 'en-US', reducedMotion: 'reduce'
});

/** Runs the recorded physical mouse sequence against the compiled picker. */
async function act(page: Page, action: string) {
  const panel = page.locator(popup).first();
  if (action === 'open') {
    await page.locator('#start').click();
  }
  else if (action === 'open-end') {
    await page.locator('#end').click();
  }
  else if (action === 'ok') {
    await panel.locator('.ant-picker-ok button').click();
  }
  else if (action === 'clear') {
    await page.locator('.ant-picker-clear').click();
  }
  else if (action === 'month-header') {
    await panel.locator('.ant-picker-month-btn').first().click();
  }
  else if (action === 'choose-start' || action === 'choose-end') {
    await panel.locator('[data-owner-selection]').first().click();
  }
  else if (action === 'navigate' || action === 'navigate-second') {
    await panel.locator('[data-owner-navigation]').nth(action === 'navigate-second' ? 1 : 0).click();
  }
  else if (action.startsWith('date ')) {
    const day = action.slice('date '.length);
    await panel.locator(`td[title="${day}"] .ant-picker-cell-inner`).first().click();
  }
  else if (action.startsWith('month ')) {
    const month = action.slice('month '.length);
    await panel.locator(`td[title="${month}"] .ant-picker-cell-inner`).first().click();
  }
  else if (action.startsWith('hour ')) {
    const hour = action.slice('hour '.length);
    await panel.locator('ul[aria-label="hour"]').getByText(hour, { exact: true }).click();
  }
  else {
    throw new Error('Unknown confirmation action ' + action);
  }
}

/** Preserves the existing empty text and the Svelte completion of the clear action. */
function expectedEvents(profile: string, events: readonly unknown[][]) {
  if (!profile.includes(':clear:') || profile.includes('range:')) {
    return events;
  }

  const expected = events.map(event => {
    const kind = event[0];
    if (kind === 'calendar' || kind === 'change' && profile.startsWith('date:')) {
      const copy = [...event];
      copy[3] = '';
      return copy;
    }
    return event;
  });
  if (profile.endsWith(':unmount')) {
    // React attempts to focus the removed editor before reaching onClear.
    expected.push(['clear', 0]);
  }
  return expected;
}

interface OwnerUpdateCase {
  profile: string;
  actions: string[];
  events: unknown[][];
  fields: string[][];
  open: boolean;
  panels?: number;
}

const cases: OwnerUpdateCase[] = [
  ...reference.react, ...clearReference.react, ...choice.react, ...range.react,
  ...rangeChoice.react, ...rangeMode.react, ...replacement.range, ...replacement.scalar,
  ...replacement.navigation
];
for (const { profile, actions, events, fields, open, panels } of cases) {
  const fieldCount = profile.includes('range:') ? 'range' : 'scalar';
  test(`${fieldCount} picker completes its action during an owner update for ${profile}`, async ({
    page
  }) => {
    await page.clock.setFixedTime(now);
    const query = new URLSearchParams({ 'picker-confirmation-owner': profile });
    await page.goto('/select-components-hydration.html?' + query);
    await page.addScriptTag({ type: 'module', url: '/picker-confirmation-owner.client.ts' });

    for (const action of actions) await act(page, action);

    await expect(page.locator(popup)).toHaveCount(Number(open));
    const inputs = page.locator('#start, #end');
    await expect(inputs).toHaveCount(fields.length);
    for (const [id, text] of fields) await expect(page.locator('#' + id)).toHaveValue(text);
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const expected = expectedEvents(profile, events);
    await expect(page.locator('#owner-events')).toHaveText(JSON.stringify(expected));
    const eventsWithReceiver = expected.filter(([kind, , detail]) =>
      kind === 'change' || kind === 'clear' || kind === 'panel'
      || kind === 'mode' && (panels !== undefined || !profile.includes('range:'))
      || (kind === 'open' && detail === false)
    );
    const receiverChecks = eventsWithReceiver.map(() => true);
    await expect(page.locator('#owner-receivers')).toHaveText(JSON.stringify(receiverChecks));
    if (panels !== undefined) {
      const controls = page.locator(popup).locator('[data-owner-navigation]');
      await expect(controls).toHaveCount(panels);
      if (!open) {
        await expect(page.locator('body')).toBeFocused();
      }
      else if (profile.includes(':panel-custom-navigation:')) {
        await expect(controls.nth(actions.includes('navigate-second') ? 1 : 0)).toBeFocused();
      }
    }
    else if (profile.includes(':calendar-custom')) {
      // An authored control receives pointer focus. Removing it returns focus to the document.
      if (open) {
        await expect(page.locator(popup).locator('[data-owner-selection]').first()).toBeFocused();
      }
      else {
        await expect(page.locator('body')).toBeFocused();
        if (profile.startsWith('range:')) {
          const endpoint = actions.includes('choose-end') ? 'end' : 'start';
          const blurs = await page.locator('#owner-panel-blurs').textContent();
          expect(JSON.parse(blurs ?? '[]').at(-1)).toBe(endpoint);
        }
        else if (profile.startsWith('date:') && !fields.length) {
          await expect(page.locator('#owner-blurs')).toHaveText('["start","selection"]');
        }
      }
    }
    else if (!fields.length) {
      // Chromium delivers native blur while removing the focused Svelte editor.
      const blurs = [];
      if (actions.includes('open')) blurs.push('start');
      if (actions.includes('open-end')) blurs.push('end');
      await expect(page.locator('#owner-blurs')).toHaveText(JSON.stringify(blurs));
    }
  });
}
