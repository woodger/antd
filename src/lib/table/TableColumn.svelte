<script lang="ts" generics="Row extends object = Record<string, unknown>">
  import { onDestroy } from 'svelte';
  import type { TableColumnDeclarationProps } from './table.types';
  import { useTableColumnScope } from './table-column-declarations.svelte';

  let props: TableColumnDeclarationProps<Row> = $props();
  let marker = $state<HTMLTemplateElement>();
  const definition = $derived({ ...props });
  const scope = useTableColumnScope();

  if (scope) {
    onDestroy(scope.add({
      parent: scope.parent,
      get definition() { return definition; },
      get marker() { return marker; }
    }));
  }
</script>

{#if scope}<template bind:this={marker}></template>{/if}
