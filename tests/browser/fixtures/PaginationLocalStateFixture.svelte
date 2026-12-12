<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, enUS, Pagination, type PaginationSizeChangerProps } from '@woodger/antd';
  import { paginationLocalStateCases } from '../pagination/pagination-local-state-driver';

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = paginationLocalStateCases.find(item => item.id === query.get('profile'))
    ?? paginationLocalStateCases[0];
  const binding = query.has('binding');
  const theme = { token: { motion: false } };
  const showSizeChanger: PaginationSizeChangerProps = {
    'aria-label': 'Page size', virtual: false,
    options: [{ value: 10, label: 'Ten' }, { value: 20, label: 'Twenty' }, { value: 50, label: 'Fifty' }]
  };
  let reduced = $state(false);
  let revision = $state(0);
  let events = $state<unknown[][]>([]);
  let current = $state<number>();
  let pageSize = $state<number>();
  let accept = $state(false);
  const props = $derived({
    total: reduced ? profile.reducedTotal ?? profile.total : profile.total,
    simple: profile.simple,
    ...(profile.reducedSize !== undefined && { pageSize: reduced ? profile.reducedSize : 10 }),
    prefixCls: profile.prefixCls,
    hideOnSinglePage: profile.hideOnSinglePage,
    defaultCurrent: profile.defaultCurrent,
    showSizeChanger,
    showQuickJumper: profile.quick,
    ...(profile.ownUndefined ? { current: undefined, pageSize: undefined } : {}),
    class: `pager-revision-${revision}`, onChange, onShowSizeChange
  });

  /** Replaces the spread in the main callback unless the size callback already does so. */
  function onChange(page: number, size: number) {
    events.push(['change', page, size]);
    if (!profile.replaceOnSize) revision += 1;
  }

  /** Allows the size notification to refresh the owner before the next callback. */
  function onShowSizeChange(page: number, size: number) {
    events.push(['size', page, size]);
    if (profile.replaceOnSize) flushSync(() => { revision += 1; });
  }

  /** Records the page write requested through the function binding. */
  function acceptPage(next: number | undefined) {
    events.push(['bind-current', next]);
    if (accept) current = next;
  }

  /** Records the size write requested through the function binding. */
  function acceptSize(next: number | undefined) {
    events.push(['bind-size', next]);
    if (accept) pageSize = next;
  }

  /** Releases values the owner previously accepted through its bindings. */
  function release() {
    current = undefined;
    pageSize = undefined;
    accept = false;
  }
</script>

<section id="pagination-local-state">
  <ConfigProvider {theme} locale={enUS}>
    {#if binding}
      <Pagination {...props} bind:current={() => current, acceptPage}
        bind:pageSize={() => pageSize, acceptSize} />
    {:else}
      <Pagination {...props} />
    {/if}
  </ConfigProvider>
  {#if profile.reducedTotal !== undefined || profile.reducedSize !== undefined}
    <button id="shrink-pager" onclick={() => { reduced = true; }}>Shrink</button>
    <button id="restore-pager" onclick={() => { reduced = false; }}>Restore</button>
  {/if}
  <button id="leave-pager" type="button">Leave the pager</button>
  {#if binding}
    <button type="button" onclick={() => { accept = true; }}>Accept pager writes</button>
    <button type="button" onclick={release}>Release pager values</button>
  {/if}
  <output id="pagination-local-events">{JSON.stringify(events)}</output>
</section>
