<script lang="ts">
  import { ConfigProvider, Mentions } from '@woodger/antd';
  import {
    mentionsLoadingDraft, mentionsLoadingOptions, mentionsLoadingProfiles, mentionsLoadingTheme
  } from '../mentions/mentions-loading-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = mentionsLoadingProfiles.find(entry => entry.id === params?.get('profile'))
    ?? mentionsLoadingProfiles[0];
  const prefixCls = profile.id === 'canonical' ? undefined : profile.component;
  const theme = params?.has('zero-runtime')
    ? { ...mentionsLoadingTheme, zeroRuntime: true } : mentionsLoadingTheme;
  let namespace = $state('glyph');
  let loading = $state(true);
  let customized = $state(false);
  let events = $state<string[]>([]);

  /** Records public callbacks to expose duplicate selections and clears. */
  function record(event: string) {
    events = [...events, event];
  }
</script>

{#snippet authoredClear()}<span data-authored-mentions-clear>×</span>{/snippet}
{#snippet authoredIndicator()}<span data-authored-mentions-indicator>Wait</span>{/snippet}

<main id="mentions-loading-fixture" data-mentions-icons={namespace}
  data-mentions-indicator={customized ? 'authored' : 'stock'}>
  <input id="mentions-loading-namespace" aria-label="Mentions icon namespace" bind:value={namespace} />
  <button type="button" id="mentions-loading-indicator" onclick={() => { customized = true; }}>
    Customize indicator
  </button>
  <button type="button" id="mentions-loading-done" onclick={() => { loading = false; }}>
    Finish loading
  </button>
  <output id="mentions-loading-events">{JSON.stringify(events)}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} spin={customized ? { indicator: authoredIndicator } : undefined}
    csp={{ nonce: 'mentions-loading-nonce' }}>
    <div id="mentions-loading-stock">
      <Mentions {prefixCls} {loading} defaultValue={mentionsLoadingDraft} allowClear
        options={mentionsLoadingOptions} aria-label="Stock Mentions"
        onChange={value => record(`change:${value}`)}
        onSearch={(query, prefix) => record(`search:${prefix}${query}`)}
        onSelect={option => record(`select:${option.value}`)}
        onClear={() => record('clear')} />
    </div>
    <div id="mentions-loading-authored">
      <Mentions {prefixCls} defaultValue="Custom" aria-label="Authored Mentions"
        allowClear={{ clearIcon: authoredClear }} />
    </div>
  </ConfigProvider>
</main>
