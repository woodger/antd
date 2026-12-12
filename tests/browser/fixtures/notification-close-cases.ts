// Each step updates one open notice. The close control must drop the preceding step's attributes.
export const notificationCloseCases = [
  { title: 'Inherited', closable: null },
  { title: 'First translation', closable: null, locale: { global: { close: 'Fermer' } } },
  { title: 'Second translation', closable: null, locale: { global: { close: 'Schließen' } } },
  {
    title: 'Export ready',
    closable: {
      role: 'button',
      'aria-label': 'Dismiss export',
      'aria-description': 'Leaves the report available',
      'aria-controls': 'report',
      'aria-disabled': false,
      closeIcon: 'Dismiss'
    }
  },
  {
    title: 'Saved',
    closable: { 'aria-label': 'Dismiss confirmation', 'aria-keyshortcuts': 'Enter' }
  }
] as const;

/** Reads public attributes on the button independently of its decorative icon markup. */
export function readNotificationClose(button: Element) {
  const attributes = Array.from(button.attributes)
    .filter(({ name }) => name === 'role' || name.startsWith('aria-'))
    .map(({ name, value }) => [name, value]);
  return {
    text: button.textContent,
    attributes: Object.fromEntries(attributes),
    focused: button.ownerDocument.activeElement === button
  };
}
