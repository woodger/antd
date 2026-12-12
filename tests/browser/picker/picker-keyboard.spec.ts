import type { Page } from '@playwright/test';
import calendarRangeReference from '../../reference/ant-design-calendar-range-keyboard-reference.json'
  with { type: 'json' };
import reference from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import rangeEscapeReference from '../../reference/ant-design-range-escape-validation-reference.json'
  with { type: 'json' };
import scalarReference from '../../reference/ant-design-scalar-picker-escape-reference.json'
  with { type: 'json' };
import clockReference from '../../reference/ant-design-time-picker-keyboard-reference.json'
  with { type: 'json' };
import timeRangeReference from '../../reference/ant-design-time-range-keyboard-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone
});

const samples = [
  ...reference.samples, ...calendarRangeReference.samples, ...timeRangeReference.samples,
  ...scalarReference.samples, ...rangeEscapeReference.samples,
  ...clockReference.samples.filter(
    ({ profile }) => !profile.multiple
  )
];
type Capture = typeof samples[number];
type Frame = Capture['frames'][number];
const today = new Date('2024-06-19T16:00:00Z');

/** Opens an actual package fixture with the fixed calendar date used in the capture. */
async function open(page: Page, profile: string, native = false) {
  await page.clock.setFixedTime(today);
  const query = new URLSearchParams({ profile });
  if (native) {
    query.set('native', '1');
  }
  await page.goto('/picker-keyboard.html?' + query);
  await expect(page.locator('#probe-start')).toBeAttached();
}

/** Runs the recorded actions with real editor focus and keyboard propagation. */
async function act(page: Page, [kind, field, value]: string[]) {
  const editor = page.locator('#probe-' + field);
  switch (kind) {
    case 'click':
      await editor.click();
      break;
    case 'focus':
      await editor.focus();
      break;
    case 'fill':
      await editor.fill(value);
      break;
    case 'key':
      await page.keyboard.press(value);
      break;
    case 'outside':
      await page.locator('#probe-outside').click();
      break;
    case 'handler':
      await page.locator('#probe-replace').dispatchEvent('click');
      break;
    case 'mousedown':
    case 'mouseup':
      await editor.dispatchEvent(kind, { bubbles: true });
      break;
    case 'initial': break;
    default: throw new Error('Unexpected picker keyboard action: ' + kind);
  }
}

/** Observes the focused element, public callbacks, and actual panel and editor state. */
function readFrame(page: Page, validation = false) {
  return page.evaluate(validation => {
    const active = document.activeElement;
    const panel = document.getElementById('probe-panel');
    const focused = panel?.contains(active) ? 'panel' : active?.id || active?.localName;
    const editors = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      '#probe-start, #probe-end'
    );
    const output = document.getElementById('probe-events')?.textContent;

    const state = {
      focused,
      open: Boolean(panel?.getClientRects().length),
      values: Array.from(editors, editor => editor.value),
      events: JSON.parse(output ?? '[]')
    };
    if (!validation) return state;

    const invalid = Array.from(editors, editor => editor.getAttribute('aria-invalid') === 'true');
    return { ...state, invalid };
  }, validation);
}

const formattedAfterError: Partial<Record<string, string[]>> = {
  'single-date-invalid-escape': ['outside'],
  'single-date-textarea-invalid-rollback': ['Escape', 'F2', 'outside'],
  'single-time-mode-invalid-rollback': ['Escape', 'F2'],
  'single-time-invalid-escape': ['outside'],
  'range-escape-date-untouched-error': ['outside'],
  'range-escape-date-after-confirm': ['outside']
};
const restoredEndpoints: Partial<Record<string, number[]>> = {
  'range-escape-date-start': [0],
  'range-escape-date-both': [0, 1],
  'range-escape-date-peer-invalid': [1],
  'range-escape-date-revalue': [0],
  'range-escape-time-start': [0],
  'range-escape-time-both': [0, 1],
  'range-escape-time-peer-invalid': [1]
};

/** Checks the recorded sticky error at the field whose text was replaced. */
function expectedEditorError<Flag>(invalid: Flag, textReplaced: boolean): Flag | false {
  if (!textReplaced) return invalid;

  expect(invalid).toBe(true);
  return false;
}

/** Replays the source with the native event API and the editor's validation contract. */
function expectedFrame(id: string, frame: Frame) {
  const { step, events, ...state } = frame;
  const action = step[0] === 'key' ? step[2] : step[0];
  // React can leave aria-invalid after replacing the raw text with the accepted value.
  const rangeRestored = action === 'Escape' || action === 'F2' ? restoredEndpoints[id] : undefined;
  const restored = formattedAfterError[id]?.includes(action) ? [0] : rangeRestored;
  const callbacks: unknown[][] = events.filter(event => event[0] !== 'submit').map(event => {
    if (event[0] !== 'key') {
      return event;
    }
    const [name, key, field, nodeName, prevented, text, version, _args, composing, ...error] = event;
    if (restored && key !== 'Escape') {
      const index = field === 'probe-end' ? 1 : 0;
      error[0] = expectedEditorError(error[0], restored.includes(index));
      if (Array.isArray(error[1])) {
        error[1] = error[1].map(([value, invalid], index) => [
          value, expectedEditorError(invalid, restored.includes(index))
        ]);
      }
    }
    return [name, key, field, nodeName, prevented, text, version, 1, composing, ...error];
  });
  if (restored && 'invalid' in state) {
    const invalid = state.invalid.map((value, index) =>
      expectedEditorError(value, restored.includes(index)));
    return { ...state, invalid, callbacks };
  }
  if (id === 'date-textarea-enter' && step[0] === 'key') {
    // Native Enter confirms the value without a newline or reopening the popup.
    expect(callbacks.pop()).toEqual(['open', true]);
    return { ...state, open: false, values: state.values.map(x => x.replace(/\n$/, '')), callbacks };
  }
  if (id === 'date-tab-unchanged' && step[0] === 'key') {
    // Native keeps the panel available while focus moves within a pristine picker.
    expect(callbacks.shift()).toEqual(['open', false]);
    return { ...state, open: true, callbacks };
  }
  return { ...state, callbacks };
}

for (const { profile, frames } of samples) {
  test(`Picker keyboard callbacks follow React for ${profile.id}`, async ({ page }) => {
    const textarea = 'textarea' in profile && profile.textarea;
    await open(page, profile.id, textarea);
    const editors = page.locator('#probe-start, #probe-end');
    const original = await editors.elementHandles();
    const events: unknown[][] = [];
    const clockRange = 'time' in profile && profile.time && 'range' in profile && profile.range;
    const clockEditor = 'clock' in profile && profile.clock;
    const changesOwner = 'reaction' in profile;
    const validation = 'validation' in profile && profile.validation;

    for (const frame of frames) {
      await test.step(frame.step.join(' '), async () => {
        await act(page, frame.step);
        if ((clockRange || clockEditor || changesOwner || validation) && frame.step[0] === 'key') {
          // Match the reference's sampling window for deferred focus and open requests.
          await page.evaluate(async () => {
            for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
          });
        }
        const { callbacks, ...state } = expectedFrame(profile.id, frame);
        events.push(...callbacks);

        await expect.poll(() => readFrame(page, validation)).toEqual({ ...state, events });
      });
    }

    if ('reaction' in profile && profile.reaction === 'remove') {
      await expect(editors).toHaveCount(0);
    }
    else {
      await expect(editors).toHaveCount(original.length);
      for (const [index, editor] of original.entries()) {
        expect(await editors.nth(index).evaluate((node, original) => node === original, editor))
          .toBe(true);
      }
    }
  });
}

test('The native onkeydown gate can cancel mask editing before the composite callback', async ({ page }) => {
  await open(page, 'date-mask-cancel', true);
  await page.locator('#probe-start').focus();
  await page.keyboard.press('ArrowUp');

  await expect.poll(() => readFrame(page)).toEqual({
    focused: 'probe-start', values: ['2024-06-19'], open: false,
    events: [
      ['native', 'ArrowUp', 'probe-start', 'input', false, '2024-06-19', 0, 1, false],
      ['key', 'ArrowUp', 'probe-start', 'input', true, '2024-06-19', 0, 1, false]
    ]
  });
});

test('The Native ArrowDown and multiple editor actions report before opening', async ({ page }) => {
  for (const [profile, key, value, focus] of [
    ['native-arrow', 'ArrowDown', '2024-06-19', 'panel'],
    ['multiple-editor', 'Enter', '2024-06-19,2024-06-22', 'probe-start']
  ]) {
    await open(page, profile);
    await page.locator('#probe-start').focus();
    await page.keyboard.press(key);

    await expect.poll(() => readFrame(page)).toEqual({
      focused: focus, values: [value], open: true,
      events: [
        ['key', key, 'probe-start', 'input', false, value, 0, 1, false],
        ['open', true]
      ]
    });
  }
});

test('The composite callback reports IME keys without opening or submitting', async ({ page }) => {
  await open(page, 'native-composing');
  const editor = page.locator('#probe-start');
  await editor.focus();
  await editor.dispatchEvent('keydown', {
    key: 'Enter', bubbles: true, cancelable: true, isComposing: true
  });

  await expect.poll(() => readFrame(page)).toEqual({
    focused: 'probe-start', values: ['2024-06-19'], open: false,
    events: [['key', 'Enter', 'probe-start', 'input', false, '2024-06-19', 0, 1, true]]
  });
});

test('Time range native key cancellation prevents confirmation and retains the edited field', async ({ page }) => {
  await open(page, 'time-range-enter-cancel', true);
  await act(page, ['click', 'start']);
  await act(page, ['fill', 'start', '11:15:00']);
  await act(page, ['key', 'start', 'Enter']);

  await expect.poll(() => readFrame(page)).toEqual({
    focused: 'probe-start', open: true, values: ['11:15:00', '18:00:00'],
    events: [
      ['open', true], ['calendar', ['11:15:00', '18:00:00'], 'start'],
      ['native', 'Enter', 'probe-start', 'input', false, '11:15:00', 0, 1, false]
    ]
  });
});

test('Calendar range reports native cancellation without confirming the edited endpoint', async ({ page }) => {
  await open(page, 'range-enter-cancel', true);
  await act(page, ['click', 'start']);
  await act(page, ['fill', 'start', '2024-06-20']);
  await act(page, ['key', 'start', 'Enter']);

  await expect.poll(() => readFrame(page)).toEqual({
    focused: 'probe-start', open: true, values: ['2024-06-20', '2024-06-22'],
    events: [
      ['open', true], ['calendar', ['2024-06-20', '2024-06-22'], 'start'],
      ['native', 'Enter', 'probe-start', 'input', false, '2024-06-20', 0, 1, false],
      ['key', 'Enter', 'probe-start', 'input', true, '2024-06-20', 0, 1, false]
    ]
  });
});

test('Time range Escape leaves an active composition and the clock draft alone', async ({ page }) => {
  await open(page, 'time-range-escape');
  await act(page, ['click', 'start']);
  await act(page, ['fill', 'start', '11:15:00']);
  await page.locator('#probe-start').dispatchEvent('keydown', {
    key: 'Escape', bubbles: true, cancelable: true, isComposing: true
  });

  await expect.poll(() => readFrame(page)).toEqual({
    focused: 'probe-start', open: true, values: ['11:15:00', '18:00:00'],
    events: [
      ['open', true], ['calendar', ['11:15:00', '18:00:00'], 'start'],
      ['key', 'Escape', 'probe-start', 'input', false, '11:15:00', 0, 1, true]
    ]
  });
});

test('The clock native key callback can prevent confirmation before any value is published', async ({ page }) => {
  await open(page, 'clock-enter-cancel', true);
  await act(page, ['click', 'start']);
  await act(page, ['fill', 'start', '11:15:00']);
  await act(page, ['key', 'start', 'Enter']);

  await expect.poll(() => readFrame(page)).toEqual({
    focused: 'probe-start', open: true, values: ['11:15:00'],
    events: [
      ['open', true], ['calendar', '11:15:00', null],
      ['native', 'Enter', 'probe-start', 'input', false, '11:15:00', 0, 1, false]
    ]
  });
});

test('The focusable multiple clock editor reports Enter before opening and confirming', async ({ page }) => {
  await open(page, 'clock-multiple-editor');
  const editor = page.locator('#probe-start');
  await editor.focus();
  await editor.press('Enter');
  await expect(page.locator('#probe-panel')).toBeVisible();

  await page.getByRole('button', { name: 'hour 16', exact: true }).click();
  await editor.press('Enter');

  await expect.poll(() => readFrame(page)).toEqual({
    focused: 'probe-start', open: false, values: ['10:00:00,16:00:00,18:00:00'],
    events: [
      ['key', 'Enter', 'probe-start', 'input', false, '10:00:00,18:00:00', 0, 1, false],
      ['open', true], ['calendar', ['10:00:00', '16:00:00', '18:00:00'], null],
      ['key', 'Enter', 'probe-start', 'input', false, '10:00:00,16:00:00,18:00:00', 0, 1, false],
      ['change', ['10:00:00', '16:00:00', '18:00:00']], ['open', false]
    ]
  });
});
