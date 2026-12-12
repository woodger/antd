<script lang="ts">
  import {
    ConfigProvider, enUS, Table, TableFilter, type TableChange, type TableColumn,
    type TableColumnTitleProps, type TableFilterDropdownProps
  } from '@woodger/antd';
  import { headingProducerRows, type HeadingProducerRow } from '../table-heading-render-producer-driver';

  const theme = { token: { motion: false } };
  let events = $state<unknown[][]>([]);
  let panel: TableFilterDropdownProps | undefined;

  /** Shows the applied state. Draft edits are observable separately in the panel. */
  function headingState({ sortColumns, filters }: TableColumnTitleProps<HeadingProducerRow>) {
    const order = sortColumns.find(({ column }) => column.key === 'score')?.order;
    return `${order ?? '-'}/${filters.score?.join(',') || '-'}`;
  }

  /** Records the action with the rows and state delivered to the Table owner. */
  function record({ action, sorter, filters, currentDataSource }: TableChange<HeadingProducerRow>) {
    events.push([action, sorter?.order ?? null, filters?.score ?? [],
      currentDataSource.map(row => row.key)]);
  }

  const columns = [{
    key: 'group',
    title: { render: info => `Group ${headingState(info)}` },
    onHeaderCell: () => ({ id: 'producer-group-heading' }),
    children: [{
      key: 'score',
      dataIndex: 'score',
      title: {
        render(info) {
          const state = headingState(info);
          if (info.sortColumns.some(({ order }) => order === 'descend')) {
            return `Score ${state}`;
          }
          return [label, [' ', state, draft, false]];
        }
      },
      onHeaderCell: () => ({ id: 'producer-score-heading' }),
      sorter: (left, right) => left.score - right.score,
      sortIcon: {
        render({ sortOrder }) {
          if (sortOrder === 'descend') return null;
          return sortOrder === 'ascend' ? [up, ['1', false]] : 0;
        }
      },
      filters: [{ text: 'High', value: 'high' }, { text: 'Low', value: 'low' }],
      onFilter: (key, row) => key === (row.score >= 5 ? 'high' : 'low'),
      filterIcon: { render: active => active ? [activeIcon, ['', true]] : 0 },
      filterDropdown: {
        render(info) {
          // Each action reads the current panel state while the authored controls keep their identity.
          panel = info;
          const state = [info.prefixCls, info.selectedKeys.join(',') || '-',
            info.filters?.length, Number(info.visible)].join('/');
          return [controls, [' ', state, false]];
        }
      },
      filterDropdownProps: {
        onOpenChange: open => events.push(['open', open]),
        popupRender: { render: origin => [popupLabel, [origin, false]] }
      },
      ellipsis: true
    }, {
      key: 'zero',
      title: { render: () => 0 },
      onHeaderCell: () => ({ id: 'producer-zero-heading' }),
      ellipsis: true
    }]
  }] satisfies TableColumn<HeadingProducerRow>[];
</script>

{#snippet label()}<strong data-produced-heading-label>Score</strong>{/snippet}
{#snippet draft()}<input aria-label="Heading draft" />{/snippet}
{#snippet up()}<strong>Up</strong>{/snippet}
{#snippet activeIcon()}<strong>Active</strong>{/snippet}
{#snippet popupLabel()}<strong data-produced-popup-label>Score options</strong>{/snippet}
{#snippet controls()}
  <button type="button" onclick={() => panel?.setSelectedKeys(['high'])}>Choose high</button>
  <button type="button" onclick={() => panel?.setSelectedKeys(['low'])}>Choose low</button>
  <button type="button" onclick={() => panel?.confirm({ closeDropdown: false })}>Apply here</button>
  <button type="button" onclick={() => panel?.close()}>Discard draft</button>
  <button type="button" onclick={() => panel?.clearFilters({ confirm: true, closeDropdown: true })}>
    Clear filter
  </button>
{/snippet}

<section id="table-heading-render-producer">
  <ConfigProvider locale={enUS} {theme}>
    <Table components={{ filter: TableFilter }}
      {columns} dataSource={headingProducerRows} onChange={record}
      pagination={false} showSorterTooltip={false} />
  </ConfigProvider>
  <output data-heading-producer-events>{JSON.stringify(events)}</output>
</section>
