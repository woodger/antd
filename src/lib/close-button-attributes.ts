// Close controls share ARIA fields. Each component decides whether to forward data attributes.
import type { AriaAttributes, HTMLAttributes } from 'svelte/elements';

/** Includes the ARIA fields supported by React 19.2 that Svelte's AriaAttributes omits. */
export interface CloseButtonAria extends AriaAttributes {
  role?: HTMLAttributes<HTMLButtonElement>['role'];
  'aria-braillelabel'?: string | null;
  'aria-brailleroledescription'?: string | null;
  'aria-colindextext'?: string | null;
  'aria-description'?: string | null;
  'aria-rowindextext'?: string | null;
}

type CloseAttributeName = 'role' | `aria-${string}` | `data-${string}`;
type CloseButtonAttributes<Options> = {
  [Name in keyof Options as Name extends CloseAttributeName ? Name : never]?: Options[Name];
};

/** Forwards the close button's role and ARIA attributes. Alert and Tour also accept data attributes. */
export function pickCloseButtonAttributes<Options extends object>(
  options: Options | null | undefined,
  scope: 'aria' | 'aria-data' = 'aria-data'
): CloseButtonAttributes<Options> {
  const entries: [string, unknown][] = Object.entries(options ?? {});
  const attributes = entries.filter(([name]) =>
    name === 'role' || name.startsWith('aria-') || (scope === 'aria-data' && name.startsWith('data-'))
  );

  // The filter retains the original keys and values. Object.entries erases their types.
  return Object.fromEntries(attributes) as CloseButtonAttributes<Options>;
}
