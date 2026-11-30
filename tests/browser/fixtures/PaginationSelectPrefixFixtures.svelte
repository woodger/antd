<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Pagination, enUS } from '@woodger/antd';
  import reference from './ant-design-pagination-select-prefix-reference.json' with { type: 'json' };

  const query = new URLSearchParams(globalThis.location?.search);
  let { profile = query.get('profile') ?? 'default' }: { profile?: string } = $props();
  const sample = untrack(() => reference.cases.find(entry => entry.sample.name === profile)?.sample
    ?? reference.cases[0].sample);
  const provider = 'provider' in sample ? sample.provider : undefined;
  const wrapper = 'selectPrefixCls' in sample ? sample.selectPrefixCls : undefined;
  const local = 'local' in sample ? sample.local : undefined;
</script>

<ConfigProvider prefixCls={provider} locale={enUS} theme={{ token: { motion: false } }}>
  <section id="pagination-select-prefix-fixture">
    <Pagination total={200} selectPrefixCls={wrapper}
      showSizeChanger={{ prefixCls: local, 'aria-label': 'Choose prefixed size' }} />
  </section>
</ConfigProvider>
