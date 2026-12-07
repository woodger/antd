<script lang="ts">
  import { Collapse, ConfigProvider, Steps, type StepsProps } from '@woodger/antd';
  import {
    limitedStepItems, navigationIconProfiles, navigationIconTheme
  } from '../navigation-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = navigationIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? navigationIconProfiles[0];
  const collapsePrefix = profile.id === 'canonical' ? undefined : profile.collapse;
  const stepsPrefix = profile.id === 'canonical' ? undefined : profile.steps;
  const theme = params?.has('zero-runtime')
    ? { ...navigationIconTheme, zeroRuntime: true } : navigationIconTheme;
  const items: StepsProps['items'] = [
    { key: 'complete', title: 'Complete step', status: 'finish' },
    { key: 'error', title: 'Error step', status: 'error' },
    { key: 'current', title: 'Current step' },
    { key: 'authored', title: 'Authored step', icon: authored }
  ];
  let iconPrefixCls = $state('glyph');
  let reset = $state(false);
  const activePrefix = $derived(reset ? 'anticon' : iconPrefixCls);
  let activeKey = $state<string[]>([]);
  let current = $state(2);
  let events = $state<string[]>([]);

  /** Commits the selected pane and records one request for each Enter. */
  function changePane(keys: string[]) {
    activeKey = keys;
    events = [...events, `pane:${keys.join(',')}`];
  }

  /** Models a controlled step owner without changing the explicit status icons. */
  function chooseStep(index: number) {
    current = index;
    events = [...events, `step:${index}`];
  }
</script>

{#snippet authored()}
  <svg data-authored-step width="14" height="14" viewBox="0 0 14 14">
    <circle cx="7" cy="7" r="5" />
  </svg>
{/snippet}

<main id="navigation-icon-prefix-fixture" data-navigation-icons={activePrefix}>
  <input id="navigation-icon-namespace" aria-label="Navigation icon prefix" bind:value={iconPrefixCls} />
  <button type="button" id="navigation-default-icons" onclick={() => { reset = true; }}>
    Use default namespace
  </button>
  <output id="navigation-icon-events">{events.join('|')}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} {iconPrefixCls}
    {theme} csp={{ nonce: 'navigation-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={reset ? 'anticon' : ''}>
      <section id="navigation-stock-collapse">
        <Collapse prefixCls={collapsePrefix} {activeKey}
          items={[{ key: 'stock', label: 'Stock panel', children: 'Panel body' }]}
          onChange={changePane} />
      </section>
      <section id="navigation-stock-steps">
        <Steps prefixCls={stepsPrefix} {items} {current} responsive={false} onChange={chooseStep} />
      </section>
      <section id="navigation-tabbed-steps">
        <Steps prefixCls={stepsPrefix} {items} {current} type="navigation" responsive={false} />
      </section>
      <section id="navigation-limited-steps">
        <Steps prefixCls={stepsPrefix} items={limitedStepItems} current={3} maxCount={3}
          responsive={false} />
      </section>
    </ConfigProvider>
  </ConfigProvider>
</main>
