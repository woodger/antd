<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    ConfigProvider, enUS, Table, Pagination, TableFilter, type TableChange, type TableColumn,
    type TableFilterDropdownProps, type TableFilters, type TablePaginationConfig
  } from '@woodger/antd';

  interface Row {
    key: string;
    rank: number;
    score?: string;
    group?: string;
    bucket?: string;
  }

  const profile = new URLSearchParams(globalThis.location?.search).get('profile') ?? 'replace-on-page';
  const initialRows: Row[] = Array.from({ length: 12 }, (_, rank) => ({
    key: 'a' + rank, rank, score: rank % 2 ? 'odd' : 'even', group: rank % 3 ? 'keep' : 'skip'
  }));
  const replacementRows: Row[] = Array.from({ length: 8 }, (_, rank) => ({
    key: 'b' + rank, rank, bucket: rank < 6 ? 'new' : 'archive'
  }));
  const filtersAreBound = profile.endsWith('-in-filters') || profile === 'reject-filter-binding';
  let boundFilters = $state.raw<TableFilters | undefined>(filtersAreBound
    ? { score: ['even'], group: ['keep'] } : undefined);
  let current = $state(2);
  let revision = $state(0);
  let callbacks = $state<unknown[][]>([]);
  const stablePager = $state(getPager(0));
  const theme = { token: { motion: false } };
  const pagination = $derived(profile === 'mutate-pager-on-close' ? stablePager : getPager(revision));
  const columns = $derived(getColumns(revision));
  const rows = $derived(revision ? replacementRows : initialRows);
  const mounted = $derived(!revision || !profile.includes('remove-'));
  const onChange = $derived((!revision && profile === 'attach-table-change')
    || (revision && profile === 'drop-table-change') ? undefined : getTableCallback(revision));

  /** Installs a new data and callback owner inside the active filter action. */
  function revise() {
    if (revision) return;
    flushSync(() => {
      if (profile === 'mutate-pager-on-close') Object.assign(stablePager, getPager(1));
      revision = 1;
    });
  }

  /** Verifies the receiver and owner of the pager callback separately from its arguments. */
  function getPager(owner: number): TablePaginationConfig {
    return {
      placement: ['topStart', 'bottomEnd'], defaultCurrent: 2,
      pageSize: owner ? 3 : 2, total: owner ? 6 : 4, showSizeChanger: false,
      onChange(this: TablePaginationConfig, page, size) {
        callbacks.push(['page', owner, page, size, this?.total ?? null]);
        if (profile.endsWith('on-page') || profile.endsWith('table-change')) revise();
      }
    };
  }

  /** Gives the two owners different filter keys and sort directions. */
  function getColumns(owner: number): TableColumn<Row>[] {
    const rank: TableColumn<Row> = {
      key: 'rank', title: 'Rank', dataIndex: 'rank', sortOrder: owner ? 'ascend' : 'descend',
      sorter: (a, b) => a.rank - b.rank
    };
    const filterDropdownProps = { onOpenChange(open: boolean) {
      if (open) return;
      callbacks.push(['close', owner]);
      if (profile.endsWith('on-close')) revise();
    } };
    if (owner) {
      return [rank, {
        key: 'bucket', title: 'Bucket', dataIndex: 'bucket', filteredValue: ['new'],
        filterMultiple: false, filters: [{ text: 'New', value: 'new' },
          { text: 'Archive', value: 'archive' }], onFilter: (value, row) => row.bucket === value,
        filterDropdownProps
      }];
    }

    const useColumnControl = profile !== 'reject-filter-binding';
    return [rank, {
      key: 'score', title: 'Score', dataIndex: 'score',
      filteredValue: useColumnControl ? ['even'] : undefined,
      filterMultiple: false, filters: [{ text: 'Even', value: 'even' }, { text: 'Odd', value: 'odd' }],
      onFilter: (value, row) => row.score === value, filterDropdownProps,
      filterDropdown: profile.startsWith('clear-') ? clearPanel : undefined
    }, {
      key: 'group', title: 'Group', dataIndex: 'group',
      filteredValue: useColumnControl ? ['keep'] : undefined,
      filters: [{ text: 'Keep', value: 'keep' }], onFilter: (value, row) => row.group === value
    }];
  }

  /** Projects the common event fields from the two public APIs. */
  function getTableCallback(owner: number) {
    return (event: TableChange<Row>) => {
      const { action, pagination, filters, sorters, sorter, currentDataSource } = event;
      const sorts = sorters ?? (sorter ? [sorter] : []);
      callbacks.push([
        'table', owner, action, pagination.current, pagination.pageSize, pagination.total,
        filters, sorts.map(({ columnKey, order }) => [columnKey, order]),
        currentDataSource.map(({ key }) => key)
      ]);
    };
  }

  /** Exercises rejection, replacement, or removal while receiving a filter request. */
  function acceptFilters(value: TableFilters | undefined) {
    if (!filtersAreBound || profile === 'reject-filter-binding') return;
    boundFilters = value;
    revise();
  }

  /** Can detach the table while the page-reset binding is still running. */
  function acceptPage(value: number | undefined) {
    if (value === undefined) return;
    current = value;
    if (profile === 'remove-in-current') revise();
  }
</script>

{#snippet clearPanel(info: TableFilterDropdownProps)}
  <button type="button" onclick={() => info.clearFilters({ confirm: true, closeDropdown: true })}>
    Clear and close
  </button>
{/snippet}

<section id="table-filter-owner-fixture" aria-label="Table filter owner fixture">
  <ConfigProvider {theme} locale={enUS}>
    {#if mounted}
      <Table components={{ pagination: Pagination, filter: TableFilter }}
        {columns} dataSource={rows} {pagination} {onChange}
        bind:filters={() => boundFilters, acceptFilters} bind:current={() => current, acceptPage} />
    {/if}
  </ConfigProvider>
  <output id="filter-owner-state">{current}:{JSON.stringify(boundFilters ?? null)}</output>
  <output id="filter-owner-events">{JSON.stringify(callbacks)}</output>
</section>
