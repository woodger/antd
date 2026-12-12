// Close controls share ARIA fields. Each component decides whether to forward data attributes.
import type { HTMLAttributes } from 'svelte/elements';
import type { AriaAttributes } from './aria.types';

/** Attributes applied to the button independently of its parent and icon. */
export interface CloseButtonAria extends AriaAttributes {
  role?: HTMLAttributes<HTMLButtonElement>['role'];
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
