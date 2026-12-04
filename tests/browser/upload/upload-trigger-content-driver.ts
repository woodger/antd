// Drives the trigger through the same content and activation changes in both packages.
import type { Page } from '@playwright/test';

export const uploadTriggerContentProfiles = [
  { id: 'select', listType: 'text', drag: false, prefix: 'ant-upload', list: true },
  { id: 'card', listType: 'picture-card', drag: false, prefix: 'ant-upload', list: true },
  { id: 'circle', listType: 'picture-circle', drag: false, prefix: 'files', list: false },
  { id: 'dragger', listType: 'picture-circle', drag: true, prefix: 'files', list: true }
] as const;

export type UploadTriggerContentProfile = (typeof uploadTriggerContentProfiles)[number];
export const uploadTriggerContentViewport = { width: 900, height: 680 };
export const uploadTriggerContentPhases = [
  'composed', 'zero', 'zero-displayed', 'empty-array', 'text', 'true', 'false', 'empty-string',
  'drop-only', 'disabled', 'absent'
] as const;
export type UploadTriggerContentPhase = (typeof uploadTriggerContentPhases)[number];
export const triggerContentValues = {
  zero: 0, 'zero-displayed': 0, 'empty-array': [], text: 'Choose an attachment', true: true,
  false: false, 'empty-string': '', absent: undefined
} as const;

/** Measures the native input association, authored content and activation of the visible trigger. */
function readTrigger({ prefix, drag }: UploadTriggerContentProfile) {
  const host = document.querySelector('#upload-trigger-content');
  const picker = host?.querySelector<HTMLInputElement>('input[type=file]');
  const activator = picker?.parentElement;
  const label = document.querySelector<HTMLLabelElement>('label[for=attachment-picker]');
  if (!host || !picker || !activator || !label) {
    throw new Error('Missing the Upload trigger or its picker and label');
  }

  const select = host.querySelector('.' + prefix + '-select');
  const drop = host.querySelector('.' + prefix + '-drag');
  const dragContent = host.querySelector('.' + prefix + '-drag-container');
  const surface = drag ? drop : select;
  const content = drag ? dragContent : activator;
  const display = surface && getComputedStyle(surface).display;

  /** Counts native input clicks while a listener prevents the browser dialog. */
  function activate(target: Element, event: Event, input: HTMLInputElement) {
    const before = Number(input.dataset.chooserClicks);
    target.dispatchEvent(event);
    return Number(input.dataset.chooserClicks) - before;
  }

  const labelClick = new MouseEvent('click', { bubbles: true, cancelable: true });
  const triggerClick = new MouseEvent('click', { bubbles: true, cancelable: true });
  const enterPress = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  const visible = display !== null && display !== 'none';
  const labelClicks = activate(label, labelClick, picker);
  const pointer = visible ? activate(activator, triggerClick, picker) : null;
  const enter = visible ? activate(activator, enterPress, picker) : null;

  return {
    display,
    dragContentDisplay: dragContent && getComputedStyle(dragContent).display,
    inputs: host.querySelectorAll('input[type=file]').length,
    selects: host.querySelectorAll('.' + prefix + '-select').length,
    contents: content?.textContent ?? null,
    markup: content?.querySelector('[data-upload-trigger-part]')?.outerHTML ?? null,
    id: picker.getAttribute('id'),
    labelLinked: label.control === picker,
    disabled: picker.disabled,
    role: activator.getAttribute('role'),
    tabIndex: activator.getAttribute('tabindex'),
    files: [...picker.files ?? []].map(file => file.name),
    clicks: { label: labelClicks, pointer, enter }
  };
}

/** Checks controlled updates without discarding the native selection or an outside editor's draft. */
export async function observeUploadTriggerContent(page: Page, profile: UploadTriggerContentProfile) {
  const host = page.locator('#upload-trigger-content');
  const next = host.getByRole('button', { name: 'Update trigger content' });
  const editor = host.getByRole('textbox', { name: 'Trigger draft' });
  const input = host.locator('input[type=file]');
  const activator = host.locator('span[role=button]');
  const originals = await Promise.all([input.elementHandle(), activator.elementHandle()]);
  await input.evaluate((node: HTMLInputElement) => {
    const transfer = new DataTransfer();
    const retained = new File(['draft'], 'retained.txt', { type: 'text/plain' });
    transfer.items.add(retained);
    node.files = transfer.files;
    node.dataset.chooserClicks = '0';
    node.addEventListener('click', event => {
      event.preventDefault();
      node.dataset.chooserClicks = String(Number(node.dataset.chooserClicks) + 1);
    });
  });
  await editor.fill('Keep this draft');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 5, 'backward'));

  try {
    const frames = [{ phase: 'composed', state: await page.evaluate(readTrigger, profile) }];
    for (const phase of uploadTriggerContentPhases.slice(1)) {
      await next.dispatchEvent('click');
      await page.waitForFunction(phase => {
        return document.querySelector('#upload-trigger-content')?.getAttribute('data-phase') === phase;
      }, phase);
      frames.push({ phase, state: await page.evaluate(readTrigger, profile) });
    }

    const sameInput = await input.evaluate((node, original) => node === original, originals[0]);
    const sameActivator = await activator.evaluate((node, original) => node === original, originals[1]);
    const draft = await editor.evaluate((node: HTMLInputElement) => ({
      focused: node === document.activeElement, value: node.value,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection]
    }));
    return { frames, sameInput, sameActivator, draft };
  }
  finally {
    await Promise.all(originals.map(original => original.dispose()));
  }
}
