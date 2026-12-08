// Drives explicit keyboard confirmation and the owner's response in both implementations.
import type { Page } from '@playwright/test';

export const submissionTime = '2024-06-19T12:34:56Z';
export const submissionInitial = '2024-06-19T00:00:00Z';
export const submissionReplacement = '2024-06-25T15:26:37Z';

type EditorKind = 'date' | 'datetime' | 'week' | 'year' | 'mask' | 'textarea' | 'generated';
type Owner = 'accept' | 'replace' | 'clone' | 'uncontrolled' | 'unmount';
type Visibility = 'hold' | 'closed' | 'close-on-change' | 'close-on-request';
type CloseReaction = 'replace' | 'unmount';
type Followup = 'close' | 'repeat' | 'edit' | 'escape';

export interface PickerEditorSubmissionProfile {
  id: string;
  kind?: EditorKind;
  owner?: Owner;
  visibility?: Visibility;
  onClose?: CloseReaction;
  onRollback?: 'unmount';
  followup?: Followup;
  key?: 'Tab';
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
  { id: 'remove-during-rollback', onRollback: 'unmount' }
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
  if (profile.hiddenTime) return '19/06/2024 13:37';
  if (profile.kind === 'datetime') return '2024-06-23 13:37';
  if (profile.kind === 'year') return '2027';

  return '2024-06-23';
}

/** Captures the field, focus, owner model and event order after the browser updates. */
function submissionFrame(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);

    const host = document.getElementById('submission-host');
    const editor = host?.querySelector<HTMLInputElement | HTMLTextAreaElement>('#submission-input');
    const popup = document.querySelector(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden]):not([inert])'
    );
    const ledger = document.getElementById('submission-events');
    const value = document.getElementById('submission-value');
    return {
      field: editor?.value ?? null,
      invalid: editor?.getAttribute('aria-invalid') === 'true',
      focused: document.activeElement?.id ?? '',
      open: Boolean(popup?.getClientRects().length),
      value: JSON.parse(value?.textContent ?? 'null') as string | null,
      events: JSON.parse(ledger?.textContent ?? '[]') as unknown[][]
    };
  });
}

/** Confirms through the actual editor before delivering any deferred owner close. */
export async function observePickerEditorSubmission(
  page: Page, profile: PickerEditorSubmissionProfile
) {
  const editor = page.locator('#submission-input');
  await editor.focus();
  const original = await editor.elementHandle();
  const before = await submissionFrame(page);

  const edit = editText(profile);
  if (profile.kind === 'mask') {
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
  const frames = [await submissionFrame(page)];

  await editor.press(profile.key ?? 'Enter');
  frames.push(await submissionFrame(page));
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
