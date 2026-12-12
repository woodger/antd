// Image probing uses a separate element so checking a URL does not alter the displayed image.

// Probe the URL in the owner's document and ignore results after disposal.
export function checkImageSource(
  source: string | undefined,
  document: Document,
  onInvalid: () => void
) {
  let disposed = false;
  const probe = new document.defaultView!.Image();
  if (!source) {
    queueMicrotask(() => {
      if (!disposed)
        onInvalid();
    });
  }
  else {
    probe.onerror = () => {
      if (!disposed)
        onInvalid();
    };
    probe.src = source;
  }
  // Ignore a pending load or error after the source is replaced.
  return () => {
    disposed = true;
    probe.onerror = null;
    probe.onload = null;
  };
}
