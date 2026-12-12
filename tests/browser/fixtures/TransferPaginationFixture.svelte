<script lang="ts">
  import { ConfigProvider, Transfer, type PaginationComponentConfig } from '@woodger/antd';
  import { pagerLocale, pagerRows, pagerTargets } from '../transfer/transfer-pagination-driver';

  let rows = $state.raw(pagerRows);
  let selection = $state<string[]>([]);
  let simple = $state(true);
  let showSizeChanger = $state(false);
  const pagination: PaginationComponentConfig = {
    class: 'provider-pager',
    style: { letterSpacing: '1px' },
    showSizeChanger: true,
    classNames: ({ props }) => ({
      root: `scope-${props.size}-${props.current}-${props.total}`, item: `slot-${props.pageSize}`
    }),
    styles: ({ props }) => ({
      root: { letterSpacing: '2px' }, item: { textIndent: `${props.current}px` }
    })
  };
</script>

<ConfigProvider {pagination} locale={{ pagination: pagerLocale }} theme={{ token: { motion: false } }}>
  <button id="trim" onclick={() => { rows = pagerRows.slice(0, 36); }}>Trim</button>
  <button id="numbers" onclick={() => { simple = false; }}>Numbers</button>
  <button id="sizes" onclick={() => { showSizeChanger = true; }}>Sizes</button>
  <Transfer dataSource={rows} targetKeys={pagerTargets} render={row => row.title}
    onSelectChange={keys => selection.push(keys.join(','))}
    showSearch pagination={{ pageSize: 3, simple, showLessItems: true, showSizeChanger }} />
  <output id="selection">{selection.join('|')}</output>
</ConfigProvider>
