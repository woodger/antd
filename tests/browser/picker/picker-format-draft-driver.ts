import type { Page } from '@playwright/test';
import type { GenerateConfig } from '@woodger/antd';
import type { OpaquePickerDate } from '../fixtures/opaque-picker-date-adapter';

type Kind = 'date' | 'range' | 'datetime' | 'datetime-range' | 'time' | 'time-range'
  | 'date-time-mode' | 'generated' | 'generated-range';
type Reaction = 'format-on-open' | 'format-on-calendar' | 'value-on-calendar'
  | 'format-after-edit' | 'remove-on-calendar';

export interface PickerFormatDraftProfile {
  id: string;
  kind: Kind;
  formats: [string, string];
  text: string;
  endpoint?: 'end';
  week?: boolean;
  submit?: boolean;
  reaction?: Reaction;
}

const dateKinds = ['date', 'range'] as const;
const timeKinds = ['time', 'time-range'] as const;

export const pickerFormatDraftProfiles: readonly PickerFormatDraftProfile[] = [
  ...dateKinds.flatMap(kind => [
    { id: `${kind}-same`, kind, formats: ['YYYY-MM-DD', 'DD/MM/YYYY'], text: '19/06/2024' },
    { id: `${kind}-changed`, kind, formats: ['YYYY-MM-DD', 'DD/MM/YYYY'], text: '23/06/2024' },
    {
      id: `${kind}-hidden-time`, kind, formats: ['YYYY-MM-DD', 'DD/MM/YYYY HH:mm'],
      text: '19/06/2024 13:37'
    }
  ] satisfies PickerFormatDraftProfile[]),
  {
    id: 'date-changed-hidden-time', kind: 'date', formats: ['YYYY-MM-DD', 'DD/MM/YYYY HH:mm'],
    text: '23/06/2024 13:37', submit: true
  },
  ...timeKinds.flatMap(kind => [
    { id: `${kind}-same`, kind, formats: ['HH:mm', 'HH.mm.ss'], text: '12.30.00' },
    { id: `${kind}-changed`, kind, formats: ['HH:mm', 'HH.mm.ss'], text: '16.35.00' },
    { id: `${kind}-hidden-seconds`, kind, formats: ['HH:mm', 'HH.mm.ss'], text: '12.30.17' }
  ] satisfies PickerFormatDraftProfile[]),
  {
    id: 'datetime-changed', kind: 'datetime', formats: ['YYYY-MM-DD HH:mm', 'DD/MM/YYYY HH:mm'],
    text: '23/06/2024 16:35'
  },
  {
    id: 'datetime-range-hidden-seconds', kind: 'datetime-range',
    formats: ['YYYY-MM-DD HH:mm', 'DD/MM/YYYY HH:mm:ss'], text: '19/06/2024 12:30:17'
  },
  { id: 'date-time-mode-changed', kind: 'date-time-mode', formats: ['HH:mm', 'HH.mm'], text: '16.35' },
  {
    id: 'time-range-end', kind: 'time-range', endpoint: 'end',
    formats: ['HH:mm', 'HH.mm'], text: '17.45'
  },
  {
    id: 'time-range-week-fallback', kind: 'time-range',
    formats: ['YYYY-wo', 'HH.mm'], text: '16.35'
  },
  ...dateKinds.map(kind => ({
    id: `${kind}-week-fallback`, kind, week: true,
    formats: ['YYYY-wo', 'YYYY-MM-DD'], text: '2024-07-03'
  } satisfies PickerFormatDraftProfile)),
  { id: 'date-first-match', kind: 'date', formats: ['DD/MM/YYYY', 'MM/DD/YYYY'], text: '01/07/2024' },
  {
    id: 'generated-fallback', kind: 'generated', formats: ['YYYY-MM-DD', 'DD/MM/YYYY'],
    text: '23/06/2024'
  },
  {
    id: 'generated-range-fallback', kind: 'generated-range', formats: ['YYYY-MM-DD', 'DD/MM/YYYY'],
    text: '23/06/2024'
  },
  ...dateKinds.flatMap(kind => [
    {
      id: `${kind}-format-on-open`, kind, formats: ['YYYY-MM-DD', 'DD/MM/YYYY'],
      text: '23/06/2024', reaction: 'format-on-open'
    },
    {
      id: `${kind}-format-on-calendar`, kind, formats: ['YYYY-MM-DD', 'DD/MM/YYYY'],
      text: '23/06/2024', reaction: 'format-on-calendar'
    },
    {
      id: `${kind}-value-on-calendar`, kind, formats: ['YYYY-MM-DD', 'DD/MM/YYYY'],
      text: '23/06/2024', reaction: 'value-on-calendar'
    },
    {
      id: `${kind}-format-after-edit`, kind, formats: ['YYYY-MM-DD', 'DD/MM/YYYY'],
      text: '02/07/2024', reaction: 'format-after-edit'
    }
  ] satisfies PickerFormatDraftProfile[]),
  {
    id: 'range-keep-alternate-after-format', kind: 'range',
    formats: ['YYYY-MM-DD', 'DD/MM/YYYY HH:mm'],
    text: '19/06/2024 13:37', reaction: 'format-after-edit'
  },
  {
    id: 'time-format-on-calendar', kind: 'time', formats: ['HH:mm', 'HH.mm'],
    text: '16.35', reaction: 'format-on-calendar'
  },
  {
    id: 'date-remove-on-calendar', kind: 'date', formats: ['YYYY-MM-DD', 'DD/MM/YYYY'],
    text: '23/06/2024', reaction: 'remove-on-calendar'
  },
  {
    id: 'time-range-remove-on-calendar', kind: 'time-range', formats: ['HH:mm', 'HH.mm'],
    text: '16.35', reaction: 'remove-on-calendar'
  }
];

/** Clock ranges use the same day for both endpoints so the adapter comparison isolates time. */
export function pickerFormatInitial(profile: PickerFormatDraftProfile): [string, string] {
  const clock = profile.kind === 'time' || profile.kind === 'time-range'
    || profile.kind === 'date-time-mode';
  const showsTime = clock || profile.kind.startsWith('datetime');
  const last = profile.id === 'range-format-after-edit' ? '2024-06-24' : '2024-07-05';
  return [
    showsTime ? '2024-06-19T12:30:00' : '2024-06-19T00:00:00',
    clock ? '2024-06-19T18:30:00' : `${last}T18:30:00`
  ];
}

/** The replacement display syntax makes either an owner revision or a hidden draft evident. */
export function pickerFormatReplacement(profile: PickerFormatDraftProfile): [string, string] {
  if (profile.reaction === 'format-after-edit') return ['YYYY-[06]-DD', profile.formats[1]];
  return [`[Edited] ${profile.formats[0]}`, profile.formats[1]];
}

/** Exercises rejection of an invalid adapter result followed by a second format. */
export function pickerFormatProbeAdapter(
  base: GenerateConfig<OpaquePickerDate>,
  makeDate: (iso: string) => OpaquePickerDate,
  recordAttempt: (formats: string[]) => void
): GenerateConfig<OpaquePickerDate> {
  return {
    ...base,
    locale: {
      ...base.locale,
      parse(locale, text, formats) {
        recordAttempt([...formats]);
        const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
        if (!match) return base.locale.parse(locale, text, formats);
        if (formats[0] === 'YYYY-MM-DD') return makeDate('invalid');

        const [, day, month, year] = match;
        return base.locale.parse(locale, `${year}-${month}-${day}`, ['YYYY-MM-DD']);
      }
    }
  };
}

/** Reads editor text and callback arguments once the current frame has settled. */
function formatDraftFrame(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);

    const host = document.getElementById('format-draft-host');
    const inputs = Array.from(host?.querySelectorAll('input') ?? []);
    const popup = document.querySelector(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden]):not([inert])'
    );
    const ledger = document.getElementById('format-draft-events');
    const attempts = document.getElementById('format-draft-attempts');
    return {
      fields: inputs.map(input => input.value),
      invalid: inputs.map(input => input.getAttribute('aria-invalid') === 'true'),
      focused: document.activeElement?.id ?? '',
      open: Boolean(popup?.getClientRects().length),
      attempts: JSON.parse(attempts?.textContent ?? '[]') as string[][],
      events: JSON.parse(ledger?.textContent ?? '[]') as unknown[][]
    };
  });
}

/** Observes the candidate immediately after input and after an optional follow-up. */
export async function observePickerFormatDraft(page: Page, profile: PickerFormatDraftProfile) {
  const target = page.locator('#format-draft-' + (profile.endpoint ?? 'start'));
  await target.focus();
  const original = await target.elementHandle();
  const initial = await formatDraftFrame(page);
  await target.fill(profile.text);
  const frames = [await formatDraftFrame(page)];

  if (profile.reaction === 'format-after-edit') {
    await page.locator('#format-draft-replace').dispatchEvent('click');
    frames.push(await formatDraftFrame(page));
  }
  if (profile.submit) {
    await target.press('Enter');
    frames.push(await formatDraftFrame(page));
  }

  const sameEditor = await page.evaluate(node =>
    node?.isConnected === true && document.getElementById(node.id) === node, original);
  return { initial, frames, sameEditor };
}
