<script lang="ts">
  import { ConfigProvider, Table, type TableColumn, type TableRef } from '@woodger/antd';
  import {
    ordinaryScrollCases, ordinaryScrollProfiles, ordinaryScrollRows
  } from '../table/table-ordinary-scroll-driver';

  const requested = new URLSearchParams(globalThis.location?.search).get('profile');
  const profile = ordinaryScrollProfiles.find(entry => entry === requested) ?? 'page';
  const settings = ordinaryScrollCases[profile];
  const rows = ordinaryScrollRows(settings.short);
  const columns: TableColumn<(typeof rows)[number]>[] = [
    { key: 'name', title: 'Name', dataIndex: 'label' }
  ];
  const outer = settings.clip === 'ancestor';
  const { before, after } = settings.space ?? {};
  const styles = settings.contentStyle ? { content: settings.contentStyle } : undefined;
  let table = $state<TableRef>();

  /** Requests the row without focusing it or scrolling the surrounding DOM directly. */
  function requestScroll() {
    table?.scrollTo(settings.target);
  }
</script>

<main id="table-ordinary-scroll-fixture">
  <button type="button" onclick={requestScroll}
    style:display="block"
    style:height="32px">Scroll to record</button>
  <div data-outer-scroll={outer || undefined}
    style:height={outer ? '181px' : undefined}
    style:overflow={outer ? 'auto' : undefined}>
    {#if before}<div style:height={`${before}px`}></div>{/if}
    <ConfigProvider theme={{ token: { motion: false } }}>
      <Table bind:this={table} dataSource={rows} {columns} {styles} rowKey="key"
        pagination={false} scroll={settings.scroll} />
    </ConfigProvider>
    {#if after}<div style:height={`${after}px`}></div>{/if}
  </div>
</main>
