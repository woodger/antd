<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ConfigProvider, Tabs, type TabsItem, type TabsMoreRenderInfo } from '@woodger/antd';

  let { custom }: { custom: boolean } = $props();
  const original = Array.from({ length: 8 }, (_, index) => ({
    key: `k${index}`, label: `Section ${index}`, children: `Body ${index}`
  }));
  let items = $state<TabsItem[]>(original.map(item => ({ ...item })));
  let width = $state(320);
  let events = $state<string[][]>([]);
  const styles = { item: { width: '100px' } };
  const theme = { token: { motion: false } };

  function update(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    const change = event.currentTarget.value;
    const highlightedKey = 'k2';
    if (change === 'widen') width = 490;
    else if (change === 'fit') width = 950;
    else if (change === 'shrink') width = 320;
    else if (change === 'remove') items = items.filter(item => item.key !== highlightedKey);
    else if (change === 'restore') items = original.map(item => ({ ...item }));
    else {
      const highlighted = items.find(item => item.key === highlightedKey);
      if (!highlighted) return;

      if (change === 'disable') highlighted.disabled = true;
      else if (change === 'rename') highlighted.label = `Renamed ${highlightedKey}`;
      else if (change === 'reorder') {
        items = [...items.filter(item => item.key !== highlightedKey), highlighted];
      }
    }
  }

  function tabClick(key: string, event: MouseEvent) {
    events.push(['click', key, event instanceof MouseEvent ? 'mouse' : 'keyboard']);
  }
</script>

{#snippet replaceMenu(_menu: Snippet, info: TabsMoreRenderInfo)}
  <output id="more-selection-custom">{info.restTabs.map(tab => tab.key).join(',')}</output>
{/snippet}

<ConfigProvider {theme}>
  <div id="more-selection-stage" style:width={`${width}px`} style:margin="72px 48px">
    <Tabs id="more-selection-tabs" {items} {styles} tabBarGutter={8} animated={false}
      more={custom ? { popupRender: replaceMenu } : undefined}
      onTabClick={tabClick} onChange={key => events.push(['change', key])} />
  </div>
  <button id="more-selection-update" type="button" onclick={update}>Update</button>
  <output id="more-selection-events">{JSON.stringify(events)}</output>
</ConfigProvider>
