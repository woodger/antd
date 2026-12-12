<script lang="ts">
  import { untrack } from 'svelte';
  import {
    Table, TableFilter, TableColumn, TableColumnGroup, type TableChange, type TableColumnInput,
    type TableSorter
  } from '@woodger/antd';

  type Mode = 'children' | 'explicit' | 'empty';
  interface Row {
    key: string;
    name: string;
    score: number;
    region: string;
    stage: string;
    unit: string;
    children?: Row[];
  }

  const Column = TableColumn<Row>;
  const ColumnGroup = TableColumnGroup<Row>;
  const data: Row[] = [
    { key: 'i', name: 'Ivo', score: 9, region: 'West', stage: 'Ready', unit: 'Teams' },
    { key: 'a', name: 'Ada', score: 3, region: 'East', stage: 'Ready', unit: 'Labs' },
    { key: 'b', name: 'Bea', score: 12, region: 'North', stage: 'Draft', unit: 'Labs' }
  ];
  const override: readonly TableColumnInput<Row>[] = [
    { key: 'override', dataIndex: 'region', title: 'Override' }
  ];
  const empty: readonly TableColumnInput<Row>[] = [];
  const filterOptions = [
    { text: 'Ready', value: 'Ready' }, { text: 'Draft', value: 'Draft' }
  ];
  let {
    initialMode = 'children',
    editor = false,
    tree = false
  }: { initialMode?: Mode; editor?: boolean; tree?: boolean; } = $props();
  let mode = $state(untrack(() => initialMode));
  let reordered = $state(false);
  let extra = $state(false);
  let nativeElement = $state<HTMLDivElement>();
  let sorter = $state<TableSorter | null>();
  let events = $state<{
    action: string; columnKey: string | null; order: string | null; rows: string[];
  }[]>([]);
  const columns = $derived(mode === 'explicit' ? override : mode === 'empty' ? empty : undefined);
  const outer = $derived(reordered ? ['stage', 'details', 'name'] : ['name', 'details', 'stage']);
  const inner = $derived(reordered
    ? ['region', ...(extra ? ['unit'] : []), 'score'] : ['score', 'region']);
  const dataSource = $derived(tree ? [{
    ...data[0],
    children: [{ key: 'c', name: 'Kim', score: 1, region: 'West', stage: 'Ready', unit: 'Teams' }]
  }, ...data.slice(1)] : data);

  function change(event: TableChange<Row>) {
    events.push({
      action: event.action,
      columnKey: event.sorter?.columnKey ?? null,
      order: event.sorter?.order ?? null,
      rows: event.currentDataSource.map(row => row.key)
    });
  }
</script>

{#snippet score(row: Row)}
  #{row.score}
{/snippet}

{#snippet nameEditor(row: Row)}
  <input aria-label={`Draft ${row.key}`} defaultValue={row.name} />
{/snippet}

<section id="table-column-declarations-fixture">
  <button type="button" onclick={() => { reordered = true; }}>Reorder</button>
  <button type="button" onclick={() => { extra = !extra; }}>Toggle group column</button>
  <button type="button" onclick={() => { mode = 'explicit'; }}>Use columns</button>
  <button type="button" onclick={() => { mode = 'children'; }}>Use declarations</button>
  <div data-testid="declarative-table">
    <Table
      components={{ filter: TableFilter }}
      {columns}
      {dataSource}
      pagination={false}
      showSorterTooltip={false}
      virtual={tree}
      scroll={tree ? { x: 640, y: 220 } : undefined}
      expandable={tree ? { defaultExpandAllRows: true } : undefined}
      classNames={({ props }) => ({ root: `table-input-columns-${props.columns.length}` })}
      bind:nativeElement
      bind:sorter
      onChange={change}
    >
      {#each outer as id (id)}
        {#if id === 'name'}
          <Column key="name" dataIndex="name" title="Name" render={editor ? nameEditor : undefined} />
        {:else if id === 'stage'}
          <Column
            key="stage"
            dataIndex="stage"
            title="Stage"
            filters={filterOptions}
            defaultFilteredValue={['Ready']}
            onFilter={(value, row) => row.stage === value}
          />
        {:else}
          <ColumnGroup key="details" title="Details">
            {#each inner as field (field)}
              {#if field === 'score'}
                <Column
                  key="score"
                  dataIndex="score"
                  title="Score"
                  defaultSortOrder="ascend"
                  sorter={(left, right) => left.score - right.score}
                  render={score}
                />
              {:else if field === 'region'}
                <Column key="region" dataIndex="region" title={reordered ? 'Territory' : 'Region'} />
              {:else}
                <Column key="unit" dataIndex="unit" title="Unit" />
              {/if}
            {/each}
          </ColumnGroup>
        {/if}
      {/each}
    </Table>
  </div>
  <output data-testid="declared-sorter">{sorter?.order ?? 'none'}</output>
  <output data-testid="declared-table-ref">{nativeElement?.dataset.antTablePart ?? ''}</output>
  <output data-testid="declared-table-events">{JSON.stringify(events)}</output>
</section>
