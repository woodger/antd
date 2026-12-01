// Coordinates the parsed textarea body, live text, and browser reset value. Each attachment
// owns its previous values and any draft retained from before hydration.
import type { HTMLTextareaAttributes } from 'svelte/elements';
import { initializeTextAreaValue } from './textarea.dom';

/** Creates a native value connection for a textarea whose owner manages the model. */
export function createNativeTextareaValue(
  readValue: () => string,
  readDefault: () => HTMLTextareaAttributes['defaultvalue'],
  trackDraftUpdates: () => void
) {
  const isClient = typeof document !== 'undefined';

  /** Prepares the text body once per editor and primes the live value for a distinct reset. */
  function prepare() {
    const value = readValue();
    if (!isClient) {
      // HTML drops the first line break immediately after the opening textarea tag.
      const body = value.startsWith('\n') ? '\n' + value : value;
      return { value, body, valueAttributes: {} };
    }

    const explicitDefault = readDefault();
    const body = explicitDefault === undefined ? value : String(explicitDefault);
    const valueAttributes = body === value ? {} : { value };
    return { value, body, valueAttributes };
  }

  /** Synchronizes model updates and preserves a matching selection on the existing DOM node. */
  function connect(element: HTMLTextAreaElement) {
    let previous: { value: string; reset: string; retainedDraft: boolean; } | undefined;
    $effect(() => {
      const value = readValue();
      const explicitDefault = readDefault();
      const reset = explicitDefault === undefined ? value : String(explicitDefault);
      let retainedDraft = false;

      if (!previous) {
        retainedDraft = value === '' && explicitDefault === undefined && element.value !== '';
        if (retainedDraft) {
          // The owner supplies the focus and prop reads that end a retained hydration draft.
          trackDraftUpdates();
        }
        else {
          initializeTextAreaValue(element, value, reset);
        }
      }
      else {
        if (reset !== previous.reset) {
          element.defaultValue = reset;
        }
        if ((value !== previous.value || previous.retainedDraft) && element.value !== value) {
          element.value = value;
        }
      }

      previous = { value, reset, retainedDraft };
    });
  }

  return { prepare, connect };
}
