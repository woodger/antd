<script module lang="ts">
  export type MorePrefixProfile = 'tabs' | 'motion' | 'card';
  export type MorePrefixPhase = 'alpha' | 'beta' | 'undefined' | 'empty' | 'omitted';
</script>

<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Card, ConfigProvider, Tabs, type TabsItem, type TabsMoreProps, type TabsProps }
    from '@woodger/antd';

  let { profile = 'tabs', initialPhase = 'alpha', initiallyOpen = false }: {
    profile?: MorePrefixProfile;
    initialPhase?: MorePrefixPhase;
    initiallyOpen?: boolean;
  } = $props();

  const items: readonly TabsItem[] = [
    { key: 'first', label: 'First' },
    { key: 'beta', label: 'Beta overflow tab' },
    { key: 'gamma', label: 'Gamma disabled overflow tab', disabled: true },
    { key: 'delta', label: 'Delta overflow tab' },
    { key: 'epsilon', label: 'Epsilon overflow tab' },
    { key: 'zeta', label: 'Zeta overflow tab' }
  ].map(tab => ({ ...tab, children: 'Panel for ' + tab.key }));
  const providerTabs = { more: { icon: 'More tabs', prefixCls: 'provider-more' } };
  const phases: readonly MorePrefixPhase[] = ['alpha', 'beta', 'undefined', 'empty', 'omitted'];
  let phase = $state(untrack(() => initialPhase));
  let owner = $state('owner-tabs');
  let overrideOverlay = $state(false);
  let events = $state.raw<string[][]>([]);
  const prefix = $derived(phase === 'alpha' ? 'alpha-more'
    : phase === 'beta' ? 'beta-more' : phase === 'empty' ? '' : undefined);
  const more = $derived<TabsMoreProps>({
    trigger: ['click'], arrow: true, placement: 'bottomLeft', transitionName: '', popupRender,
    ...(phase === 'omitted' ? {} : { prefixCls: prefix }),
    ...(profile === 'motion'
      ? { animation: 'wave', transitionName: 'ignored-motion', openClassName: 'custom-open' } : {}),
    ...(overrideOverlay ? { overlayClassName: 'owned-overlay', openClassName: '' } : {}),
    ...(initiallyOpen ? { visible: true } : {})
  });
  const tabs = $derived<Omit<TabsProps, 'items'>>({
    id: 'probe-tabs',
    prefixCls: owner,
    hideAdd: true,
    type: 'editable-card',
    defaultActiveKey: 'first',
    more,
    locale: { dropdownAriaLabel: 'Hidden tabs', removeAriaLabel: 'Remove hidden tab' },
    onEdit: (key, action) => {
      if (action === 'remove' && typeof key === 'string') record('edit', key);
    },
    onTabClick: key => record('tab', key)
  });

  /** Tracks owner notification order without changing options on an edit request. */
  function record(name: string, key: string) {
    events = [...events, [name, key]];
  }
</script>

{#snippet popupRender(menu: Snippet)}
  <div class="fixture-overlay">
    <textarea aria-label="More draft" rows={2}></textarea>
    {@render menu()}
  </div>
{/snippet}

<ConfigProvider prefixCls="scope" direction={profile === 'tabs' ? 'rtl' : 'ltr'}
  theme={{ token: { motion: profile === 'motion' } }} tabs={providerTabs}>
  <div id="fixture-stage">
    {#if profile === 'card'}
      <Card title="Card" tabList={items} tabProps={tabs} onTabChange={key => record('change', key)} />
    {:else}
      <Tabs {...tabs} {items} onChange={key => record('change', key)} />
    {/if}
  </div>
  {#each phases as next (next)}
    <button type="button" id={'to-' + next} onclick={() => { phase = next; }}>{next}</button>
  {/each}
  <button type="button" id="to-owner" onclick={() => { owner = 'next-tabs'; }}>owner</button>
  <button type="button" id="to-overlay" onclick={() => { overrideOverlay = true; }}>overlay</button>
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
