// Binds a panel declaration to the Splitter that reads it.
import { getContext, setContext } from 'svelte';
import type { DeclarationMarker } from '../utils/declaration-order.svelte';
import type { SplitterPanelProps } from './splitter.types';

export interface SplitterPanelDeclaration extends DeclarationMarker {
  readonly panel: SplitterPanelProps;
}

export type RegisterSplitterPanel = (entry: SplitterPanelDeclaration) => () => void;

const panelScope = Symbol('ant-splitter-panel');

/** Opens the registration scope for the owner's declaration snippet. */
export function provideSplitterPanelScope(add: RegisterSplitterPanel) {
  setContext(panelScope, add);
}

/** Finds the active registration scope for a child declaration. */
export function useSplitterPanelScope(): RegisterSplitterPanel | undefined {
  return getContext(panelScope);
}
