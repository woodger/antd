// Shares initial values and observable edits between the pinned React and built Svelte fixtures.
import type { Page } from '@playwright/test';

export const nullableCompletionEditors = ['input', 'textarea'] as const;
export type NullableCompletionEditor = typeof nullableCompletionEditors[number];
export const nullableCompletionViewport = { width: 960, height: 640 };
export const nullableCompletionOptions = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'beta', label: 'Beta' }
] as const;
export const nullableCompletionValues = [
  { id: 'controlled-null', props: { value: null, defaultValue: 'stored default' } },
  { id: 'uncontrolled-seed', props: { defaultValue: 'stored default' } },
  { id: 'uncontrolled-null', props: { defaultValue: null } },
  { id: 'controlled-text', props: { value: 'seed', defaultValue: null } }
] as const;

/** Reads the initial value the HTML parser gives the native editor. */
export function readNullableCompletionMarkup(body: string) {
  const field = body.match(/<(input|textarea)\b([^>]*\bid="nullable-completion"[^>]*)>([^<]*)/);
  if (!field) {
    throw new Error('Missing nullable AutoComplete editor');
  }

  const [, editor, attributes, content] = field;
  const value = editor === 'textarea'
    ? content.replace(/^\n/, '') : attributes.match(/\bvalue="([^"]*)"/)?.[1] ?? '';
  const expanded = attributes.match(/\baria-expanded="([^"]*)"/)?.[1];
  return { editor, value, expanded };
}

/** Exercises the same nullable value transitions and selection in both implementations. */
export async function observeNullableCompletion(page: Page) {
  const editor = page.locator('#nullable-completion');
  const initial = await editor.elementHandle();
  let priorEventCount = 0;

  /** Samples the public view after the delayed close and reports newly delivered callbacks. */
  async function read(step: string) {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 4; frame++) {
        await new Promise(requestAnimationFrame);
      }
    });
    const { count, ...state } = await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement,
      { initial, priorEventCount }) => {
      const log = document.querySelector('#nullable-completion-events')?.textContent;
      const events: unknown[] = JSON.parse(log ?? '[]');
      return {
        sameEditor: node === initial,
        value: node.value,
        selection: [node.selectionStart, node.selectionEnd],
        focused: node === document.activeElement,
        expanded: node.getAttribute('aria-expanded'),
        events: events.slice(priorEventCount),
        count: events.length
      };
    }, { initial, priorEventCount });
    priorEventCount = count;
    return { step, ...state };
  }

  /** Sets the owner without moving focus away from the editor. */
  async function owner(id: 'seed' | 'null' | 'release') {
    await page.locator(`#nullable-completion-${id}`).evaluate((node: HTMLButtonElement) => node.click());
  }

  try {
    const frames = [await read('initial')];
    await editor.fill('al');
    frames.push(await read('type al'));
    await owner('seed');
    frames.push(await read('owner seed'));
    await owner('null');
    frames.push(await read('owner null'));
    await editor.fill('beta');
    frames.push(await read('type beta'));
    await page.getByText('Beta', { exact: true }).click();
    frames.push(await read('select beta'));
    await owner('release');
    frames.push(await read('release'));
    await editor.fill('new');
    frames.push(await read('type new'));
    return frames;
  }
  finally {
    await initial?.dispose();
  }
}
