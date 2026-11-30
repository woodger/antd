<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Pagination, enUS, type PaginationSizeChangerProps
  } from '@woodger/antd';
  import reference from './ant-design-pagination-size-changer-reference.json' with { type: 'json' };

  type SizeEvent = ['size' | 'change', number, number]
    | ['value', number | undefined]
    | ['select', number, Record<string, unknown> | null];

  const query = new URLSearchParams(globalThis.location?.search);
  let { profile = query.get('profile') ?? 'grouped' }: { profile?: string } = $props();
  const sample = untrack(() => reference.cases.find(entry => entry.sample.name === profile)?.sample
    ?? reference.cases[0].sample);
  let events = $state<SizeEvent[]>([]);

  const sizeChanger: PaginationSizeChangerProps = {
    options: sample.options,
    fieldNames: 'fieldNames' in sample ? sample.fieldNames : undefined,
    'aria-label': 'Choose grouped page size',
    allowClear: true,
    onValueChange(value) {
      events.push(['value', value]);
    },
    onChange(value, option) {
      const selected = option ? {
        value: option.value ?? null,
        label: option.label ?? null,
        size: 'size' in option ? option.size : null,
        caption: 'caption' in option ? option.caption : null,
        code: 'code' in option ? option.code : null
      } : null;
      events.push(['select', value, selected]);
    }
  };
</script>

<ConfigProvider locale={enUS} theme={{ token: { motion: false } }}
  pagination={sample.inherited ? { showSizeChanger: sizeChanger } : undefined}>
  <section id="pagination-size-changer-fixture">
    <Pagination total={200} defaultCurrent={sample.current} pageSizeOptions={[10, 20]}
      showSizeChanger={sample.inherited ? undefined : sizeChanger}
      onShowSizeChange={(page, size) => { events.push(['size', page, size]); }}
      onChange={(page, size) => { events.push(['change', page, size]); }} />
    <output id="pagination-size-events">{JSON.stringify(events)}</output>
  </section>
</ConfigProvider>
