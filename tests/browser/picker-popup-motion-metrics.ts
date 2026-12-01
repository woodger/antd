/** Reads the picker phase and its visible result through public CSS and DOM. */
export function readPickerPopupMotion() {
  const root = document.querySelector('[data-picker-motion-case]');
  const popup = document.querySelector<HTMLElement>('.motion-audit-popup');
  const css = popup && getComputedStyle(popup);
  const visible = Boolean(popup && !popup.hidden && css?.display !== 'none');
  const classes = popup ? [...popup.classList] : [];
  const phases = popup && classes.filter(name =>
    /-(?:appear|enter|leave)(?:-(?:prepare|start|active))?$/.test(name)
  ).sort();
  const placement = classes.find(name => name.includes('-dropdown-placement-'));
  const container = popup?.querySelector<HTMLElement>('[class*="-panel-container"]');
  const draft = popup?.querySelector<HTMLInputElement>('[data-motion-draft]');
  const editor = root?.querySelector<HTMLInputElement>('.motion-anchor input');
  const requests = root?.querySelector('output');

  return {
    phases,
    visible,
    placement: placement?.split('-dropdown-placement-')[1] ?? null,
    position: css?.position ?? null,
    top: visible ? popup?.style.top ?? null : null,
    opacity: visible && css ? Math.round(Number(css.opacity) * 1000) / 1000 : null,
    scaleY: visible && popup?.offsetHeight
      ? Math.round(popup.getBoundingClientRect().height / popup.offsetHeight * 1000) / 1000 : null,
    effects: popup?.getAnimations().map(effect => ({
      kind: effect.constructor.name,
      name: effect instanceof CSSAnimation ? effect.animationName : null,
      property: effect instanceof CSSTransition ? effect.transitionProperty : null,
      duration: effect.effect?.getComputedTiming().duration ?? null
    })) ?? [],
    panelPointerEvents: container ? getComputedStyle(container).pointerEvents : null,
    inert: popup?.inert ?? null,
    editor: editor ? {
      focused: document.activeElement === editor,
      value: editor.value,
      selection: [editor.selectionStart, editor.selectionEnd],
      expanded: editor.getAttribute('aria-expanded')
    } : null,
    draft: draft ? { value: draft.value, selection: [draft.selectionStart, draft.selectionEnd] } : null,
    requests: requests ? JSON.parse(requests.textContent ?? '[]') as boolean[] : [],
    leaks: root?.querySelectorAll('[transitionname]').length ?? 0
  };
}
