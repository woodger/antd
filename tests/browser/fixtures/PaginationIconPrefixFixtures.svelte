<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ConfigProvider, Pagination, Table, Transfer, enUS, type PaginationItemType } from '@woodger/antd';
  import {
    paginationIconOptions, paginationIconProfiles, paginationIconRecords, paginationIconTheme,
    transferIconPagination
  } from '../pagination/pagination-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = paginationIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? paginationIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.prefix : undefined;
  const theme = params?.has('prebuilt')
    ? { ...paginationIconTheme, zeroRuntime: true } : paginationIconTheme;
  const csp = { nonce: 'pagination-icon-nonce' };
  const columns = [{ key: 'title', title: 'Title', dataIndex: 'title' }] as const;
  let iconPrefix = $state('glyph');
  let events = $state<string[]>([]);
</script>

{#snippet authored(_page: number, type: PaginationItemType, original: Snippet)}
  {#if type === 'page'}{@render original()}
  {:else}<span data-pager-authored={type} class={`own-${type}`}>+</span>{/if}
{/snippet}

{#snippet simple(name: string)}
  <section id={`pager-${name}`}><Pagination {...paginationIconOptions} simple /></section>
{/snippet}

<main id="pagination-icon-prefix-fixture" data-pager-icon-prefix-value={iconPrefix}>
  <input id="pager-icon-prefix-value" aria-label="Pagination icon prefix" value={iconPrefix}
    oninput={event => { iconPrefix = event.currentTarget.value; }} />
  <output id="pager-icon-events">{events.join('|')}</output>
  <ConfigProvider {theme} {csp} locale={enUS}>
    {@render simple('outside')}
    <ConfigProvider prefixCls={profile.rootPrefix} iconPrefixCls={iconPrefix} direction={profile.direction}>
      <section id="pager-primary">
        <Pagination {...paginationIconOptions} {prefixCls} showQuickJumper={{ goButton: true }}
          onChange={(page, size) => { events.push(`${page}/${size}`); }} />
      </section>
      <ConfigProvider iconPrefixCls="">{@render simple('inherit')}</ConfigProvider>
      <ConfigProvider iconPrefixCls="local">{@render simple('local')}</ConfigProvider>
      <ConfigProvider iconPrefixCls="anticon">{@render simple('reset')}</ConfigProvider>
      <section id="pager-authored">
        <Pagination {...paginationIconOptions} itemRender={authored} />
      </section>
      <section id="pager-table">
        <Table components={{ pagination: Pagination }}
          {columns} dataSource={paginationIconRecords.slice(0, 2)} pagination={paginationIconOptions} />
      </section>
      <section id="pager-transfer">
        <Transfer dataSource={paginationIconRecords} render={row => row.title} pagination={transferIconPagination} />
      </section>
    </ConfigProvider>
  </ConfigProvider>
</main>
