<script lang="ts">
  import { createRawSnippet } from 'svelte';
  import {
    ConfigProvider, Pagination, Table, enUS, type PaginationProps, type TableColumn
  } from '@woodger/antd';
  import {
    paginationProducerModes, paginationProducerRows
  } from '../pagination/pagination-producers-driver';

  let mode = $state<(typeof paginationProducerModes)[number]>('Full');
  let disabled = $state(false);
  let events = $state<unknown[][]>([]);
  const theme = { token: { motion: false } };
  const columns: TableColumn<(typeof paginationProducerRows)[number]>[] = [
    { key: 'name', dataIndex: 'name', title: 'Record' }
  ];

  /** Uses fixture-controlled text and binds the action returned by the public context. */
  function action(kind: 'next' | 'size', text: string, blocked: boolean,
    activate: (event: MouseEvent) => void) {
    return createRawSnippet(() => ({
      render: () => `<button type="button" data-produced-${kind}${blocked ? ' disabled' : ''}>${text}</button>`,
      setup(element) {
        const button = element as HTMLButtonElement;
        button.addEventListener('click', activate);
        return () => button.removeEventListener('click', activate);
      }
    }));
  }

  const itemRender: PaginationProps['itemRender'] = {
    /** Exercises the original button, a native replacement, and each kind of suppressed slot. */
    render(page, type, original, info) {
      if (mode === 'Trim left') {
        if (type === 'prev') return undefined;
        if (type === 'jump-prev') return 0;
        if (type === 'jump-next') return [[0, original], false];
        if (type === 'next') return action('next', `Next ${page}`, info.disabled, info.onClick);
        if (page === 5) return false;
      }
      if (mode === 'Trim right') {
        if (type === 'next') return '';
        if (type === 'jump-next') return null;
        if (type === 'jump-prev') return [];
        if (type === 'page' && page === 8) return true;
      }
      return original;
    }
  };
  const showTotal: PaginationProps['showTotal'] = {
    /** Shows the normalized range, then the two scalar results that retain a total slot. */
    render(total, [first, last]) {
      if (mode === 'Trim left') return 0;
      if (mode === 'Trim right') return null;
      return `${first}–${last} of ${total}`;
    }
  };
  const components: PaginationProps['components'] = { sizeChanger: {
    /** Keeps the selector slot empty on request and delegates the rest to the pager. */
    render(info) {
      if (mode === 'Empty size') return undefined;

      const otherSize = info.value === 10 ? 20 : 10;
      return [action('size', `Size ${info.value} → ${otherSize}`, info.disabled,
        () => info.onChange(otherSize))];
    }
  } };
</script>

<section id="pagination-producers">
  <ConfigProvider locale={enUS} {theme}>
    <div id="producer-primary">
      <Pagination total={200} defaultCurrent={6} showSizeChanger {showTotal} {itemRender}
        {components} {disabled} simple={mode === 'Simple'}
        onShowSizeChange={(page, size) => events.push(['size', page, size])}
        onChange={(page, size) => events.push(['primary', page, size])} />
    </div>
    <div id="producer-table">
      <Table components={{ pagination: Pagination }}
        {columns} dataSource={paginationProducerRows} pagination={{ defaultCurrent: 6,
        showSizeChanger: false, itemRender, showTotal,
        onChange: (page, size) => events.push(['table', page, size]) }} />
    </div>
  </ConfigProvider>
  {#each paginationProducerModes as value (value)}
    <button type="button" onclick={() => { mode = value; }}>{value}</button>
  {/each}
  <button type="button" onclick={() => { disabled = !disabled; }}>Toggle disabled</button>
  <output data-pager-events>{JSON.stringify(events)}</output>
</section>
