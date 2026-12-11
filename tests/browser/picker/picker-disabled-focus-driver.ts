import type { ElementHandle, Page } from '@playwright/test';

export interface PickerDisabledFocusProfile {
  id: string;
  family: 'date' | 'datetime' | 'range' | 'time' | 'time-range' | 'clock';
  edit?: 'valid' | 'invalid' | 'empty' | 'invalid-after-valid';
  endpoint?: 'end';
  partial?: 'active' | 'other';
  open?: 'held' | 'closed';
  form?: boolean;
  provider?: boolean;
  textarea?: boolean;
  preserve?: boolean;
  confirm?: boolean;
  reject?: boolean;
  forbidden?: boolean;
}

export const pickerDisabledFocusNow = '2024-07-05T12:00:00.000Z';

export const pickerDisabledFocusProfiles = [
  { id: 'date-form', family: 'date', edit: 'valid', form: true },
  { id: 'date-restored-textarea', family: 'date', edit: 'invalid', provider: true, textarea: true, form: true },
  { id: 'date-preserved-text', family: 'date', edit: 'invalid', preserve: true },
  { id: 'date-preserved-empty', family: 'date', edit: 'empty', preserve: true },
  { id: 'date-valid-then-invalid', family: 'date', edit: 'invalid-after-valid', preserve: true },
  { id: 'date-preserved-forbidden', family: 'date', edit: 'valid', forbidden: true, preserve: true },
  { id: 'date-rejected', family: 'date', edit: 'valid', reject: true },
  { id: 'date-rejected-held', family: 'date', edit: 'valid', reject: true, open: 'held' },
  { id: 'date-already-closed', family: 'date', edit: 'valid', open: 'closed' },
  { id: 'datetime-confirm', family: 'datetime', edit: 'valid', confirm: true },
  { id: 'range-form', family: 'range', edit: 'valid', endpoint: 'end', form: true },
  { id: 'range-preserved-text', family: 'range', edit: 'invalid-after-valid', endpoint: 'end', preserve: true },
  { id: 'range-rejected', family: 'range', edit: 'valid', endpoint: 'end', reject: true },
  { id: 'range-active-end', family: 'range', edit: 'valid', endpoint: 'end', partial: 'active' },
  { id: 'range-active-held', family: 'range', edit: 'valid', endpoint: 'end', partial: 'active', open: 'held' },
  { id: 'range-other-endpoint', family: 'range', edit: 'valid', endpoint: 'end', partial: 'other' },
  { id: 'time-single', family: 'time', edit: 'valid' },
  { id: 'time-rejected', family: 'time', edit: 'valid', reject: true },
  { id: 'date-clock-inherited', family: 'clock', edit: 'valid', provider: true },
  { id: 'time-range-start-form', family: 'time-range', edit: 'valid', partial: 'active', form: true },
  { id: 'time-range-rejected', family: 'time-range', edit: 'valid', endpoint: 'end', reject: true },
  { id: 'time-range-confirm', family: 'time-range', edit: 'valid', endpoint: 'end', partial: 'active', confirm: true }
] as const satisfies readonly PickerDisabledFocusProfile[];

declare global {
  interface Window {
    setPickerEditorDisabled(disabled: boolean): void;
    takePickerDisabledEvents(): unknown[][];
    takePickerDisabledNativeBlur(): string[];
    readPickerDisabledValue(): string | (string | null)[] | null;
  }
}

/** Gives both runtimes the same initial dates and disabled endpoint. */
export function pickerDisabledFocusSettings(profile: PickerDisabledFocusProfile) {
  const range = profile.family === 'range' || profile.family === 'time-range';
  const standalone = profile.family === 'time' || profile.family === 'time-range';
  const clock = standalone || profile.family === 'clock';
  const datetime = profile.family === 'datetime';
  const endpoint = profile.endpoint === 'end' ? 1 : 0;
  const disabledEndpoint = profile.partial === undefined
    ? null : profile.partial === 'active' ? endpoint : endpoint ^ 1;
  const format = clock ? 'HH:mm:ss' : datetime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
  const start = profile.family === 'time-range' ? '2024-07-05T13:14:15.123' : '2024-06-15T13:14:15.123';
  const end = profile.family === 'time-range' ? '2024-07-05T19:24:25.789' : '2024-06-23T19:24:25.789';
  const open = profile.open === undefined ? undefined : profile.open === 'held';
  return { range, standalone, clock, datetime, endpoint, disabledEndpoint, format, start, end, open };
}

/** Waits for the native focus transition, deferred picker close and Form callbacks. */
function settle(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) {
      await new Promise(requestAnimationFrame);
    }
  });
}

/** Enters a plain date or time without committing it with a key or pointer action. */
async function editFocusedPicker(
  page: Page,
  profile: PickerDisabledFocusProfile,
  settings: ReturnType<typeof pickerDisabledFocusSettings>
) {
  const editor = page.locator(settings.endpoint === 1 ? '#disable-end' : '#disable-start');
  await editor.focus();
  await settle(page);

  if (profile.edit === 'empty' || profile.edit === 'invalid') {
    await editor.fill(profile.edit === 'empty' ? '' : '1');
  }
  else if (profile.edit) {
    const date = settings.endpoint === 1 ? '2024-06-24' : '2024-06-16';
    const time = settings.endpoint === 1 ? '20:34:45' : '16:34:45';
    await editor.fill(settings.clock ? time : settings.datetime ? date + ' ' + time : date);
    if (profile.edit === 'invalid-after-valid') {
      await settle(page);
      await editor.fill('1');
    }
  }
  if (!await editor.evaluate(node => node.ownerDocument.activeElement === node)) {
    throw new Error('The owner must disable the picker while its editor has focus');
  }
}

/** Reads the input, popup and callback ledger on the same settled frame. */
async function snapshot(page: Page, original: ElementHandle[]) {
  await settle(page);
  return page.evaluate(original => {
    const editors = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      '.disable-picker input, .disable-picker textarea'
    ));
    const popups = [...document.querySelectorAll<HTMLElement>('.ant-picker-dropdown')];
    return {
      values: editors.map(editor => editor.value),
      invalid: editors.map(editor => editor.getAttribute('aria-invalid') === 'true'),
      disabled: editors.map(editor => editor.matches(':disabled')),
      focus: document.activeElement?.id || document.activeElement?.localName,
      sameEditors: editors.length === original.length
        && editors.every((editor, index) => editor === original[index]),
      visible: popups.some(popup => !popup.hidden && !popup.inert
        && popup.getClientRects().length > 0 && getComputedStyle(popup).visibility === 'visible'),
      model: window.readPickerDisabledValue(),
      nativeBlur: window.takePickerDisabledNativeBlur(),
      events: window.takePickerDisabledEvents()
    };
  }, original);
}

/** Changes owner props while the editor is focused and then re-enables the same picker. */
export async function observePickerDisabledFocus(page: Page, profile: PickerDisabledFocusProfile) {
  const settings = pickerDisabledFocusSettings(profile);
  await page.locator('#disable-start').waitFor();
  const editors = page.locator('.disable-picker input, .disable-picker textarea');
  const original = await editors.elementHandles();
  try {
    await page.evaluate(() => {
      const nativeBlur: string[] = [];
      document.addEventListener('blur', event => {
        const target = event.target;
        if (target instanceof Element && (target.id === 'disable-start' || target.id === 'disable-end')) {
          nativeBlur.push(target.id);
        }
      }, true);
      window.takePickerDisabledNativeBlur = () => nativeBlur.splice(0);
    });
    await editFocusedPicker(page, profile, settings);
    const focused = await snapshot(page, original);

    await page.evaluate(() => window.setPickerEditorDisabled(true));
    const disabled = await snapshot(page, original);

    await page.evaluate(() => window.setPickerEditorDisabled(false));
    const enabled = await snapshot(page, original);
    return { focused, disabled, enabled };
  }
  finally {
    await Promise.all(original.map(editor => editor.dispose()));
  }
}
