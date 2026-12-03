<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, enUS, Tabs, type TabsProps } from '@woodger/antd';
  import source from '../../reference/ant-design-tabs-owner-reference.json' with { type: 'json' };

  type Entry = ['tab', number, string, string, boolean] | ['change' | 'overlay', number, string];

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile');
  const entry = source.profiles.find(entry => entry.scenario.id === profile);
  const { scenario } = entry ?? source.profiles[0];
  const theme = { token: { motion: false } };
  const sectionLabels = Array.from({ length: 12 }, (_, index) => 'Section ' + (index + 1));
  const labels = scenario.overflow ? ['Alpha', ...sectionLabels] : ['Alpha', 'Beta', 'Gamma'];
  const items = labels.map(label => ({
    key: label.toLowerCase().replace(' ', '-'),
    label,
    children: 'Content ' + label
  }));
  let owner = $state(0);
  let activeKey = $state<string | undefined>(scenario.owner ? 'alpha' : undefined);
  let events = $state<Entry[]>([]);
  let bindingEvents = $state<['write' | 'read', string | undefined][]>([]);
  const mounted = $derived(!owner || !scenario.remove);
  const props = $derived(buildTabs(owner));

  /** Updates the owner without deferring to the next event. */
  function revise(key?: string) {
    flushSync(() => {
      if (key !== undefined) activeKey = key;
      owner = 1;
    });
  }

  /** Lets the binding accept, reject, or remove the tabs as the key is assigned. */
  function acceptKey(key: string | undefined) {
    bindingEvents.push(['write', key]);
    if (!owner && scenario.update === 'binding') {
      revise(scenario.reject ? undefined : key);
    }
    else if (!scenario.reject) {
      activeKey = key;
    }
  }

  /** Keeps caller revisions visible in the native tab click log. */
  function tabClick(revision: number, key: string, event: MouseEvent) {
    events.push(['tab', revision, key, event.type, event instanceof MouseEvent]);
    if (!revision && scenario.update === 'click') {
      revise(scenario.keyOnClick);
    }
  }

  /** A plain key owner can accept the request from the callback. */
  function change(revision: number, key: string) {
    events.push(['change', revision, key]);
    if (scenario.owner === 'binding') {
      bindingEvents.push(['read', activeKey]);
      return;
    }
    if (scenario.owner !== 'prop' || scenario.reject) {
      return;
    }

    if (!revision && scenario.update === 'change') revise(key);
    else activeKey = key;
  }

  /** Gives a rerender fresh props and records the key seen by classNames. */
  function buildTabs(revision: number) {
    const hasChange = !(!revision && scenario.attach || revision && scenario.drop);
    return {
      id: 'owner-tabs',
      items: items.map(item => ({ ...item })),
      animated: false,
      classNames: scenario.owner ? ({ props }) => ({ root: 'owner-key-' + props.activeKey }) : undefined,
      onTabClick: (key, event) => tabClick(revision, key, event),
      onChange: hasChange ? key => change(revision, key) : undefined,
      more: {
        trigger: 'click',
        icon: 'More',
        onOverlayClick: scenario.overflow ? event => { events.push(['overlay', revision, event.type]); }
          : undefined
      },
      locale: { dropdownAriaLabel: 'Hidden tabs' }
    } satisfies TabsProps;
  }
</script>

<section id="tabs-owner-fixture" style="padding:100px">
  <ConfigProvider {theme} locale={enUS}>
    <div style:width={scenario.overflow ? '280px' : '600px'}>
      {#if mounted}
        {#if scenario.owner === 'binding'}
          <Tabs {...props} bind:activeKey={() => activeKey, acceptKey} />
        {:else}
          <Tabs {...props} {activeKey} />
        {/if}
      {/if}
    </div>
  </ConfigProvider>
  <button id="change-owner" type="button" onclick={() => revise()}>Replace owner</button>
  <output id="tabs-owner-events">{JSON.stringify(events)}</output>
  <output id="tabs-owner-binding">{JSON.stringify(bindingEvents)}</output>
</section>
