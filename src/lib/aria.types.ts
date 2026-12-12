import type { AriaAttributes as SvelteAriaAttributes } from 'svelte/elements';

/** ARIA text fields present in React 19.2 and missing from Svelte's native HTML attributes. */
export type AriaTextAttributes = {
  'aria-braillelabel'?: string | null;
  'aria-brailleroledescription'?: string | null;
  'aria-colindextext'?: string | null;
  'aria-description'?: string | null;
  'aria-rowindextext'?: string | null;
};

/** For owners that accept ARIA fields without the full native HTML contract. */
export type AriaAttributes = SvelteAriaAttributes & AriaTextAttributes;
