<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Segmented, enUS } from '@woodger/antd';
  import type { SegmentedProps, SegmentedValue } from '@woodger/antd';
  import source from '../../reference/ant-design-segmented-owner-reference.json' with { type: 'json' };
  import reselect from '../../reference/ant-design-segmented-reselect-reference.json'
    with { type: 'json' };
  import type { SegmentedOwnerScenario } from '../segmented/segmented-owner-driver';

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile');
  const entry = source.profiles.find(entry => entry.scenario.id === profile)
    ?? reselect.profiles.find(entry => entry.scenario.id === profile);
  const scenario: SegmentedOwnerScenario = entry?.scenario ?? source.profiles[0].scenario;
  const options = [
    { label: 'Zero', value: 0 },
    { label: 'Weekly', value: 'week', disabled: Boolean(scenario.weeklyDisabled) },
    { label: 'Monthly', value: 'month' },
    { label: 'Final', value: 'end' }
  ];
  const theme = { token: { motion: false } };
  let value = $state<SegmentedValue | undefined>(scenario.initial);
  let revision = $state(0);
  let empty = $state(Boolean(scenario.empty));
  let reverse = $state(false);
  let remove = $state(false);
  let events = $state<['change', number, SegmentedValue][]>([]);
  let bindingEvents = $state<['write' | 'read', SegmentedValue | undefined][]>([]);
  const mounted = $derived(!revision || !scenario.remove);
  const settings = $derived.by(() => {
    const items = empty ? [] : options.filter(item => !remove || item.value !== 'month');
    if (reverse) items.reverse();

    const callbackRevision = revision;
    return {
      id: 'owner-segmented',
      name: 'period',
      options: items,
      defaultValue: scenario.defaultValue,
      onChange: next => change(callbackRevision, next),
      classNames: ({ props }) => {
        const input = JSON.stringify(props.value) ?? 'none';
        return { root: 'owner-value-' + encodeURIComponent(input) };
      }
    } satisfies SegmentedProps;
  });

  /** Replaces the current callback or removes Segmented before the request returns. */
  function revise(next?: SegmentedValue) {
    flushSync(() => {
      if (next !== undefined) value = next;
      revision = 1;
    });
  }

  /** Models accepting, rejecting, or substituting a value from a function binding. */
  function accept(next: SegmentedValue | undefined) {
    bindingEvents.push(['write', next]);
    const accepted = scenario.reject ? undefined : scenario.substitute ?? next;
    if (!revision && scenario.revisionIn === 'binding') revise(accepted);
    else if (accepted !== undefined) value = accepted;
  }

  /** Logs the callback that initiated the request and applies any plain prop update. */
  function change(callbackRevision: number, next: SegmentedValue) {
    events.push(['change', callbackRevision, next]);
    if (scenario.owner === 'binding') {
      bindingEvents.push(['read', value]);
      return;
    }
    if (scenario.owner !== 'prop' || scenario.reject || value === undefined) return;

    if (!revision && scenario.revisionIn === 'change') revise(next);
    else value = next;
  }
</script>

<section id="segmented-owner-fixture">
  <ConfigProvider {theme} locale={enUS}>
    <form id="segmented-owner-form">
      {#if mounted}
        {#if scenario.owner === 'binding'}
          <Segmented {...settings} bind:value={() => value, accept} />
        {:else}
          <Segmented {...settings} {value} />
        {/if}
      {/if}
      <button id="release" type="button" onclick={() => { value = undefined; }}>Release</button>
      <button id="rerender" type="button" onclick={() => revise()}>Rerender</button>
      <button id="control" type="button" onclick={() => { value = 0; }}>Take control</button>
      <button id="reverse" type="button" onclick={() => { reverse = true; }}>Reverse</button>
      <button id="remove-month" type="button" onclick={() => { remove = true; }}>Remove month</button>
      <button id="restore-month" type="button" onclick={() => { remove = false; }}>Restore month</button>
      <button id="populate" type="button" onclick={() => { empty = false; }}>Populate</button>
      <button id="reset" type="reset">Reset form</button>
    </form>
  </ConfigProvider>
  <output id="segmented-owner-events">{JSON.stringify(events)}</output>
  <output id="segmented-owner-binding">{JSON.stringify(bindingEvents)}</output>
</section>
