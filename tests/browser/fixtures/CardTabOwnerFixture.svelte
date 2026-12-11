<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { Card, ConfigProvider, enUS, type CardProps } from '@woodger/antd';
  import source from '../../reference/ant-design-card-top-tab-owner-reference.json' with { type: 'json' };
  import reselect from '../../reference/ant-design-card-tab-reselect-reference.json'
    with { type: 'json' };
  import type { CardTabOwnerScenario } from '../card/card-tab-owner-driver';

  let { binding = false, profile }: { binding?: boolean; profile?: string; } = $props();
  const entry = untrack(() => source.profiles.find(entry => entry.scenario.id === profile)
    ?? reselect.profiles.find(entry => entry.scenario.id === profile));
  const scenario: CardTabOwnerScenario | undefined = entry?.scenario;
  const items = [
    { key: 'alpha', label: 'Alpha' },
    { key: 'beta', label: 'Beta' },
    { key: 'gamma', label: 'Gamma' },
    ...scenario?.empty ? [{ key: '', label: 'Empty key' }] : []
  ];
  const theme = { token: { motion: false } };
  let topKey = $state<string | undefined>(scenario?.top);
  let ownerKey = $state<string | undefined>(scenario ? scenario.nested : 'alpha');
  let revision = $state(0);
  let showTabs = $state(true);
  const tabList = $derived(showTabs ? items : undefined);
  const mounted = $derived(!revision || !scenario?.remove);
  const bound = $derived(binding || Boolean(scenario?.binding));
  let events = $state<(string | number | undefined)[][]>([]);
  let bindingEvents = $state<['write' | 'read', string | undefined][]>([]);
  const classNames: CardProps['classNames'] = ({ props }) => ({
    root: 'owner-top-' + (props.activeTabKey ?? 'none')
  });
  const cardSettings = $derived({
    id: 'card-owner-root',
    tabList,
    tabProps: tabSettings(revision, ownerKey),
    onTabChange: changeListener(revision),
    classNames: scenario ? classNames : undefined,
    children: scenario ? cardBody : undefined
  } satisfies Partial<CardProps>);

  /** Replaces callbacks in the middle of the current selection request. */
  function revise(key?: string) {
    flushSync(() => {
      if (key !== undefined) topKey = key;
      revision = 1;
    });
  }

  /** Lets a function binding accept or reject a requested tab key. */
  function writeTopKey(key: string | undefined) {
    if (!scenario) {
      topKey = key;
      return;
    }

    bindingEvents.push(['write', key]);
    if (!revision && scenario.update === 'binding') revise(scenario.accept ? key : undefined);
    else if (scenario.accept) topKey = key;
  }

  /** Records the public Card change with the original callback revision. */
  function changeListener(revision: number) {
    return (key: string) => {
      if (!scenario) {
        events.push(binding ? ['change', key, topKey] : ['change', key]);
        return;
      }

      events.push(['change', revision, key]);
      if (scenario.binding) {
        bindingEvents.push(['read', topKey]);
        return;
      }
      if (!revision && scenario.update === 'change') revise(scenario.accept ? key : undefined);
      else if (scenario.accept) topKey = key;
    };
  }

  /** Gives the nested key and callbacks the identity of the current owner. */
  function tabSettings(revision: number, key: string | undefined) {
    return {
      activeKey: key,
      defaultActiveKey: scenario?.defaultKey ?? 'gamma',
      animated: scenario ? false : undefined,
      onTabClick: key => { events.push(scenario ? ['click', revision, key] : ['click', key]); },
      onChange: key => { events.push(['nested-change', key]); }
    } satisfies NonNullable<CardProps['tabProps']>;
  }
</script>

{#snippet cardBody()}<p id="card-owner-body">Card body</p>{/snippet}

<ConfigProvider {theme} locale={enUS}>
  {#if mounted}
    {#if bound}
      <Card {...cardSettings} bind:activeTabKey={() => topKey, writeTopKey} />
    {:else}
      <Card {...cardSettings} activeTabKey={topKey} />
    {/if}
  {/if}
</ConfigProvider>
<button id="owner-set" type="button" onclick={() => { ownerKey = 'beta'; }}>Set owner key</button>
<button id="owner-release" type="button" onclick={() => { ownerKey = undefined; }}>
  Release owner key
</button>
<button id="owner-toggle" type="button" onclick={() => { showTabs = !showTabs; }}>Toggle tabs</button>
<button id="owner-top-set" type="button" onclick={() => { topKey = 'gamma'; }}>Set top key</button>
<button id="owner-top-release" type="button" onclick={() => { topKey = undefined; }}>
  Release top key
</button>
<output id="card-tab-events">{JSON.stringify(events)}</output>
<output id="card-tab-binding">{JSON.stringify(bindingEvents)}</output>
