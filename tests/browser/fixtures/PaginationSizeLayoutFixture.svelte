<script lang="ts">
  import { ConfigProvider, Pagination, enUS, type PaginationSizeChangerProps } from '@woodger/antd';
  import { paginationSizeLayoutCases } from '../pagination/pagination-size-layout-driver';

  const query = new URLSearchParams(location.search);
  const id = query.get('profile');
  const sample = paginationSizeLayoutCases.find(item => item.id === id) ?? paginationSizeLayoutCases[0];
  const theme = query.has('legacy') ? { compact: false } : { token: { motion: false } };
  let current = $state(3);
  let pageSize = $state(sample.pageSize ?? 10);
  let updated = $state(false);
  let events = $state<[string, number, number][]>([]);

  const locale = { itemsPerPage: sample.itemsPerPage ?? '/ page' };
  const options = $derived(updated ? sample.updatedOptions : sample.options);
  const sizeChanger: PaginationSizeChangerProps = $derived({
    ...(options && { options }),
    ...(sample.selectWidth !== undefined && { style: { width: sample.selectWidth } }),
    ...(sample.updatedOptions ? { popupMatchSelectWidth: true, showSearch: { optionFilterProp: 'label' } } : {})
  });
</script>

<ConfigProvider {theme} locale={enUS} direction={sample.direction ?? 'ltr'}>
  <section id="pagination-size-layout">
    <Pagination total={500} bind:current bind:pageSize size={sample.size} {locale}
      showSizeChanger={sizeChanger}
      onShowSizeChange={(page, size) => events.push(['size', page, size])}
      onChange={(page, size) => events.push(['change', page, size])} />
    <button id="pagination-size-label" type="button" onclick={() => { updated = true; }}>
      Update labels
    </button>
    <output id="pagination-layout-events">{JSON.stringify(events)}</output>
  </section>
</ConfigProvider>
