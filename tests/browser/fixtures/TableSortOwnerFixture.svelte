<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    ConfigProvider, enUS, Table, Pagination, TableFilter, type TableChange, type TableColumn,
    type TableSorter, type TableSorterTooltipProps
  } from '@woodger/antd';
  import source from '../../reference/ant-design-table-sort-owner-reference.json'
    with { type: 'json' };

  interface Row {
    key: string;
    rank: number;
    team?: string;
    bucket?: string;
  }

  type SortChange = Pick<TableChange<Row>, 'action' | 'pagination' | 'filters'> & {
    owner: number;
    sorts: TableSorter[];
    records: string[];
  };
  type TooltipChange = { owner: number; action: 'tooltip'; open: boolean };

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile') ?? 'accept-order';
  const scenario = source.cases.find(entry => entry.profile === profile);
  const theme = { token: { motion: false } };
  const changesOwner = [
    'replace-owner', 'remove-owner', 'drop-notification', 'install-notification'
  ].includes(profile);
  const removesTable = profile === 'remove-owner' || profile === 'tooltip-remove';
  let owner = $state(0);
  let sorter = $state.raw<TableSorter | null>(scenario?.initialOrder === 'descend'
    ? { columnKey: 'rank', order: 'descend' } : null);
  let callbacks = $state<(SortChange | TooltipChange)[]>([]);
  const columns = $derived(getColumns(owner));
  const rows = $derived(owner ? source.replacementData : source.initialData);
  const mounted = $derived(!owner || !removesTable);
  const pagination = $derived({
    current: 2, pageSize: owner ? 1 : 2, total: owner ? 4 : 5, showSizeChanger: false
  });
  const onChange = $derived((!owner && profile === 'install-notification')
    || (owner && profile === 'drop-notification') ? undefined : getNotification(owner));
  const showSorterTooltip: false | TableSorterTooltipProps = $derived(
    !owner && profile.startsWith('tooltip-')
      ? { trigger: 'click', onOpenChange: changeTooltip } : false
  );

  /** Changes the comparator and filter key when the receiving owner is replaced. */
  function getColumns(owner: number): TableColumn<Row>[] {
    const filterKey = owner ? 'bucket' : 'team';
    const filterValue = owner ? 'new' : 'keep';
    return [{
      key: 'rank', title: 'Rank', dataIndex: 'rank',
      sorter: owner ? (left, right) => right.rank - left.rank
        : (left, right) => left.rank - right.rank
    }, {
      key: filterKey,
      title: owner ? 'Bucket' : 'Team',
      dataIndex: filterKey,
      filters: [{ text: filterValue, value: filterValue }],
      filteredValue: [filterValue],
      onFilter: (value, row) => row[filterKey] === value
    }];
  }

  /** Allows the setter to reject, normalize, or replace the owner during a sort request. */
  function acceptOrder(next: TableSorter | null | undefined) {
    if (profile.startsWith('reject-')) {
      return;
    }
    if (profile === 'normalize-order' && next) {
      next.order = 'descend';
    }

    flushSync(() => {
      sorter = next ?? null;
      if (changesOwner) {
        owner = 1;
      }
    });
  }

  /** Changes the owner during the tooltip callback that precedes the sort binding. */
  function changeTooltip(open: boolean) {
    callbacks.push({ owner, action: 'tooltip', open });
    if (open) {
      flushSync(() => { owner = 1; });
    }
  }

  /** Records the common event fields and the owner that received them. */
  function getNotification(owner: number) {
    return (event: TableChange<Row>) => {
      const { action, pagination, filters, sorters, sorter, currentDataSource } = event;
      callbacks.push({
        owner, action, pagination, filters,
        sorts: sorters ?? (sorter ? [sorter] : []),
        records: currentDataSource.map(record => record.key)
      });
    };
  }
</script>

<section id="table-sort-owner-fixture" aria-label="Table sort owner fixture">
  <ConfigProvider {theme} locale={enUS}>
    {#if mounted}
      <Table components={{ pagination: Pagination, filter: TableFilter }}
        {columns} dataSource={rows} {pagination} {onChange} {showSorterTooltip}
        bind:sorter={() => sorter, acceptOrder} />
    {/if}
  </ConfigProvider>
  <output id="sort-owner-order">{sorter?.order ?? 'none'}</output>
  <output id="sort-owner-events">{JSON.stringify(callbacks)}</output>
</section>
