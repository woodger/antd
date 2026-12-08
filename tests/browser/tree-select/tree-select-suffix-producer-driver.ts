/** Reads the stock suffix and root flags in React or the Svelte package. */
export function readTreeSelectSuffixProducer() {
  const root = document.querySelector('[data-suffix-custom], .suffix-producer-probe');
  const editor = root?.querySelector<HTMLInputElement>('[role="combobox"]');
  const affix = root?.querySelector(':scope > .ant-select-suffix');
  return {
    editor: editor ? {
      open: editor.getAttribute('aria-expanded') === 'true',
      focused: editor === document.activeElement,
      value: editor.value
    } : null,
    arrow: editor ? root?.classList.contains('ant-select-show-arrow') : null,
    affix: affix ? {
      text: affix.textContent.trim(),
      art: Array.from(affix.querySelectorAll('[data-suffix-art]'), node => node.getAttribute('data-suffix-art')),
      className: affix.classList.contains('probe-suffix-class'),
      loading: affix.classList.contains('ant-select-suffix-loading'),
      feedback: Boolean(affix.querySelector('.ant-form-item-feedback-icon'))
    } : null
  };
}
