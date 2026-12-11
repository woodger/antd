<script lang="ts">
  import { ConfigProvider, Table, type TableColumn, type TableRef } from '@woodger/antd';
  import {
    pendingScrollFirstKey, pendingScrollLastKey, pendingScrollOffset, pendingScrollParent,
    pendingScrollProfiles, pendingScrollRows, type PendingScrollRow
  } from '../table/table-virtual-pending-scroll-driver';

  const requested = new URLSearchParams(globalThis.location?.search).get('profile');
  const profile = pendingScrollProfiles.find(entry => entry === requested) ?? 'insert';
  const columns: TableColumn<PendingScrollRow>[] = [
    { key: 'name', title: 'Name', dataIndex: 'label' }
  ];
  let table = $state<TableRef>();
  let rows = $state.raw(pendingScrollRows(profile));
  let expanded = $state.raw<string[]>([]);

  /** Requests the row before changing the owner state in the same event handler. */
  function update() {
    table?.scrollTo({ key: pendingScrollFirstKey, align: 'start', offset: pendingScrollOffset });
    if (profile === 'latest') {
      table?.scrollTo({ key: pendingScrollLastKey, align: 'start', offset: pendingScrollOffset });
    }

    if (profile === 'expand') {
      expanded = [pendingScrollParent];
    }
    else {
      rows = pendingScrollRows(profile, true);
    }
  }
</script>

<main id="table-virtual-pending-scroll-fixture">
  <button type="button" onclick={update}>Request scroll and update rows</button>
  <ConfigProvider theme={{ token: { motion: false } }}>
    <Table bind:this={table} dataSource={rows} {columns} rowKey="key" pagination={false}
      virtual scroll={{ x: 520, y: 180 }} expandable={{ expandedRowKeys: expanded }} />
  </ConfigProvider>
</main>
