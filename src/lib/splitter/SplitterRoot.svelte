<script lang="ts">
  // Resolves panel declarations before Splitter reads default sizes and mounts panel content.
  import { createDeclarationRegistry, orderDeclarations } from '../utils/declaration-order.svelte';
  import SplitterCore from './Splitter.svelte';
  import SplitterPanelDeclarations from './SplitterPanelDeclarations.svelte';
  import type { SplitterPanelDeclaration } from './splitter-panel-context';
  import type { SplitterProps } from './splitter.types';

  let { children, items, nativeElement = $bindable(), ...props }: SplitterProps = $props();
  const declarations = createDeclarationRegistry<SplitterPanelDeclaration>();
  const orderedDeclarations = $derived(orderDeclarations([...declarations.entries]));
  const panels = $derived(items === undefined && children
    ? orderedDeclarations.map(entry => entry.panel) : items);
</script>

{#if items === undefined && children}
  <SplitterPanelDeclarations {children} add={declarations.add} observe={declarations.observe} />
{/if}<SplitterCore {...props} {children} items={panels} bind:nativeElement />
