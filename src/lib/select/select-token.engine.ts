// Restores accepted clipboard text and matches query tokens to Select options.
import type { SelectTokenSeparators } from './select.types';
import type { SelectDataFields, SelectDataMaps, SelectDataValue } from './select-data.types';

export interface SelectEditorPaste {
  event: ClipboardEvent;
  editor: HTMLInputElement | HTMLTextAreaElement;
  text: string;
  selection?: { before: string; after: string; };
}

/** Captures multiline clipboard text and the range available to authored input events. */
export function captureSelectEditorPaste(
  event: ClipboardEvent,
  editor: HTMLInputElement | HTMLTextAreaElement
): SelectEditorPaste | undefined {
  const text = event.defaultPrevented ? undefined : event.clipboardData?.getData('text');
  if (!text || !/[\r\n]/.test(text)) {
    return;
  }

  const { selectionStart, selectionEnd, value } = editor;
  const selection = typeof selectionStart === 'number' && typeof selectionEnd === 'number'
    ? { before: value.slice(0, selectionStart), after: value.slice(selectionEnd) } : undefined;
  return { event, editor, text, selection };
}

/** A function may split a newline even when the separator list is unknown. */
export function selectUsesNewlineTokens(separators?: SelectTokenSeparators) {
  return typeof separators === 'function'
    || Boolean(separators?.some(token => token === '\n' || token === '\r\n'));
}

/** Restores the clipboard bytes at the actual single-line insertion boundary. */
export function readSelectEditorText(
  editor: HTMLInputElement | HTMLTextAreaElement,
  event: Event,
  paste: SelectEditorPaste | undefined,
  separators?: SelectTokenSeparators
) {
  const text = editor.value;
  if (!paste || paste.editor !== editor || paste.event.defaultPrevented
    || editor.localName === 'textarea' || !selectUsesNewlineTokens(separators)) {
    return text;
  }

  const inputType = 'inputType' in event ? event.inputType : undefined;
  const pasteInput = inputType === 'insertFromPaste';
  const clipboard = paste.text;
  const normalized = clipboard.replace(/[\r\n]+$/, '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  if (!event.isTrusted && (pasteInput || !paste.event.isTrusted && !inputType)) {
    // A programmatic edit can confirm the replacement with the original surrounding text.
    const range = paste.selection;
    return range && text === range.before + normalized + range.after
      ? range.before + clipboard + range.after : text;
  }

  // An authored clipboard event can be followed by a normal browser text insertion.
  const authoredPasteInput = !paste.event.isTrusted && inputType === 'insertText';
  // A canceled native paste can leave its clipboard record without an insertion.
  if (!(pasteInput || authoredPasteInput) || !('data' in event) || (event.data ?? '') !== normalized) {
    return text;
  }

  const end = editor.selectionEnd;
  if (typeof end !== 'number') {
    return text;
  }
  const start = end - normalized.length;
  if (start < 0 || text.slice(start, end) !== normalized) {
    return text;
  }

  return text.slice(0, start) + clipboard + text.slice(end);
}

/** @rc-component/select 1.10.1; MIT, see vendor/LICENSE.rc-select. */
// Returns null, when the original text is not separated. end limits only the completed result.
export function splitSelectTokens(text: string, separators?: SelectTokenSeparators, end?: number) {
  if (typeof separators === 'function') {
    const words = separators(text);
    return Array.isArray(words) && words.length && !(words.length === 1 && words[0] === text)
      ? words.slice(0, end) : null;
  }
  if (!separators?.length) {
    return null;
  }
  const tokens = separators;
  let matched = false;

  // Applies the remaining dividers to each fragment and removes empty tokens.
  function split(value: string, index: number): string[] {
    const token = tokens[index];
    if (!token) {
      return [value];
    }
    const parts = value.split(token);
    if (parts.length > 1) matched = true;
    return parts.flatMap(part => split(part, index + 1)).filter(Boolean);
  }

  const words = split(text, 0);
  return matched ? words.slice(0, end) : null;
}

/** Multiple allows label/obvious search fields, tags creates strings; disabled are not added. */
export function resolveSelectTokenOptions<Value extends SelectDataValue, Data extends object>(
  maps: SelectDataMaps<Value, Data>,
  words: readonly string[],
  tags: boolean,
  fields: SelectDataFields
): { value: Value | string; data: Data | undefined }[] {
  return words.flatMap(word => {
    const option = tags ? maps.valueOptions.get(word as Value) : maps.nativeLabelOptions.get(word);
    if (option && Reflect.get(option, 'disabled')) {
      return [];
    }
    const value: unknown = tags ? option || word.trim() ? word : undefined
      : option && Reflect.get(option, fields.value);
    if (typeof value !== 'string' && typeof value !== 'number') {
      return [];
    }
    return [{ value: value as Value | string, data: maps.valueOptions.get(value as Value) }];
  });
}
