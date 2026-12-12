<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    ConfigProvider, Table, Pagination, TableFilter, enUS, type TableChange, type TableColumn,
    type TablePaginationConfig
  } from '@woodger/antd';

  interface Row {
    key: string;
    rank: number;
    tie: number;
    group?: string;
    bucket?: string;
  }

  const initialRows: Row[] = Array.from({ length: 10 }, (_, rank) => ({
    key: 'a' + rank, rank, tie: rank % 3, group: rank % 2 ? 'old' : 'skip'
  }));
  const replacementRows: Row[] = Array.from({ length: 8 }, (_, rank) => ({
    key: 'b' + rank, rank, tie: rank % 3, bucket: rank < 6 ? 'new' : 'skip'
  }));
  const initialColumns: TableColumn<Row>[] = [
    {
      key: 'rank', title: 'Rank', dataIndex: 'rank', sortOrder: 'descend',
      sorter: { compare: (a, b) => a.rank - b.rank, multiple: 2 }
    },
    {
      key: 'tie', title: 'Tie', dataIndex: 'tie', sortOrder: 'ascend',
      sorter: { compare: (a, b) => a.tie - b.tie, multiple: 1 }
    },
    {
      key: 'group', title: 'Group', dataIndex: 'group', filteredValue: ['old'],
      filters: [{ value: 'old', text: 'Old' }], onFilter: (value, row) => row.group === value
    }
  ];
  const replacementColumns: TableColumn<Row>[] = [
    {
      key: 'rank', title: 'Rank', dataIndex: 'rank', sortOrder: 'ascend',
      sorter: (a, b) => a.rank - b.rank
    },
    {
      key: 'bucket', title: 'Bucket', dataIndex: 'bucket', filteredValue: ['new'],
      filters: [{ value: 'new', text: 'New' }], onFilter: (value, row) => row.bucket === value
    }
  ];
  const theme = { token: { motion: false } };
  let profile = $state('replace-on-size');
  let revision = $state(0);
  let current = $state(3);
  let pageSize = $state(2);
  let callbacks = $state<unknown[][]>([]);
  const stablePager = $state(createPager(0));
  const pagination = $derived(revision > 0 && profile === 'hide-pagers-on-size' ? false
    : profile === 'keep-pager-record' ? stablePager : createPager(revision));
  const rows = $derived(revision ? replacementRows : initialRows);
  const columns = $derived(revision ? replacementColumns : initialColumns);
  const handleChange = $derived(createTableCallback(revision));
  const mounted = $derived(!revision || !profile.startsWith('remove-'));

  /** Updates the owner during the active action and installs the next callback set. */
  function revise() {
    if (revision) return;
    flushSync(() => {
      if (profile === 'keep-pager-record') Object.assign(stablePager, createPager(1));
      revision = 1;
    });
  }

  /** Records which settings object and method receive a page or size request. */
  function createPager(owner: number): TablePaginationConfig {
    return {
      placement: ['topStart', 'bottomEnd'],
      defaultCurrent: 3,
      defaultPageSize: 2,
      showSizeChanger: { 'aria-label': 'Rows per page' },
      pageSizeOptions: [2, 4, 8],
      total: owner ? 6 : 5,
      disabled: owner > 0 && profile === 'disable-on-size',
      onShowSizeChange(previous, size) {
        callbacks.push(['size', owner, previous, size]);
        if (profile.endsWith('on-size') || profile === 'keep-pager-record') revise();
      },
      onChange(this: TablePaginationConfig, page, size) {
        callbacks.push(['page', owner, page, size, this?.total ?? null]);
        if (profile.endsWith('on-page')) revise();
      }
    };
  }

  /** Projects the observable event fields shared by the two public Table APIs. */
  function createTableCallback(owner: number) {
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

  /** A binding can replace or remove the table before the remaining callbacks run. */
  function acceptPage(value: number | undefined) {
    if (value === undefined) return;
    current = value;
    if (profile.endsWith('in-binding')) revise();
  }

  /** Keeps the selected size independently of the bound current page. */
  function acceptSize(value: number | undefined) {
    if (value !== undefined) pageSize = value;
  }
</script>

<section id="table-pager-owner-fixture" aria-label="Table pager owner fixture">
  <select aria-label="Pager owner action" bind:value={profile}>
    <option value="replace-on-size">Replace on size</option>
    <option value="replace-on-page">Replace on page</option>
    <option value="keep-pager-record">Update pager record</option>
    <option value="disable-on-size">Disable on size</option>
    <option value="hide-pagers-on-size">Hide pagers on size</option>
    <option value="remove-on-size">Remove on size</option>
    <option value="remove-on-page">Remove on page</option>
    <option value="replace-in-binding">Replace in page binding</option>
    <option value="remove-in-binding">Remove in page binding</option>
  </select>
  <ConfigProvider {theme} locale={enUS}>
    {#if mounted}
      <Table components={{ pagination: Pagination, filter: TableFilter }}
        {columns} dataSource={rows} {pagination} onChange={handleChange}
        bind:current={() => current, acceptPage} bind:pageSize={() => pageSize, acceptSize} />
    {/if}
  </ConfigProvider>
  <output id="pager-owner-state">{current}:{pageSize}</output>
  <output id="pager-owner-events">{JSON.stringify(callbacks)}</output>
</section>
