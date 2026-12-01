<script lang="ts" generics="Row extends object">
  // Resolves column declarations before the core reads column defaults or data. The core stays
  // mounted when the owner switches between a columns array and a declaration snippet.
  import TableCore from './Table.svelte';
  import TableColumnDeclarations from './TableColumnDeclarations.svelte';
  import { createTableColumnDeclarations } from './table-column-declarations.svelte';
  import type { TableComponentProps, TableProvidedValues, TableScrollConfig } from './table.types';

  let {
    columns,
    children,
    sorter = $bindable(),
    filters = $bindable(),
    filters: externalFilters,
    current = $bindable(),
    current: externalCurrent,
    pageSize = $bindable(),
    pageSize: externalPageSize,
    selectedRowKeys = $bindable(),
    nativeElement = $bindable(),
    ...props
  }: TableComponentProps<Row> = $props();

  const declarations = createTableColumnDeclarations<Row>();
  const columnInputs = $derived(columns ?? declarations.columns);
  let table = $state<TableCore<Row>>();

  // Forwarding a binding gives the core a value even when the wrapper owns it locally.
  // The original props still determine whether nested pagination and column filters control it.
  const providedValues: TableProvidedValues = {
    get filters() { return externalFilters; },
    get current() { return externalCurrent; },
    get pageSize() { return externalPageSize; }
  };

  export function scrollTo(target: TableScrollConfig): void {
    table?.scrollTo(target);
  }
</script>

<!-- Adjacent blocks keep Svelte from emitting a text node before the table. -->
{#if columns == null && children}
  <TableColumnDeclarations {children} add={declarations.add} observe={declarations.observe} />
{/if}<TableCore
  {...props}
  columns={columnInputs}
  {providedValues}
  bind:this={table}
  bind:sorter
  bind:filters
  bind:current
  bind:pageSize
  bind:selectedRowKeys
  bind:nativeElement
/>
