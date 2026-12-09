import type { Page } from '@playwright/test';

type CompositionAction = 'start' | 'draft' | 'final-draft' | 'commit' | 'echo' | 'cancel';

interface CompositionProfile {
  id: string;
  mode?: 'multiple' | 'tags';
  textarea?: true;
  tree?: true;
  controlled?: true;
  initialQuery?: string;
  selected?: string;
  actions: readonly CompositionAction[];
}

export const compositionProfiles: readonly CompositionProfile[] = [
  { id: 'single', actions: ['start', 'draft', 'commit', 'echo'] },
  { id: 'multiple', mode: 'multiple', controlled: true, actions: ['start', 'draft', 'commit', 'echo'] },
  { id: 'tags', mode: 'tags', actions: ['start', 'draft', 'commit', 'echo'] },
  { id: 'textarea', textarea: true, actions: ['start', 'commit', 'echo'] },
  { id: 'same-text', actions: ['start', 'final-draft', 'commit', 'echo'] },
  { id: 'cancel-selected', selected: 'existing', actions: ['start', 'cancel'] },
  {
    id: 'tree-cancel-selected', tree: true, selected: 'existing', controlled: true,
    actions: ['start', 'cancel', 'start', 'commit', 'echo']
  },
  {
    id: 'tree-cancel-retained-query', tree: true, selected: 'existing', controlled: true,
    initialQuery: 'To', actions: ['start', 'cancel']
  }
];

export const compositionOptions = [
  { value: 'preview', label: 'Tokyo preview' },
  { value: 'tokyo', label: '東京' },
  { value: 'other', label: '大阪' },
  { value: 'existing', label: 'Existing choice' }
];

/** Uses the public editor, including the input supplied through components.input. */
export function compositionEditor(page: Page) {
  return page.getByRole('combobox', { name: 'Composition editor', exact: true });
}

/** Models an editor that commits composition text without dispatching another input event. */
export async function actOnComposition(page: Page, action: CompositionAction) {
  await compositionEditor(page).evaluate((node: HTMLInputElement | HTMLTextAreaElement, action) => {
    if (action === 'start') {
      const event = new CompositionEvent('compositionstart', { bubbles: true, cancelable: true });
      node.dispatchEvent(event);
      return;
    }

    const text = action === 'draft' ? 'To' : action === 'cancel' ? '' : '東京';
    if (action !== 'cancel') {
      // Bypass React's value tracker, as the browser does for changes to the editing buffer.
      const prototype = node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const setValue = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
      if (!setValue) throw new Error('Editor value setter is unavailable');

      setValue.call(node, text);
    }

    if (action === 'commit' || action === 'cancel') {
      const event = new CompositionEvent('compositionend', {
        bubbles: true, cancelable: true, data: text
      });
      node.dispatchEvent(event);
    }
    else {
      const event = new InputEvent('input', {
        bubbles: true, data: text, inputType: 'insertCompositionText', isComposing: action !== 'echo'
      });
      node.dispatchEvent(event);
    }
  }, action);
}

/** Reads the displayed query, popup state, and application callbacks after an editor event. */
export async function readComposition(page: Page, tree = false) {
  const editor = compositionEditor(page);
  const events: unknown = JSON.parse(await page.locator('#select-composition-events').innerText());
  const options = tree ? page.getByRole('treeitem').locator('.ant-select-tree-title, .ant-tree-title')
    : page.locator('.ant-select-item-option-content:visible');
  return {
    query: await editor.inputValue(),
    open: await editor.getAttribute('aria-expanded') === 'true',
    labels: await options.allTextContents(),
    events
  };
}
