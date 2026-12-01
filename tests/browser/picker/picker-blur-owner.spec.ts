import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-picker-blur-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

type Capture = typeof observation.react[number];
type Profile = Capture['profile'];
type EventEntry = Capture['before']['events'][number];
const fixedTime = new Date(observation.reference.time);
test.use({ viewport: observation.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

/** Applies the input text recorded for the selected endpoint. */
function editText(profile: Profile, endpoint: string) {
  if (profile.edit === 'erase') return '';
  if (profile.edit === 'invalid') return '1';

  const clock = endpoint === 'end' ? '20:34:45' : '15:34:45';
  const date = endpoint === 'end' ? '2024-06-24' : '2024-06-16';
  if (profile.kind.startsWith('datetime')) return date + ' ' + clock;
  return /^(clock|time)/.test(profile.kind) ? clock : date;
}

/** Waits for DOM, focus and panel state to settle on the browser's normal frames. */
function settle(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Edits the focused endpoint through the editor's plain input or mask paste path. */
async function edit(page: Page, profile: Profile, endpoint: string) {
  const editor = page.locator('#blur-' + endpoint);
  await editor.focus();
  await settle(page);

  const text = editText(profile, endpoint);
  if (profile.edit === 'mask') {
    await editor.evaluate((node, text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      node.dispatchEvent(new ClipboardEvent('paste', {
        clipboardData: data, bubbles: true, cancelable: true
      }));
    }, text);
  }
  else if (profile.edit !== 'none') {
    await editor.fill(text);
    if (profile.edit.endsWith('-after-valid')) {
      await settle(page);
      await editor.fill(profile.edit.startsWith('erase') ? '' : '1');
    }
  }
  await settle(page);
}

/** Replays leaving the picker or moving focus away and back within a single frame. */
async function leave(page: Page, gesture: Profile['gesture']) {
  const outside = page.locator('#blur-outside');
  if (gesture === 'pointer') {
    await outside.click();
  }
  else if (gesture === 'body-pointer') {
    await page.locator('#blur-surface').click();
  }
  else if (gesture === 'return') {
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => {
      const editor = document.activeElement;
      const outside = document.getElementById('blur-outside');
      if (!(editor instanceof HTMLElement) || !outside) {
        throw new Error('The focus gesture requires both the active editor and a target');
      }

      outside.focus();
      queueMicrotask(() => {
        if (editor.isConnected) editor.focus();
        resolve();
      });
    })));
  }
  else {
    await outside.focus();
  }
  await settle(page);
}

/** Reads the callback ledger and independent DOM state at the same test boundary. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('.blur-picker');
    const editors = root?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    const popup = document.querySelector('[data-picker-popup]:not([hidden]):not([inert])');
    const events = document.getElementById('blur-events')?.textContent;
    const model = document.getElementById('blur-model')?.textContent;
    const revision = document.getElementById('blur-revision')?.textContent;
    if (!events || !model || revision == null) throw new Error('Missing blur fixture output');

    return {
      events: JSON.parse(events) as unknown[][],
      model: JSON.parse(model) as string | (string | null)[] | null,
      revision: Number(revision),
      mounted: Boolean(root),
      visible: Boolean(popup?.getClientRects().length),
      focus: document.activeElement?.id || document.activeElement?.localName || '',
      values: Array.from(editors ?? [], editor => editor.value)
    };
  });
}

/** The time editor merges the entered time with the endpoint's saved date. */
function expectedValue(value: EventEntry[number], profile: Profile) {
  const { clockEnd } = observation.svelteContracts;
  if ((profile.kind === 'time-range' || profile.kind === 'clock-range')
    && Array.isArray(value) && value[1] === clockEnd.react) {
    return [value[0], clockEnd.svelte];
  }
  return value;
}

/** The scalar DatePicker API carries a source in addition to the React callback fields. */
function expectedEvents(events: EventEntry[], profile: Profile) {
  const { calendarSource } = observation.svelteContracts;
  return events.map(event => {
    const [callback, , value] = event;
    if (callback !== 'calendar' && callback !== 'change') {
      return event;
    }

    const expected = [...event];
    expected[2] = expectedValue(value, profile);
    if (callback === 'calendar') {
      if (profile.kind === 'date' || profile.kind === 'datetime' || profile.kind === 'clock') {
        expected[5] = calendarSource[profile.kind];
      }
    }
    return expected;
  });
}

for (const { profile, before, after } of observation.react) {
  const name = [
    profile.kind, profile.edit, profile.gesture, profile.control, profile.reaction, profile.endpoint,
    profile.both && 'both endpoints', profile.confirm && 'with confirmation',
    profile.preserve && 'preserve invalid text', profile.textarea && 'textarea',
    profile.empty && 'empty value'
  ].filter(Boolean).join(' / ');

  test('Picker completes outside blur for ' + name, async ({ page }) => {
    await page.clock.setFixedTime(fixedTime);
    const query = new URLSearchParams({ scenario: 'blur-owner', profile: JSON.stringify(profile) });
    await page.goto('/picker-selector.html?' + query);
    await expect(page.locator('#blur-start')).toBeVisible();
    if (profile.textarea) {
      await expect(page.locator('#blur-start')).toHaveJSProperty('localName', 'textarea');
    }
    const original = await page.locator('.blur-picker input, .blur-picker textarea').elementHandles();

    await edit(page, profile, profile.endpoint ?? 'start');
    if (profile.both) await edit(page, profile, 'end');

    expect(await snapshot(page)).toEqual({
      ...before, events: expectedEvents(before.events, profile),
      model: expectedValue(before.model, profile)
    });

    await leave(page, profile.gesture);

    const { newEvents, ...closed } = after;
    expect(await snapshot(page)).toEqual({
      ...closed, events: expectedEvents([...before.events, ...newEvents], profile),
      model: expectedValue(closed.model, profile)
    });
    if (closed.mounted) {
      const sameEditors = await page.locator('.blur-picker').evaluate((root, original) => {
        const editors = Array.from(root.querySelectorAll('input, textarea'));
        return editors.length === original.length
          && editors.every((editor, index) => editor === original[index]);
      }, original);
      expect(sameEditors).toBe(true);
    }
    else {
      await expect(page.locator('[data-picker-popup]')).toHaveCount(0);
    }
  });
}
