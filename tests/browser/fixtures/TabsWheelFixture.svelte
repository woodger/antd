<script lang="ts">
  import { onMount } from 'svelte';
  import {
    ConfigProvider, Tabs, type TabsPlacement, type TabsScrollInfo
  } from '@woodger/antd';
  import reference from '../../reference/ant-design-tabs-wheel-reference.json';

  const id = new URLSearchParams(window.location.search).get('profile');
  const sample = reference.cases.find(({ profile }) => profile.id === id);
  if (!sample) throw new Error('Missing Tabs wheel profile');

  const placements: Partial<Record<string, TabsPlacement>> = {
    top: 'top', bottom: 'bottom', start: 'start', end: 'end'
  };
  const initialPlacement = placements[sample.profile.placement];
  if (!initialPlacement) throw new Error('Missing Tabs wheel placement');

  const items = Array.from({ length: sample.profile.count }, (_, index) => ({
    key: String(index + 1), label: `Tab ${index + 1}`, children: `Panel ${index + 1}`
  }));
  const styles = { item: { width: 88, height: 40, padding: 0 } };
  const direction = sample.profile.dir === 'rtl' ? 'rtl' : 'ltr';
  let placement = $state(initialPlacement);
  let cancelWheel = $state(false);
  let directions = $state<TabsScrollInfo['direction'][]>([]);
  let prevented = $state<boolean>();

  /** Reads cancellation after the root's wheel handlers. */
  function observeWheel(event: WheelEvent) {
    const target = event.target;
    if (target instanceof Element && target.closest('#tabs-wheel-fixture .ant-tabs-nav-wrap')) {
      prevented = event.defaultPrevented;
    }
  }

  onMount(() => {
    document.addEventListener('wheel', observeWheel, { passive: true });
    return () => document.removeEventListener('wheel', observeWheel);
  });
</script>

<button type="button" data-testid="rotate-tabs" onclick={() => { placement = 'start'; }}>
  Move tabs to start
</button>
<button type="button" data-testid="cancel-wheel" onclick={() => { cancelWheel = true; }}>
  Cancel wheel at the Tabs root
</button>

<section id="tabs-wheel-fixture" style="margin-block:180px 1100px">
  <ConfigProvider {direction} theme={{ token: { motion: false } }}>
    <Tabs {items} tabPlacement={placement} animated={false} tabBarGutter={10}
      more={{ trigger: 'click' }} style={{ width: 330, height: 174 }} {styles}
      onTabScroll={info => directions.push(info.direction)}
      onwheel={event => { if (cancelWheel) event.preventDefault(); }} />
  </ConfigProvider>
  <output data-testid="wheel-directions">{JSON.stringify(directions)}</output>
  <output data-testid="wheel-prevented">{JSON.stringify(prevented)}</output>
</section>
