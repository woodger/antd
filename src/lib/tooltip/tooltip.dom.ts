/** Leaves a built-in prompt in the top layer of an open native dialogue. */
export function defaultTooltipContainer(anchor: HTMLElement) {
  return anchor.closest<HTMLDialogElement>('dialog:modal') ?? anchor.ownerDocument.body;
}

/** Adds open classes without replacing caller class; cleanup removes only its own tokens. */
export function connectTooltipOpenClass(element: Element, className: string): () => void {
  const hadClass = element.hasAttribute('class');
  const requested = className.split(/\s+/).filter(Boolean);
  const owned = new Set<string>();

  // Reapply requested tokens without removing caller-owned entries.
  function merge() {
    for (const token of requested) {
      if (!element.classList.contains(token)) {
        owned.add(token);
        element.classList.add(token);
      }
    }
  }

  merge();
  const observer = new MutationObserver(merge);
  observer.observe(element, { attributes: true, attributeFilter: ['class'] });

  // Disconnect the observer before dropping tokens added by this connection.
  return () => {
    observer.disconnect();
    for (const token of owned) element.classList.remove(token);
    if (!hadClass && !element.getAttribute('class')) element.removeAttribute('class');
  };
}

// Maintain the tooltip ID alongside the trigger's existing description references.
export function connectTooltipDescription(element: Element, id: string): () => void {
  // ARIA stores IDREF tokens; gaps in caller id must not loop observer.
  const requested = id.split(/\s+/).filter(Boolean);
  const owned = new Set<string>();

  // Reconcile the tooltip ID with descriptions supplied by other owners.
  function merge() {
    const tokens = (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);

    let changed = false;

    for (const token of requested) {
      if (!tokens.includes(token)) {
        owned.add(token);
        tokens.push(token);
        changed = true;
      }
    }
    if (changed) element.setAttribute('aria-describedby', tokens.join(' '));
  }

  merge();
  const observer = new MutationObserver(merge);
  observer.observe(element, { attributes: true, attributeFilter: ['aria-describedby'] });

  // Remove only the description tokens added by this tooltip.
  return () => {
    observer.disconnect();
    if (!owned.size) {
      return;
    }

    const tokens = (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(
      (token) => token && !owned.has(token)
    );

    if (tokens.length) {
      element.setAttribute('aria-describedby', tokens.join(' '));
    }
    else {
      element.removeAttribute('aria-describedby');
    }
  };
}
