<script lang="ts">
  import { Card, ConfigProvider, enUS, type CardProps } from '@woodger/antd';

  let { binding = false }: { binding?: boolean; } = $props();
  const items = [
    { key: 'alpha', label: 'Alpha' },
    { key: 'beta', label: 'Beta' },
    { key: 'gamma', label: 'Gamma' }
  ];
  const theme = { token: { motion: false } };
  let boundKey = $state<string>();
  let ownerKey = $state<string | undefined>('alpha');
  let showTabs = $state(true);
  const tabList = $derived(showTabs ? items : undefined);
  let events = $state<(string | undefined)[][]>([]);
  const tabProps: NonNullable<CardProps['tabProps']> = $derived({
    activeKey: ownerKey,
    defaultActiveKey: 'gamma',
    onTabClick: key => events.push(['click', key]),
    onChange: key => events.push(['nested-change', key])
  });
</script>

<ConfigProvider {theme} locale={enUS}>
  {#if binding}
    <Card {tabList} {tabProps} bind:activeTabKey={boundKey}
      onTabChange={key => events.push(['change', key, boundKey])} />
  {:else}
    <Card {tabList} {tabProps} onTabChange={key => events.push(['change', key])} />
  {/if}
</ConfigProvider>
<button id="owner-set" type="button" onclick={() => { ownerKey = 'beta'; }}>Set owner key</button>
<button id="owner-release" type="button" onclick={() => { ownerKey = undefined; }}>
  Release owner key
</button>
<button id="owner-toggle" type="button" onclick={() => { showTabs = !showTabs; }}>Toggle tabs</button>
<output id="card-tab-events">{JSON.stringify(events)}</output>
