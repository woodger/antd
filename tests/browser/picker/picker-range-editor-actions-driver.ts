// Replays native range entry and confirmation against the source and the compiled package.
import type { Page } from '@playwright/test';

export const rangeEditorNow = '2024-06-19T12:34:56Z';

type Endpoint = 'start' | 'end';
type Edit = 'valid' | 'unfinished' | 'erased' | 'restricted' | 'reversed';
type Key = 'Enter' | 'Tab' | 'Shift+Tab' | 'Escape' | 'Backspace';
type Action = ['focus', Endpoint | 'panel'] | ['edit', Endpoint, Edit] | ['key', Key]
  | ['close'] | ['outside'];

export interface PickerRangeEditorProfile {
  id: string;
  mode?: 'datetime' | 'clock' | 'clock-alias' | 'generated';
  actions: readonly Action[];
  needConfirm?: boolean;
  visibility?: 'hold' | 'closed' | 'close-on-change' | 'close-on-request';
  owner?: 'reject' | 'replace' | 'remove';
  empty?: Endpoint;
  allowEmpty?: [boolean, boolean];
  disabled?: [boolean, boolean];
  restricted?: Endpoint;
  preserve?: boolean;
  order?: boolean;
  mask?: boolean;
  textarea?: boolean;
  panelFocus?: boolean;
  focusEvents?: boolean;
}

const enter: Action = ['key', 'Enter'];
const tab: Action = ['key', 'Tab'];
const start: Action = ['focus', 'start'];
const end: Action = ['focus', 'end'];
const startDate: Action = ['edit', 'start', 'valid'];
const endDate: Action = ['edit', 'end', 'valid'];
const confirmBoth: readonly Action[] = [start, startDate, enter, endDate, enter];

export const pickerRangeEditorProfiles: readonly PickerRangeEditorProfile[] = [
  { id: 'enter-both', needConfirm: true, actions: confirmBoth },
  {
    id: 'unfinished-start-tab', needConfirm: true,
    actions: [start, startDate, ['edit', 'start', 'unfinished'], tab, endDate, enter]
  },
  {
    id: 'unfinished-end-tab', needConfirm: true,
    actions: [start, startDate, enter, endDate, ['edit', 'end', 'unfinished'], tab]
  },
  {
    id: 'unfinished-end-tab-with-preservation', needConfirm: true, preserve: true,
    actions: [start, startDate, enter, endDate, ['edit', 'end', 'unfinished'], tab]
  },
  {
    id: 'erased-start-tab', needConfirm: true,
    actions: [start, startDate, ['edit', 'start', 'erased'], tab, endDate, enter]
  },
  {
    id: 'erased-end-enter', needConfirm: true,
    actions: [start, startDate, enter, endDate, ['edit', 'end', 'erased'], enter, tab]
  },
  {
    id: 'unfinished-end-enter', needConfirm: true,
    actions: [start, startDate, enter, endDate, ['edit', 'end', 'unfinished'], enter, tab]
  },
  {
    id: 'restricted-start-enter', needConfirm: true, restricted: 'start',
    actions: [start, ['edit', 'start', 'restricted'], enter, endDate, enter]
  },
  {
    id: 'restricted-end-enter', needConfirm: true, restricted: 'end',
    actions: [start, startDate, enter, ['edit', 'end', 'restricted'], enter]
  },
  {
    id: 'restricted-end-tab', needConfirm: true, restricted: 'end',
    actions: [start, startDate, enter, endDate, ['edit', 'end', 'restricted'], tab]
  },
  {
    id: 'optional-empty-start-tab', needConfirm: true, empty: 'start', allowEmpty: [true, false],
    actions: [start, ['edit', 'start', 'unfinished'], tab, endDate, enter]
  },
  {
    id: 'required-empty-start-tab', needConfirm: true, empty: 'start',
    actions: [start, ['edit', 'start', 'unfinished'], tab, ['outside']]
  },
  {
    id: 'optional-empty-end-tab', needConfirm: true, empty: 'end', allowEmpty: [false, true],
    actions: [start, startDate, enter, ['edit', 'end', 'unfinished'], tab]
  },
  {
    id: 'enabled-end-only', needConfirm: true, disabled: [true, false],
    actions: [end, endDate, ['edit', 'end', 'unfinished'], tab]
  },
  {
    id: 'enabled-start-only', needConfirm: true, disabled: [false, true],
    actions: [start, startDate, ['edit', 'start', 'erased'], enter, tab]
  },
  {
    id: 'unfinished-mask-tab', needConfirm: true, mask: true,
    actions: [start, startDate, ['key', 'Backspace'], tab, endDate, enter]
  },
  {
    id: 'unfinished-textarea-tab', needConfirm: true, textarea: true,
    actions: [start, startDate, ['edit', 'start', 'unfinished'], tab, endDate, enter]
  },
  {
    id: 'outside-after-unfinished-end',
    actions: [start, startDate, end, endDate, ['edit', 'end', 'unfinished'], ['outside']]
  },
  { id: 'reject-both', needConfirm: true, owner: 'reject', actions: confirmBoth },
  {
    id: 'held-rejection', needConfirm: true, visibility: 'hold', owner: 'reject',
    actions: [...confirmBoth, ['close']]
  },
  { id: 'replace-on-confirmation', needConfirm: true, owner: 'replace', actions: confirmBoth },
  { id: 'remove-on-confirmation', needConfirm: true, owner: 'remove', actions: confirmBoth },
  {
    id: 'close-during-submission', needConfirm: true, visibility: 'close-on-change',
    owner: 'reject', actions: confirmBoth
  },
  {
    id: 'close-during-request', needConfirm: true, visibility: 'close-on-request',
    owner: 'reject', actions: confirmBoth
  },
  { id: 'confirm-while-closed', needConfirm: true, visibility: 'closed', actions: confirmBoth },
  {
    id: 'reversed-range', needConfirm: true,
    actions: [start, ['edit', 'start', 'reversed'], enter, endDate, enter]
  },
  {
    id: 'reversed-unordered-range', needConfirm: true, order: false,
    actions: [start, ['edit', 'start', 'reversed'], enter, endDate, enter]
  },
  {
    id: 'datetime-unfinished-tab', mode: 'datetime', needConfirm: true,
    actions: [start, startDate, enter, endDate, ['edit', 'end', 'unfinished'], tab]
  },
  {
    id: 'generated-restricted-enter', mode: 'generated', needConfirm: true, restricted: 'end',
    actions: [start, startDate, enter, ['edit', 'end', 'restricted'], enter]
  },
  {
    id: 'clock-erased-enter', mode: 'clock', needConfirm: true,
    actions: [start, startDate, ['edit', 'start', 'erased'], enter, tab, endDate, enter]
  },
  {
    id: 'clock-unfinished-tab', mode: 'clock-alias', needConfirm: true,
    actions: [start, startDate, enter, endDate, ['edit', 'end', 'unfinished'], tab]
  },
  {
    id: 'clock-dependent-restriction', mode: 'clock', needConfirm: true, restricted: 'end',
    actions: [start, startDate, enter, ['edit', 'end', 'restricted'], enter]
  },
  {
    id: 'required-empty-start-focus', needConfirm: true, empty: 'start', focusEvents: true,
    actions: [start, ['edit', 'start', 'unfinished'], end, startDate, enter, endDate, enter]
  },
  {
    id: 'unconfirmed-start-focus', needConfirm: true, focusEvents: true,
    actions: [start, startDate, ['edit', 'start', 'unfinished'], end, tab, endDate, enter]
  },
  {
    id: 'required-empty-start-tab-without-confirmation', empty: 'start',
    actions: [start, ['edit', 'start', 'unfinished'], tab, ['outside']]
  },
  {
    id: 'required-empty-end-backward-tab', mode: 'datetime', needConfirm: true, empty: 'end',
    actions: [end, ['edit', 'end', 'unfinished'], ['key', 'Shift+Tab'], ['outside']]
  },
  {
    id: 'required-clock-end-backward-tab', mode: 'clock', needConfirm: true, empty: 'end',
    actions: [end, ['edit', 'end', 'unfinished'], ['key', 'Shift+Tab'], ['outside']]
  },
  {
    id: 'required-empty-start-panel-focus', needConfirm: true, empty: 'start', panelFocus: true,
    actions: [start, ['edit', 'start', 'unfinished'], ['focus', 'panel'], start,
      startDate, enter, endDate, enter]
  },
  {
    id: 'clock-confirm-while-closed', mode: 'clock', needConfirm: true, visibility: 'closed',
    actions: confirmBoth
  }
];

/** Keeps both clock endpoints on the reference day to isolate editor actions from adapter dates. */
export function rangeEditorDates(profile: PickerRangeEditorProfile): [string | null, string | null] {
  const clock = profile.mode === 'clock' || profile.mode === 'clock-alias';
  const includeTime = clock || profile.mode === 'datetime';
  return [
    profile.empty === 'start' ? null : includeTime ? '2024-06-19T12:30:00Z' : '2024-06-19T00:00:00Z',
    profile.empty === 'end' ? null : clock ? '2024-06-19T18:30:00Z' : '2024-06-28T00:00:00Z'
  ];
}

/** Uses a strict primary format, with a mask on the profiles that exercise mask input. */
export function rangeEditorFormat(profile: PickerRangeEditorProfile) {
  const clock = profile.mode === 'clock' || profile.mode === 'clock-alias';
  const format = clock ? 'HH:mm' : profile.mode === 'datetime' ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD';
  return profile.mask ? { format, type: 'mask' as const } : format;
}

/** Supplies the exact input for each kind of range, including a strictly incomplete value. */
function editText(profile: PickerRangeEditorProfile, field: Endpoint, action: Edit) {
  if (action === 'erased') return '';
  if (profile.mode === 'clock' || profile.mode === 'clock-alias') {
    if (action === 'unfinished') return '14:4';
    if (action === 'restricted') return '20:30';
    return field === 'start' ? '14:45' : '19:40';
  }
  if (action === 'unfinished') return '2024-06-2';

  const day = action === 'restricted' ? 24 : action === 'reversed' ? 27 : field === 'start' ? 21 : 25;
  const date = `2024-06-${day}`;
  return profile.mode === 'datetime' ? `${date} 13:37` : date;
}

/** Drives the real focus and input events before reading the edited range. */
async function act(page: Page, profile: PickerRangeEditorProfile, action: Action) {
  if (action[0] === 'key') {
    await page.keyboard.press(action[1]);
  }
  else if (action[0] === 'outside') {
    await page.locator('#range-edit-next').click();
  }
  else if (action[0] === 'close') {
    await page.locator('#range-edit-close').dispatchEvent('click');
  }
  else {
    const editor = page.locator('#range-edit-' + action[1]);
    if (action[0] === 'focus') {
      await editor.focus();
    }
    else {
      const text = editText(profile, action[1], action[2]);
      if (profile.mask) {
        await editor.evaluate((element, next) => {
          const data = new DataTransfer();
          data.setData('text/plain', next);
          element.dispatchEvent(new ClipboardEvent('paste', {
            clipboardData: data, bubbles: true, cancelable: true
          }));
        }, text);
      }
      else {
        await editor.fill(text);
      }
    }
  }
}

/** Reads the accepted model independently from both editors and the callback ledger. */
function frame(page: Page) {
  return page.evaluate(async () => {
    for (let index = 0; index < 5; index++) await new Promise(requestAnimationFrame);

    const root = document.getElementById('range-edit-host');
    const editors = [...root?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input, textarea'
    ) ?? []];
    const popup = document.querySelector(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden]):not([inert])'
    );
    const active = document.activeElement;
    const model = document.getElementById('range-edit-model');
    const events = document.getElementById('range-edit-events');
    return {
      fields: editors.map(editor => editor.value),
      invalid: editors.map(editor => editor.getAttribute('aria-invalid') === 'true'),
      focused: active?.id || (popup?.contains(active) ? 'panel' : ''),
      open: Boolean(popup?.getClientRects().length),
      model: JSON.parse(model?.textContent ?? 'null') as (string | null)[] | null,
      events: JSON.parse(events?.textContent ?? '[]') as unknown[][]
    };
  });
}

/** Collects every frame and proves that surviving endpoints keep their DOM identity. */
export async function observePickerRangeEditor(page: Page, profile: PickerRangeEditorProfile) {
  const editors = page.locator('#range-edit-start, #range-edit-end');
  const original = await editors.elementHandles();
  const frames = [await frame(page)];
  try {
    for (const action of profile.actions) {
      await act(page, profile, action);
      frames.push(await frame(page));
    }
    const connected = await page.evaluate(nodes => nodes.map(node =>
      node instanceof Element && node.isConnected && document.getElementById(node.id) === node
    ), original);
    return { frames, connected };
  }
  finally {
    for (const node of original) await node.dispose();
  }
}
