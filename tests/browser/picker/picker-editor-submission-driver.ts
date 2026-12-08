// Drives keyboard confirmation, dismissal, and clearing in both implementations.
import type { Page } from '@playwright/test';

export const submissionTime = '2024-06-19T12:34:56Z';
export const submissionInitial = '2024-06-19T00:00:00Z';
export const submissionReplacement = '2024-06-25T15:26:37Z';

type EditorKind = 'date' | 'datetime' | 'week' | 'year' | 'mask' | 'textarea' | 'generated';
type Owner = 'accept' | 'replace' | 'clone' | 'uncontrolled' | 'unmount';
type Visibility = 'hold' | 'closed' | 'close-on-change' | 'close-on-request';
type CloseReaction = 'replace' | 'unmount';
type Followup = 'close' | 'repeat' | 'edit' | 'escape';
type EditorEdit = 'erase' | 'partial' | 'blocked' | 'mask-segment';

export interface PickerEditorSubmissionProfile {
  id: string;
  kind?: EditorKind;
  owner?: Owner;
  visibility?: Visibility;
  onClose?: CloseReaction;
  onRollback?: 'unmount';
  followup?: Followup;
  key?: 'Tab';
  edit?: EditorEdit;
  staged?: boolean;
  action?: 'outside' | 'clear';
  allowClear?: boolean;
  empty?: boolean;
  confirm?: boolean;
  hiddenTime?: boolean;
  preserve?: boolean;
}

export const pickerEditorSubmissions: readonly PickerEditorSubmissionProfile[] = [
  { id: 'reject-enter' },
  { id: 'reject-tab', key: 'Tab' },
  { id: 'accept-enter', owner: 'accept' },
  { id: 'accept-tab', key: 'Tab', owner: 'accept' },
  { id: 'replace-on-change', owner: 'replace' },
  { id: 'resupply-initial-on-change', owner: 'clone' },
  { id: 'uncontrolled-enter', owner: 'uncontrolled' },
  { id: 'reject-empty', empty: true },
  { id: 'reject-confirmation', confirm: true },
  { id: 'reject-preserved-text', preserve: true },
  { id: 'reject-hidden-time', hiddenTime: true },
  { id: 'reject-datetime', kind: 'datetime' },
  { id: 'reject-week', kind: 'week' },
  { id: 'reject-year', kind: 'year' },
  { id: 'reject-mask', kind: 'mask' },
  { id: 'reject-textarea', kind: 'textarea' },
  { id: 'reject-generated', kind: 'generated' },
  { id: 'hold-and-close', visibility: 'hold', followup: 'close' },
  { id: 'hold-and-repeat', visibility: 'hold', followup: 'repeat' },
  { id: 'hold-and-edit', visibility: 'hold', followup: 'edit' },
  { id: 'hold-and-escape', visibility: 'hold', followup: 'escape' },
  { id: 'accept-and-hold', owner: 'accept', visibility: 'hold', followup: 'close' },
  { id: 'reject-while-closed', visibility: 'closed' },
  { id: 'close-during-change', visibility: 'close-on-change' },
  { id: 'close-during-request', visibility: 'close-on-request' },
  { id: 'replace-during-close', onClose: 'replace' },
  { id: 'remove-during-change', owner: 'unmount' },
  { id: 'remove-during-close', onClose: 'unmount' },
  { id: 'remove-during-rollback', onRollback: 'unmount' },
  { id: 'erased-enter', edit: 'erase' },
  { id: 'erased-enter-confirm', edit: 'erase', confirm: true },
  { id: 'erased-enter-closed', edit: 'erase', visibility: 'closed' },
  { id: 'erased-enter-after-draft', edit: 'erase', staged: true, owner: 'accept' },
  { id: 'erased-enter-textarea', edit: 'erase', kind: 'textarea' },
  { id: 'erased-enter-generated', edit: 'erase', kind: 'generated' },
  { id: 'partial-enter', edit: 'partial' },
  { id: 'partial-enter-after-draft', edit: 'partial', staged: true, owner: 'accept' },
  { id: 'blocked-enter-after-draft', edit: 'blocked', staged: true, owner: 'accept' },
  { id: 'accept-hidden-time-same-display', hiddenTime: true, owner: 'accept' },
  { id: 'partial-mask-enter', edit: 'mask-segment', kind: 'mask' },
  { id: 'erased-tab', edit: 'erase', key: 'Tab' },
  { id: 'erased-tab-preserve', edit: 'erase', key: 'Tab', preserve: true },
  { id: 'erased-tab-with-confirmation', edit: 'erase', key: 'Tab', confirm: true },
  { id: 'erased-tab-empty-model', edit: 'erase', key: 'Tab', empty: true },
  { id: 'erased-tab-closed', edit: 'erase', key: 'Tab', visibility: 'closed' },
  { id: 'erased-tab-reject-draft', edit: 'erase', key: 'Tab', staged: true },
  { id: 'erased-tab-accept-draft', edit: 'erase', key: 'Tab', staged: true, owner: 'accept' },
  { id: 'partial-tab', edit: 'partial', key: 'Tab' },
  { id: 'partial-tab-preserve', edit: 'partial', key: 'Tab', preserve: true },
  { id: 'partial-tab-accept-draft', edit: 'partial', key: 'Tab', staged: true, owner: 'accept' },
  {
    id: 'partial-tab-accept-and-preserve', edit: 'partial', key: 'Tab', staged: true,
    owner: 'accept', preserve: true
  },
  { id: 'partial-tab-reject-draft', edit: 'partial', key: 'Tab', staged: true },
  {
    id: 'partial-tab-hold', edit: 'partial', key: 'Tab', staged: true,
    visibility: 'hold', followup: 'close', preserve: true
  },
  { id: 'partial-mask-tab', edit: 'mask-segment', kind: 'mask', key: 'Tab' },
  { id: 'blocked-tab-after-draft', edit: 'blocked', key: 'Tab', staged: true, owner: 'accept' },
  { id: 'erased-outside', edit: 'erase', action: 'outside' },
  { id: 'partial-outside-after-draft', edit: 'partial', action: 'outside', staged: true, owner: 'accept' },
  { id: 'clear-erased-accepted', edit: 'erase', action: 'clear', allowClear: true, owner: 'accept' },
  { id: 'clear-erased-rejected', edit: 'erase', action: 'clear', allowClear: true },
  { id: 'clear-unaccepted-draft', action: 'clear', allowClear: true, empty: true },
  { id: 'clear-rejected-while-closed', action: 'clear', allowClear: true, visibility: 'closed' }
];

/** Uses both alternate text with hidden hours and ordinary calendar formats. */
export function submissionFormat(profile: PickerEditorSubmissionProfile) {
  if (profile.hiddenTime) return ['YYYY-MM-DD', 'DD/MM/YYYY HH:mm'];
  if (profile.kind === 'datetime') return 'YYYY-MM-DD HH:mm';
  if (profile.kind === 'year') return 'YYYY';
  if (profile.kind === 'mask') return { format: 'YYYY-MM-DD', type: 'mask' as const };

  return 'YYYY-MM-DD';
}

/** Keeps the chosen value distinct from the accepted one, including within one display day. */
function editText(profile: PickerEditorSubmissionProfile) {
  if (profile.edit === 'erase') return '';
  if (profile.edit === 'partial') return '2024-06-2';
  if (profile.edit === 'blocked') return '2024-06-24';
  if (profile.hiddenTime) return '19/06/2024 13:37';
  if (profile.kind === 'datetime') return '2024-06-23 13:37';
  if (profile.kind === 'year') return '2027';

  return '2024-06-23';
}

/** Captures the field, focus, owner model and event order after the browser updates. */
function submissionFrame(page: Page, readClear = false) {
  return page.evaluate(async readClear => {
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);

    const host = document.getElementById('submission-host');
    const editor = host?.querySelector<HTMLInputElement | HTMLTextAreaElement>('#submission-input');
    const popup = document.querySelector(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden]):not([inert])'
    );
    const ledger = document.getElementById('submission-events');
    const value = document.getElementById('submission-value');
    const active = document.activeElement;
    return {
      field: editor?.value ?? null,
      invalid: editor?.getAttribute('aria-invalid') === 'true',
      focused: active?.id || (popup?.contains(active) ? 'panel' : ''),
      open: Boolean(popup?.getClientRects().length),
      value: JSON.parse(value?.textContent ?? 'null') as string | null,
      events: JSON.parse(ledger?.textContent ?? '[]') as unknown[][],
      ...(readClear ? { clear: Boolean(host?.querySelector('.ant-picker-clear')) } : {})
    };
  }, readClear);
}

/** Confirms through the actual editor before delivering any deferred owner close. */
export async function observePickerEditorSubmission(
  page: Page, profile: PickerEditorSubmissionProfile
) {
  const editor = page.locator('#submission-input');
  await editor.focus();
  const original = await editor.elementHandle();
  const before = await submissionFrame(page, profile.allowClear);
  if (profile.staged) {
    await editor.fill('2024-06-23');
    await submissionFrame(page);
  }
  else if (profile.empty && profile.edit === 'erase') {
    await editor.fill('2024-06-2');
  }

  const edit = editText(profile);
  if (profile.edit === 'mask-segment') {
    await editor.press('Backspace');
  }
  else if (profile.kind === 'mask') {
    await editor.evaluate((element, next) => {
      const data = new DataTransfer();
      data.setData('text/plain', next);
      element.dispatchEvent(new ClipboardEvent('paste', {
        bubbles: true, cancelable: true, clipboardData: data
      }));
    }, edit);
  }
  else {
    await editor.fill(edit);
  }
  const frames = [await submissionFrame(page, profile.allowClear)];

  if (profile.action === 'outside') {
    await page.locator('#submission-next').click();
  }
  else if (profile.action === 'clear') {
    await page.locator('#submission-host .ant-picker-clear').click({ timeout: 4000 });
  }
  else {
    await editor.press(profile.key ?? 'Enter');
  }
  frames.push(await submissionFrame(page, profile.allowClear));
  if (profile.followup === 'repeat') {
    await editor.press('Enter');
    frames.push(await submissionFrame(page));
  }
  if (profile.followup === 'edit') {
    await editor.fill('2024-06-21');
    frames.push(await submissionFrame(page));
  }
  if (profile.followup === 'escape') {
    await editor.press('Escape');
    frames.push(await submissionFrame(page));
  }
  if (profile.followup) {
    await page.locator('#submission-close').dispatchEvent('click');
    frames.push(await submissionFrame(page));
  }

  const sameEditor = await page.evaluate(node =>
    node?.isConnected === true && document.getElementById(node.id) === node, original);
  await original?.dispose();
  return { before, frames, sameEditor };
}
