/** Recognizes the macOS control-key shortcuts handled by the rc-select option list. */
export function selectPlatformKeyOffset(event: KeyboardEvent): -1 | 0 | 1 {
  const keyCode = event.which;
  if (!event.ctrlKey || (keyCode !== 78 && keyCode !== 80)) {
    return 0;
  }

  // Match rc-select's platform test and its key codes when modifiers change event.key.
  if (!/(mac\sos|macintosh)/i.test(navigator.appVersion)) {
    return 0;
  }

  return keyCode === 78 ? 1 : -1;
}
