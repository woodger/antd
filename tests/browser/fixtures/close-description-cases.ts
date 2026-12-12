// Each update reuses the control while the provider, label and description change.
export const closeProvider = {
  closable: {
    role: 'button',
    'aria-label': 'Dismiss',
    'aria-description': 'Keeps the draft',
    'aria-braillelabel': 'Dismiss',
    'aria-brailleroledescription': 'Button'
  }
} as const;

const french = { global: { close: 'Fermer' } };

export const closeDescriptionCases = [
  { provider: closeProvider, closable: true },
  { provider: closeProvider, closable: { 'aria-description': 'Keeps the local draft' } },
  { provider: closeProvider, closable: { 'aria-describedby': 'close-hint' } },
  { provider: undefined, closable: true },
  { provider: undefined, closable: true, locale: french },
  { provider: undefined, closable: { 'aria-label': 'Dismiss draft' }, locale: french },
  { provider: undefined, closable: true, locale: { global: { close: 'Schließen' } } },
  { provider: undefined, closable: true }
] as const;
