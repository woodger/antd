<script lang="ts">
  import { createRawSnippet, type Snippet } from 'svelte';
  import {
    ConfigProvider, enUS, Tabs, type TabsItem, type TabsTabAttributes, type TabsTabBarRenderer,
    type TabsTabNode
  } from '@woodger/antd';
  import { tabsBarProducerItems } from '../tabs/tabs-bar-producer-driver';

  let { initial = 'bar' }: { initial?: 'bar' | 'zero' | 'empty'; } = $props();
  let replacement = $state<'bar' | 'zero' | 'empty'>();
  let updated = $state(false);
  let events = $state<unknown[][]>([]);
  const mode = $derived(replacement ?? initial);
  const items = tabsBarProducerItems.map(item => ({
    ...item,
    children: item.key === '1' ? panelOne : item.key === '6' ? panelSix : undefined
  }));
  const theme = { token: { motion: false } };
  const tabBarStyle = { paddingTop: 6 };
  const styles = { header: { paddingTop: 29, backgroundColor: '#e6f4ff' } };

  /** Displays the incoming navigation props beside the configured default bar. */
  function marker(id: string, activeKey: string | undefined, position: string, gutter?: number) {
    const value = `${id}/${activeKey}/${position}/${gutter}`;
    const text = value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    return createRawSnippet(() => ({ render: () => `<output data-bar-props>${text}</output>` }));
  }

  const renderTabBar: TabsTabBarRenderer = {
    /** Records the original selection before applying a navigation-only highlight. */
    render(props, defaultBar) {
      if (mode === 'zero') return 0;
      if (mode === 'empty') return undefined;

      const nav = defaultBar({
        ...props,
        activeKey: updated ? '2' : props.activeKey,
        tabBarGutter: 0,
        style: updated ? 'padding-top:11px' : props.style,
        className: 'computed-default-bar',
        children: decorate,
        onTabClick: (key, event) => {
          events.push(['bar', key]);
          props.onTabClick(key, event);
        }
      }, surround);
      return [marker(props.id, props.activeKey, props.tabPosition, props.tabBarGutter), [0, nav, false]];
    }
  };
</script>

<style>
  #tabs-bar-producer-fixture {
    width: 280px;
  }
  #tabs-bar-producer-fixture :global(.ant-tabs-tab) {
    width: 100px;
  }
</style>

{#snippet panelOne()}<input aria-label="Panel one draft" defaultValue="First panel" />{/snippet}
{#snippet panelSix()}<input aria-label="Panel six draft" defaultValue="Last panel" />{/snippet}
{#snippet surround(bar: Snippet)}
  <div data-produced-bar-wrapper>
    <input aria-label="Header draft" defaultValue="Initial header" />
    {@render bar()}
  </div>
{/snippet}
{#snippet decorate(node: TabsTabNode, item: TabsItem, attributes: TabsTabAttributes)}
  {@render node({ ...attributes, 'data-produced-tab': item.key })}
{/snippet}

<section id="tabs-bar-producer-fixture">
  <ConfigProvider locale={enUS} {theme}>
    <Tabs id="producer-tabs" {items} {tabBarStyle} {styles} {renderTabBar}
      tabBarGutter={16} more={{ trigger: 'click' }} onTabClick={key => events.push(['click', key])}
      onChange={key => events.push(['change', key])} />
  </ConfigProvider>
  <button type="button" onclick={() => { updated = true; }}>Update bar</button>
  <button type="button" onclick={() => { replacement = 'zero'; }}>Replace with zero</button>
  <button type="button" onclick={() => { replacement = 'empty'; }}>Replace with empty</button>
  <button type="button" onclick={() => { replacement = 'bar'; }}>Restore bar</button>
  <output data-bar-events>{JSON.stringify(events)}</output>
</section>
