<script lang="ts">
  import {
    ConfigProvider, Tabs, type TabsDefaultTabBar, type TabsItem, type TabsMoreProps,
    type TabsTabBarProps
  } from '@woodger/antd';
  import { untrack } from 'svelte';
  import source from './ant-design-tabs-css-object-reference.json' with { type: 'json' };

  let { initialPhase = 0 }: { initialPhase?: number; } = $props();
  const { settings } = source;
  const theme = { token: { motion: false } };
  const indicator = { size: 38, align: 'start' } as const;
  let index = $state(untrack(() => initialPhase));
  let wrapped = $state(true);
  let override = $state(false);
  let activeKey = $state('0');
  let changes = $state<string[]>([]);
  const phase = $derived(settings.phases[index]);
  const items = $derived<TabsItem[]>(Array.from({ length: 9 }, (_, itemIndex) => ({
    key: String(itemIndex),
    label: `Tab ${itemIndex + 1}`,
    children: itemIndex === 0 ? draft : undefined,
    style: itemIndex === 0 ? phase.itemStyle : undefined
  })));
  const more = $derived.by<TabsMoreProps>(() => {
    const base = { visible: true, autoFocus: false, trigger: 'click', transitionName: '' } as const;
    if (phase.explicitUndefinedOverlay) return { ...base, overlayStyle: undefined };
    if (phase.overlayStyle) return { ...base, overlayStyle: phase.overlayStyle };

    return base;
  });

  /** The callback continues to receive current styles after the panel has mounted. */
  function styles() {
    return phase.styles;
  }

  /** Covers callers that copy the style record and callers that edit the received props. */
  function wrappedBar(bar: TabsTabBarProps): TabsTabBarProps {
    if (override) {
      bar.style = 'padding-top:2px';
      bar.styles = { ...bar.styles, indicator: 'width:12px' };
      return bar;
    }

    return { ...bar, styles: { ...bar.styles } };
  }
</script>

{#snippet draft()}<input aria-label="Tabs style draft" value="Initial draft" />{/snippet}
{#snippet renderBar(bar: TabsTabBarProps, DefaultBar: TabsDefaultTabBar)}
  <span hidden data-testid="tabs-style-bar"
    data-header={bar.style} data-indicator={bar.styles?.indicator}></span>
  {@render DefaultBar(wrappedBar(bar))}
{/snippet}

<section id="tabs-css-object-fixture">
  <select aria-label="Tabs style phase" bind:value={index}>
    {#each settings.phases as _, phaseIndex (phaseIndex)}
      <option value={phaseIndex}>{phaseIndex}</option>
    {/each}
  </select>
  <label><input type="checkbox" bind:checked={wrapped} /> Use wrapped tab bar</label>
  <label><input type="checkbox" bind:checked={override} /> Override wrapped tab bar styles</label>
  <ConfigProvider {theme} tabs={settings.provider}>
    <div style="width:360px">
      <Tabs id="tabs-css-object" type="editable-card" bind:activeKey {items}
        style={phase.style} {styles} tabBarStyle={phase.tabBarStyle} tabBarGutter={16} {indicator}
        classNames={{ popup: { root: 'tabs-css-object-popup' } }} {more} animated={false}
        renderTabBar={wrapped ? renderBar : undefined} onChange={key => { changes.push(key); }} />
    </div>
  </ConfigProvider>
  <output aria-label="Tabs style changes">{JSON.stringify(changes)}</output>
</section>
