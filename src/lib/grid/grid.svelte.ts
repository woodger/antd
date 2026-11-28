// Connects the public Grid hook to its owner component and the nearest global theme tokens.
import { untrack } from 'svelte';
import { useDesignTokenContext } from '../theme/theme-context.svelte';
import { createBreakpoint } from './grid-breakpoint.model.svelte.js';
import { getGridMediaQueries } from './grid.engine';
import type { GridScreenMap } from './grid.types';

/** Returns the reactive breakpoint map for the calling component. */
function useBreakpoint(): Readonly<GridScreenMap> {
  const designTokens = useDesignTokenContext();
  const breakpoint = createBreakpoint();
  const queries = $derived(designTokens.enabled
    ? getGridMediaQueries(designTokens.state.token)
    : undefined);

  // Read the lazy queries during initialization so invalid tokens also fail during SSR.
  untrack(() => queries);

  // The view keeps its identity while its keys and values follow the current media snapshot.
  const screens = new Proxy<GridScreenMap>({}, {
    get: (_target, key) => Reflect.get(breakpoint.screens, key),
    has: (_target, key) => Reflect.has(breakpoint.screens, key),
    ownKeys: () => Reflect.ownKeys(breakpoint.screens),
    getOwnPropertyDescriptor: (_target, key) =>
      Reflect.getOwnPropertyDescriptor(breakpoint.screens, key),
    set: () => false,
    deleteProperty: () => false,
    defineProperty: () => false,
    preventExtensions: () => false,
    setPrototypeOf: () => false
  });

  $effect(() => breakpoint.connect(window, queries));

  return screens;
}

export const Grid = { useBreakpoint };
