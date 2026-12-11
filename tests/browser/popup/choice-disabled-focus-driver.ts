import type { Page } from '@playwright/test';

type ChoiceFamily = 'AutoComplete' | 'Select' | 'TreeSelect' | 'Cascader';

export interface ChoiceDisabledFocusProfile {
  id: string;
  family: ChoiceFamily;
  form?: boolean;
  provider?: boolean;
  controlled?: boolean;
  editor?: 'component' | 'children';
  tags?: boolean;
}

export type ChoiceDisabledFocusEvent = ['blur' | 'focus' | 'validate']
  | ['open', boolean] | ['search', string] | ['change', unknown];

export const choiceDisabledFocusProfiles = [
  { id: 'completion-local', family: 'AutoComplete' },
  { id: 'completion-provider', family: 'AutoComplete', provider: true },
  { id: 'completion-controlled', family: 'AutoComplete', controlled: true },
  { id: 'completion-component-input', family: 'AutoComplete', editor: 'component' },
  { id: 'completion-authored-input', family: 'AutoComplete', editor: 'children' },
  { id: 'completion-form', family: 'AutoComplete', form: true },
  { id: 'select-form', family: 'Select', form: true },
  { id: 'tree-select-form', family: 'TreeSelect', form: true },
  { id: 'cascader-form', family: 'Cascader', form: true, provider: true },
  { id: 'select-tags', family: 'Select', tags: true }
] as const satisfies readonly ChoiceDisabledFocusProfile[];

declare global {
  interface Window {
    setChoiceDisabled: (disabled: boolean) => void;
    takeChoiceDisabledEvents: () => ChoiceDisabledFocusEvent[];
    takeChoiceNativeBlurCount: () => number;
  }
}

/** Lets native focus, deferred close and the form's validation handlers settle. */
function settle(page: Page) {
  return page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

/** Changes owner state while the original editor still has focus. */
export async function observeChoiceDisabledFocus(page: Page, profile: ChoiceDisabledFocusProfile) {
  const editor = page.locator('#disable-focus-editor');
  await page.locator('#disable-focus-editor[aria-expanded="true"]').waitFor();
  const original = await editor.elementHandle();
  try {
    await editor.focus();
    if (profile.tags) await editor.fill('pending-tag');
    await settle(page);
    if (!await editor.evaluate(node => node === node.ownerDocument.activeElement)) {
      throw new Error(`The editor in ${profile.id} could not receive focus`);
    }

    await page.evaluate(() => {
      window.takeChoiceDisabledEvents();
      let blurCount = 0;
      document.addEventListener('blur', event => {
        if (event.target instanceof Element && event.target.id === 'disable-focus-editor') blurCount++;
      }, true);
      window.takeChoiceNativeBlurCount = () => {
        const count = blurCount;
        blurCount = 0;
        return count;
      };
    });

    /** Records public callbacks and the underlying editor on the same frame. */
    async function snapshot() {
      await settle(page);
      return editor.evaluate((node, initial) => ({
        sameEditor: node === initial,
        disabled: node.matches(':disabled'),
        focused: node === node.ownerDocument.activeElement,
        expanded: node.getAttribute('aria-expanded'),
        nativeBlur: window.takeChoiceNativeBlurCount(),
        events: window.takeChoiceDisabledEvents()
      }), original);
    }

    await page.evaluate(() => window.setChoiceDisabled(true));
    await page.locator('#disable-focus-editor:disabled').waitFor();
    const disabled = await snapshot();
    await page.evaluate(() => window.setChoiceDisabled(false));
    await page.locator('#disable-focus-editor:enabled').waitFor();
    const enabled = await snapshot();

    if (profile.controlled) return { disabled, enabled };

    await editor.focus();
    await page.locator('#disable-focus-outside').focus();
    const ordinaryBlur = await snapshot();
    return { disabled, enabled, ordinaryBlur };
  }
  finally {
    await original.dispose();
  }
}
