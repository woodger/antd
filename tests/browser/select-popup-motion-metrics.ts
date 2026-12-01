/** Reads visible phases and WAAPI effects through the same DOM contract in both ports. */
export function readSelectPopupMotion(owner: 'select' | 'cascader') {
  const root = document.querySelector(`[data-${owner}-motion-case]`);
  const editor = root?.querySelector<HTMLInputElement>('input[role="combobox"]');
  const popup = document.querySelector<HTMLElement>('.motion-audit-popup');
  const css = popup && getComputedStyle(popup);
  const visible = Boolean(popup && !popup.hidden && css?.display !== 'none');
  const draft = popup?.querySelector<HTMLInputElement>('[data-motion-draft]');
  const phases = popup && [...popup.classList].filter(name =>
    /-(?:appear|enter|leave)(?:-(?:prepare|start|active))?$/.test(name)
  ).sort();
  const opacity = visible && css ? Math.round(Number(css.opacity) * 1000) / 1000 : null;
  const scaleY = visible && popup && popup.offsetHeight
    ? Math.round(popup.getBoundingClientRect().height / popup.offsetHeight * 1000) / 1000
    : null;
  const effects = popup?.getAnimations().map(effect => ({
    kind: effect.constructor.name,
    name: effect instanceof CSSAnimation ? effect.animationName : null,
    property: effect instanceof CSSTransition ? effect.transitionProperty : null,
    duration: effect.effect?.getComputedTiming().duration ?? null
  })) ?? [];

  return {
    phases,
    visible,
    pointerEvents: css?.pointerEvents ?? null,
    opacity,
    scaleY,
    effects,
    editorFocused: Boolean(editor && document.activeElement === editor),
    expanded: editor?.getAttribute('aria-expanded') ?? null,
    draft: draft && { value: draft.value, selection: [draft.selectionStart, draft.selectionEnd] },
    leaks: Array.from(root?.querySelectorAll('[animation],[transitionname]') ?? [], node =>
      [node.getAttribute('animation'), node.getAttribute('transitionname')]
    )
  };
}

/** Reads the query, live selection, and owner requests without relying on motion classes. */
export function readSelectMotionInput() {
  const root = document.querySelector('[data-select-motion-case]');
  const editor = root?.querySelector<HTMLInputElement>('input[role="combobox"]');
  const requests = root?.querySelector('output');
  return {
    value: editor?.value ?? null,
    selection: editor ? [editor.selectionStart, editor.selectionEnd] : null,
    requests: requests ? JSON.parse(requests.textContent ?? '[]') as boolean[] : []
  };
}
