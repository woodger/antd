// Tracks standalone radios that share native name, form, and tree-root boundaries.
interface RadioRegistration {
  update(checked: boolean): void;
  readChecked(): boolean;
}

const radios = new Map<HTMLInputElement, RadioRegistration>();

/** Uses the same boundaries as native radio mutual exclusion. */
function sameGroup(input: HTMLInputElement, peer: HTMLInputElement): boolean {
  return Boolean(input.name)
    && input.name === peer.name
    && input.form === peer.form
    && input.getRootNode() === peer.getRootNode();
}

/** Propagates a native deselection that has no change event of its own. */
export function syncRadioPeers(input: HTMLInputElement) {
  if (!input.checked) {
    return;
  }

  for (const [peer, registration] of radios) {
    if (peer !== input && sameGroup(input, peer)) {
      registration.update(peer.checked);
    }
  }
}

/** Reapplies the registered selection after the selected radio rejected the native click. */
export function restoreRadioPeers(input: HTMLInputElement) {
  for (const [peer, registration] of radios) {
    if (peer !== input && sameGroup(input, peer) && registration.readChecked()) {
      peer.checked = true;
      return;
    }
  }
}

/** Watches peers in the same root, including radios outside the library. */
export function connectRadio(input: HTMLInputElement, registration: RadioRegistration): () => void {
  const root = input.getRootNode();

  /** Updates this radio after the browser changes the selection through a peer. */
  function handleChange(event: Event) {
    const peer = event.target;

    if (peer instanceof HTMLInputElement
      && peer !== input
      && peer.type === 'radio'
      && sameGroup(input, peer)) {
      registration.update(input.checked);
    }
  }

  radios.set(input, registration);
  root.addEventListener('change', handleChange);

  /** Removes the listener and its registration together on unmount. */
  return () => {
    root.removeEventListener('change', handleChange);
    radios.delete(input);
  };
}
