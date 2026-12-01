<script lang="ts" generics="Row extends object = Record<string, unknown>">
  import { onDestroy } from 'svelte';
  import type { TableColumnGroupProps } from './table.types';
  import {
    provideTableColumnScope,
    useTableColumnScope,
    type TableColumnDeclaration
  } from './table-column-declarations.svelte';

  let { children, ...props }: TableColumnGroupProps<Row> = $props();
  let marker = $state<HTMLTemplateElement>();
  const definition = $derived({ ...props });
  const scope = useTableColumnScope();

  if (scope) {
    const group: TableColumnDeclaration = {
      group: true,
      parent: scope.parent,
      get definition() { return definition; },
      get marker() { return marker; }
    };

    onDestroy(scope.add(group));
    provideTableColumnScope({ add: scope.add, parent: group });
  }
</script>

{#if scope}
  <template bind:this={marker}></template>
  {@render children()}
{/if}
