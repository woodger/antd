/** Mount-time focus and SSR attribute handling for the shared Select editor contract. */

/** A native attribute or an editor's own props retain control of autofocus (null). */
export function selectEditorAutofocus(
  autoFocus: boolean | undefined,
  attributes: object,
  own?: object
) {
  if (Object.hasOwn(attributes, 'autofocus') || own && Object.hasOwn(own, 'autofocus')) {
    return null;
  }
  return autoFocus;
}

/** Mark the rendered editor for native autofocus before hydration. */
export function selectEditorAutofocusAttributes(autoFocus: boolean | undefined | null) {
  return autoFocus && typeof document === 'undefined' ? { autofocus: true } : {};
}

/** Separate the editor's initial focus from attribute changes on the same node. */
export function createSelectEditorAutofocus() {
  let previous: { editor: HTMLElement; value: boolean | undefined | null } | undefined;

  /** Focus a newly connected editor once and respect parsed server autofocus. */
  return function commit(editor: HTMLElement | undefined, autoFocus: boolean | undefined | null) {
    if (!editor?.isConnected || !editor.matches('input, textarea, button, select')) {
      previous = undefined;
      return;
    }

    const current = previous;
    previous = { editor, value: autoFocus };
    if (current?.editor === editor) {
      if (autoFocus !== null && autoFocus !== current.value) {
        editor.toggleAttribute('autofocus', autoFocus === true);
      }
      return;
    }
    if (autoFocus && !editor.hasAttribute('autofocus')) {
      editor.focus();
    }
  };
}
