// Compare control accessibility state, status colors and validation messages.
export function formStatusMetrics() {
  // Capture the field state for one named example.
  function capture(kind: string) {
    const item = document.querySelector(`.capture-${kind}`)!;
    const input = item.querySelector('input')!;
    const control = kind === 'input' ? input : item.querySelector('.ant-select')!;
    const css = getComputedStyle(control);

    return {
      root: ['has-error', 'has-warning', 'has-success', 'is-validating'].filter(status =>
        item.classList.contains(`ant-form-item-${status}`)),
      control: ['error', 'warning', 'success', 'validating'].filter(status =>
        control.classList.contains(`ant-${kind}-status-${status}`)),
      ariaInvalid: input.getAttribute('aria-invalid'),
      color: css.borderTopColor,
      messages: [...item.querySelectorAll(
        '.ant-form-item-explain-error,.ant-form-item-explain-warning'
      )].map(node => node.textContent)
    };
  }

  return { input: capture('input'), select: capture('select') };
}

/** Reads every visual status class so stale classes are visible after updates. */
export function directControlStatusClasses(prefixes: Record<string, string>) {
  const classes: Record<string, string[]> = {};
  for (const [name, prefix] of Object.entries(prefixes)) {
    const root = document.querySelector(`.status-control-${name} .${prefix}`);
    if (!root) {
      throw new Error(`Missing ${name} status control`);
    }

    const statusPrefix = `${prefix}-status-`;
    classes[name] = [...root.classList].filter(className => className.startsWith(statusPrefix));
  }
  return classes;
}
