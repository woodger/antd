// Each update reuses the control. Only the last step removes the provider description.
export const closeProvider = {
  closable: {
    role: 'button',
    'aria-label': 'Dismiss',
    'aria-description': 'Keeps the draft',
    'aria-braillelabel': 'Dismiss',
    'aria-brailleroledescription': 'Button'
  }
} as const;

export const closeDescriptionCases = [
  { provider: closeProvider, closable: true },
  { provider: closeProvider, closable: { 'aria-description': 'Keeps the local draft' } },
  { provider: closeProvider, closable: { 'aria-describedby': 'close-hint' } },
  { provider: undefined, closable: true }
] as const;
