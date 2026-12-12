<script lang="ts">
  import {
    ConfigProvider, Table, TableFilter, TableSelectionMenu, enUS, type TableColumn
  } from '@woodger/antd';
  import {
    tableIconFilters, tableIconProfiles, tableIconRows, tableIconTheme
  } from '../table/table-icon-prefix-driver';

  type Row = typeof tableIconRows[number];
  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = tableIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? tableIconProfiles[0];
  const csp = { nonce: 'table-icon-nonce' };
  const selection = { selections: true };
  const nameColumn: TableColumn<Row> = {
    key: 'name', title: 'Name', dataIndex: 'name', sorter: (a, b) => a.name.localeCompare(b.name),
    filters: tableIconFilters, filterSearch: true, onFilter: (value, row) => row.key === value
  };
  let iconPrefix = $state('glyph');
  let events = $state<string[]>([]);
  let portal = $state<HTMLDivElement>();

  /** Keeps the popup outside the provider's DOM so its styles must follow context. */
  function getPopupContainer() {
    return portal ?? document.body;
  }
</script>

{#snippet sortIcon()}<span data-authored-icon="sort" class="own-sort">+</span>{/snippet}
{#snippet filterIcon()}<span data-authored-icon="filter" class="own-filter">+</span>{/snippet}

{#snippet field(name: string, primary = false)}
  {@const prefixCls = profile.id === 'local' && name !== 'outside' ? profile.tablePrefix : undefined}
  {@const columns: TableColumn<Row>[] = primary ? [nameColumn, {
    key: 'authored', title: 'Authored', sorter: () => 0, filters: tableIconFilters, onFilter: () => true,
    sortIcon, filterIcon
  }] : [nameColumn]}
  <section id={`table-icons-${name}`}>
    <Table components={{ filter: TableFilter, selectionMenu: TableSelectionMenu }}
      {prefixCls} {columns} dataSource={tableIconRows} pagination={false} showSorterTooltip={false}
      rowSelection={selection} {getPopupContainer} locale={{ filterConfirm: 'OK' }}
      onChange={primary ? event => { events.push(event.action); } : undefined} />
  </section>
{/snippet}

<main id="table-icon-prefix-fixture" data-table-icon-prefix-value={iconPrefix}>
  <input id="table-icon-prefix-value" aria-label="Table icon prefix" value={iconPrefix}
    oninput={event => { iconPrefix = event.currentTarget.value; }} />
  <div id="table-icons-portal" bind:this={portal}></div>
  <output id="table-icons-events">{events.join('|')}</output>
  <ConfigProvider theme={tableIconTheme} {csp} locale={enUS}>
    {@render field('outside')}
    <ConfigProvider prefixCls={profile.componentPrefix} iconPrefixCls={iconPrefix}>
      {@render field('primary', true)}
      <ConfigProvider iconPrefixCls="">{@render field('inherit')}</ConfigProvider>
      <ConfigProvider iconPrefixCls="local">{@render field('local')}</ConfigProvider>
      <ConfigProvider iconPrefixCls="anticon">{@render field('reset')}</ConfigProvider>
    </ConfigProvider>
  </ConfigProvider>
</main>
