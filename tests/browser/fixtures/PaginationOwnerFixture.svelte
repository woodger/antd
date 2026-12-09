<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    ConfigProvider, Pagination, enUS, type PaginationSizeChangerInfo, type PaginationSizeChangerProps
  } from '@woodger/antd';

  const theme = { token: { motion: false } };
  const options = [
    { label: 'Ten', value: 10, code: 'ten' },
    { label: 'Twenty', value: 20, code: 'twenty' },
    { label: 'Fifty', value: 50, code: 'fifty' }
  ];
  let profile = $state('replace');
  let revision = $state(0);
  let mounted = $state(true);
  let current = $state(13);
  let pageSize = $state(10);
  let events = $state<unknown[][]>([]);
  const stableSettings = $state(createSettings(0));
  const settings = $derived(profile === 'mutate' ? stableSettings : createSettings(revision));
  const callbacks = $derived(createPagerCallbacks(revision));
  const provider = $derived(profile === 'inherit' ? { showSizeChanger: settings } : undefined);

  /** Records each Select callback and checks the receiver for the option-record methods. */
  function createSettings(version: number): PaginationSizeChangerProps {
    return {
      options,
      'aria-label': 'Page size',
      onValueChange(this: PaginationSizeChangerProps, size) {
        assertSelectReceiver(this);
        events.push(['value', version, size]);
      },
      onChange(this: PaginationSizeChangerProps, size, option) {
        assertSelectReceiver(this);
        const code = option && 'code' in option ? option.code : undefined;
        events.push(['select-change', version, size, code]);
      },
      onSelect(size, option) {
        const code = 'code' in option ? option.code : undefined;
        events.push(['select', version, size, code]);
      }
    };
  }

  /** Methods on the existing Svelte config keep access to the record that installed them. */
  function assertSelectReceiver(receiver: PaginationSizeChangerProps | undefined) {
    if (receiver?.['aria-label'] !== 'Page size') {
      throw new Error('Missing Pagination size changer receiver');
    }
  }

  /** Changes the application in the first notification, before the same action completes. */
  function createPagerCallbacks(version: number) {
    return {
      onShowSizeChange(previous: number, size: number) {
        events.push(['size', version, previous, size]);
        if (version === 0 && !profile.startsWith('bind-')) {
          flushSync(() => {
            if (profile === 'mutate') Object.assign(stableSettings, createSettings(1));
            revision = 1;
            if (profile.endsWith('remove')) mounted = false;
          });
        }
      },
      onChange(page: number, size: number) {
        events.push(['page', version, page, size]);
      }
    };
  }

  /** A function binding can install the next callback owner before a page is published. */
  function acceptPage(page: number | undefined) {
    if (page === undefined) return;
    current = page;
    if (profile === 'bind-size-remove') events.push(['bind-current', page]);
    if (profile === 'bind-page' && revision === 0) {
      flushSync(() => { revision = 1; });
    }
  }

  /** A page size binding can replace props before the first callback of the size action. */
  function acceptSize(size: number | undefined) {
    if (size === undefined) return;
    pageSize = size;
    if (profile === 'bind-size-remove') events.push(['bind-size', size]);
    if ((profile === 'bind-size' || profile === 'bind-size-remove') && revision === 0) {
      flushSync(() => {
        revision = 1;
        if (profile === 'bind-size-remove') mounted = false;
      });
    }
  }
</script>

<section id="pagination-owner-fixture" aria-label="Pagination owner fixture">
  <select aria-label="Owner action" bind:value={profile}>
    <option value="replace">Replace local callbacks</option>
    <option value="inherit">Replace provider callbacks</option>
    <option value="mutate">Edit the same Select record</option>
    <option value="remove">Remove the pager</option>
    <option value="custom-remove">Remove the custom changer</option>
    <option value="bind-page">Replace from the page binding</option>
    <option value="bind-size">Replace from the size binding</option>
    <option value="bind-size-remove">Remove from the size binding</option>
  </select>
  <ConfigProvider {theme} locale={enUS} pagination={provider}>
    {#if mounted}
      {@const scopedPage = current + revision}
      <Pagination
        total={200}
        bind:current={() => profile === 'bind-size-remove' ? scopedPage : current, acceptPage}
        bind:pageSize={() => pageSize, acceptSize}
        showSizeChanger={profile === 'inherit' ? undefined : settings}
        components={profile === 'custom-remove' ? { sizeChanger: custom } : undefined}
        {...callbacks}
      />
    {/if}
  </ConfigProvider>
  <output id="pagination-owner-events">{JSON.stringify(events)}</output>
</section>

{#snippet custom({ onChange, disabled }: PaginationSizeChangerInfo)}
  <button type="button" {disabled} onclick={() => onChange(20)}>Choose twenty</button>
{/snippet}
