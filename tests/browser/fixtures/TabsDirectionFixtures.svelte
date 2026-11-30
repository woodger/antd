<script module lang="ts">
  type Direction = 'ltr' | 'rtl';
  type LocalDirection = Direction | 'omitted' | 'undefined';
  export interface TabsDirectionProfile {
    id: 'vertical' | 'horizontal' | 'card';
    start: LocalDirection;
    provider: Direction;
  }
</script>

<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import {
    Card, ConfigProvider, Tabs, type TabsDefaultTabBar, type TabsItem,
    type TabsPlacement, type TabsProps, type TabsTabBarProps
  } from '@woodger/antd';

  let { profile }: { profile: TabsDirectionProfile; } = $props();
  let local = $state(untrack(() => profile.start));
  let provider = $state(untrack(() => profile.provider));
  let placement = $state<TabsPlacement>(untrack(() => profile.id === 'vertical' ? 'start' : 'top'));
  let events = $state.raw<string[][]>([]);
  const theme = { token: { motion: false } };
  const items: readonly TabsItem[] = [
    { key: 'a', label: 'First', children: 'Panel A' },
    { key: 'b', label: 'Second wide header', children: 'Panel B' },
    { key: 'c', label: 'Disabled wide header', children: 'Panel C', disabled: true },
    { key: 'd', label: 'Last wide header', children: 'Panel D' }
  ];
  const directions: readonly LocalDirection[] = ['omitted', 'ltr', 'rtl', 'undefined'];
  const direction = $derived(local === 'ltr' || local === 'rtl' ? local : undefined);
  const tabs = $derived<Omit<TabsProps, 'items'>>({
    class: 'probe-tabs',
    id: 'probe-tabs',
    tabPlacement: placement,
    ...(local === 'omitted' ? {} : { direction }),
    more: { icon: 'More', trigger: 'click', transitionName: '', popupRender },
    onTabClick: key => record('click', key),
    onChange: key => record('change', key),
    renderTabBar,
    classNames: ({ props }) => ({
      root: 'semantic-' + (Object.hasOwn(props, 'direction') ? String(props.direction) : 'omitted')
    })
  });

  /** Records the public key and order without controlling selection. */
  function record(name: string, key: string) {
    events = [...events, [name, key]];
  }
</script>

<style>
  #stage {
    margin: 100px 50px;
  }
  #stage :global(#probe-tabs) {
    height: 100%;
  }
</style>

{#snippet popupRender(menu: Snippet)}
  <div>
    <textarea aria-label="Dir draft"></textarea>
    {@render menu()}
  </div>
{/snippet}

{#snippet renderTabBar(bar: TabsTabBarProps, standard: TabsDefaultTabBar)}
  {@render standard({
    ...bar, className: 'probe-bar-' + String(bar.rtl) + ' probe-position-' + bar.tabPosition
  })}
{/snippet}

<ConfigProvider direction={provider} {theme}>
  <div id="stage" style:width={profile.id === 'vertical' ? '320px' : '800px'}
    style:height={profile.id === 'vertical' ? '120px' : '160px'}>
    {#if profile.id === 'card'}
      <Card title="Card" tabList={items} tabProps={tabs} onTabChange={tabs.onChange} />
    {:else}
      <Tabs {...tabs} {items} />
    {/if}
  </div>
  {#each directions as next (next)}
    <button type="button" id={'to-' + next} onclick={() => { local = next; }}>{next}</button>
  {/each}
  <button type="button" id="to-provider-ltr" onclick={() => { provider = 'ltr'; }}>provider-ltr</button>
  <button type="button" id="to-end" onclick={() => { placement = 'end'; }}>end</button>
  <output id="events">{JSON.stringify(events)}</output>
</ConfigProvider>
