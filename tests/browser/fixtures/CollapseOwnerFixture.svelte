<script lang="ts">
  import { flushSync } from 'svelte';
  import { Collapse, ConfigProvider, enUS } from '@woodger/antd';
  import type { CollapseActiveKey, CollapseItem, CollapseProps } from '@woodger/antd';
  import source from '../../reference/ant-design-collapse-owner-reference.json' with { type: 'json' };

  type Entry = ['change', number, string[]] | ['item', number, string];

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile');
  const rejectBinding = query.has('reject-binding');
  const entry = source.profiles.find(entry => entry.scenario.id === profile);
  const { scenario } = entry ?? source.profiles[0];
  const theme = { token: { motion: false } };
  let value = $state.raw<CollapseActiveKey | undefined>(scenario.initial);
  let revision = $state(0);
  let accordion = $state(Boolean(scenario.accordion));
  let events = $state<Entry[]>([]);
  let bindingEvents = $state<['write' | 'read', CollapseActiveKey | undefined][]>([]);
  const mounted = $derived(!revision || !scenario.remove);
  const settings = $derived(buildSettings(revision));

  /** Flushes the prop changes before the callback that started them returns. */
  function revise(next?: CollapseActiveKey) {
    flushSync(() => {
      if (next !== undefined) value = next;
      revision = 1;
    });
  }

  /** Accepts or rejects a binding write and optionally replaces the owner during it. */
  function acceptKey(next: CollapseActiveKey | undefined) {
    bindingEvents.push(['write', next]);
    if (rejectBinding) return;

    if (!revision && scenario.update === 'binding') revise(scenario.reject ? undefined : next);
    else if (!scenario.reject) value = next;
  }

  /** Records the root callback before applying the owner's response to the request. */
  function change(revision: number, keys: string[]) {
    events.push(['change', revision, [...keys]]);
    if (scenario.owner === 'binding') {
      bindingEvents.push(['read', value]);
      return;
    }
    if (scenario.owner !== 'prop' || scenario.reject || value === undefined) return;

    if (!revision && scenario.update === 'change') revise(keys);
    else value = keys;
  }

  /** Gives every panel and root callback the revision of its render. */
  function buildSettings(revision: number) {
    const items = [
      { key: 0, label: 'Zero' },
      { key: 'alpha', label: 'Alpha' },
      { key: 'beta', label: 'Beta' }
    ].map(({ key, label }): CollapseItem => ({
      key,
      label,
      children: 'Content ' + label,
      onItemClick: next => { events.push(['item', revision, next]); }
    }));

    return {
      id: 'owner-collapse',
      items,
      defaultActiveKey: scenario.defaultKey,
      onChange: keys => change(revision, keys),
      classNames: ({ props }) => {
        const input = JSON.stringify(props.activeKey) ?? 'none';
        return { root: 'owner-keys-' + encodeURIComponent(input) };
      }
    } satisfies CollapseProps;
  }
</script>

<section id="collapse-owner-fixture">
  <ConfigProvider {theme} locale={enUS}>
    {#if mounted}
      {#if scenario.owner === 'binding'}
        <Collapse {...settings} {accordion} bind:activeKey={() => value, acceptKey} />
      {:else}
        <Collapse {...settings} {accordion} activeKey={value} />
      {/if}
    {/if}
  </ConfigProvider>
  <button id="release" type="button" onclick={() => { value = undefined; }}>Release owner</button>
  <button id="rerender" type="button" onclick={() => revise()}>Replace props</button>
  <button id="accordion" type="button" onclick={() => { accordion = true; }}>Accordion mode</button>
  <button id="normal" type="button" onclick={() => { accordion = false; }}>Normal mode</button>
  <output id="collapse-owner-events">{JSON.stringify(events)}</output>
  <output id="collapse-owner-binding">{JSON.stringify(bindingEvents)}</output>
</section>
