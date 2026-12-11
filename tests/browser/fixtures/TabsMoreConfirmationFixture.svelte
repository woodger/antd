<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ConfigProvider, Tabs, type TabsItem, type TabsMoreProps } from '@woodger/antd';
  import type { TabsMoreConfirmationProfile } from '../tabs/tabs-more-confirmation-driver';

  let { profile }: { profile: TabsMoreConfirmationProfile } = $props();
  const items: TabsItem[] = Array.from({ length: 8 }, (_, index) => ({
    key: `t${index}`, label: `Section ${index}`, children: `Panel ${index}`
  }));
  let activeKey = $state('t0');
  let events = $state<unknown[][]>([]);
  const theme = { token: { motion: false } };
  const styles = { item: { width: '100px' } };

  function targetName(target: EventTarget | null) {
    if (!(target instanceof Element)) return '';
    if (target.closest('.ant-tabs-nav-more')) return 'more';
    if (target.closest('[role="option"]')) return 'option';
    if (target.closest('#more-confirmation-owned')) return 'owned';
    return '';
  }

  function tabClick(key: string, event: MouseEvent) {
    events.push(['tab', key, event instanceof MouseEvent ? 'mouse' : 'keyboard',
      targetName(event.target)]);
    if (profile.ownerClick) document.getElementById('more-confirmation-owned')?.click();
    if (profile.cancel) event.preventDefault();
  }

  const more = $derived<TabsMoreProps>({
    icon: 'More',
    trigger: profile.trigger,
    popupRender: profile.content === 'wrap' ? wrapMenu : profile.content === 'replace'
      ? replaceMenu : undefined,
    onClick: event => { events.push(['trigger', targetName(event.target), event.detail]); },
    onOverlayClick: event => { events.push(['overlay', targetName(event.target)]); }
  });
  function change(key: string) {
    events.push(['change', key]);
    if (profile.accept) activeKey = key;
  }
</script>

{#snippet wrapMenu(origin: Snippet)}
  <div onclick={event => { events.push(['wrapper', targetName(event.target)]); }} role="presentation">
    {@render origin()}
    <button id="more-confirmation-owned" type="button" onclick={() => events.push(['owned'])}>
      Owned action
    </button>
  </div>
{/snippet}
{#snippet replaceMenu()}
  <p id="more-confirmation-replacement">Custom panel</p>
{/snippet}

<ConfigProvider {theme}>
  <div style:width="320px" style:margin="72px 48px">
    <Tabs id="more-confirmation-tabs" {items} {styles} {more} {activeKey} tabBarGutter={8}
      animated={false} onTabClick={tabClick} onChange={change} />
  </div>
  <output id="more-confirmation-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
