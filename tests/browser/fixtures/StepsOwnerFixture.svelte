<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Steps, enUS, type StepsProps } from '@woodger/antd';
  import source from '../../reference/ant-design-steps-owner-reference.json' with { type: 'json' };

  type Entry = ['item', number, string, string, boolean] | ['change', number, number];

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = source.profiles.find(entry => entry.scenario.id === query.get('profile'));
  const { scenario } = profile ?? source.profiles[0];
  const theme = { token: { motion: false } };
  let revision = $state(0);
  let initial = $state(scenario.initial ?? 0);
  let current = $state(scenario.current ?? scenario.initial ?? 0);
  let hasChange = $state(scenario.hasChange ?? true);
  let mounted = $state(true);
  let disabled = $state<string | undefined>(scenario.disabled);
  let order = $state<string>();
  let events = $state<Entry[]>([]);

  const settings = $derived.by(() => {
    const titles = order === 'drop-submit'
      ? source.titles.filter(title => title !== 'Submit') : [...source.titles];
    if (order === 'reverse') titles.reverse();

    const callbackRevision = revision;
    const items = titles.map(title => ({
      key: title,
      title,
      disabled: title === disabled,
      onClick: !scenario.handler || scenario.handler === title
        ? (event: MouseEvent) => clickItem(callbackRevision, title, event) : undefined
    }));

    return {
      items,
      initial,
      current,
      maxCount: scenario.maxCount,
      responsive: false,
      onChange: hasChange
        ? index => {
          events.push(['change', callbackRevision, index]);
          if (scenario.accept) current = index;
        }
        : undefined
    } satisfies StepsProps;
  });

  /** Applies owner updates before the item's click handler returns. */
  function clickItem(callbackRevision: number, title: string, event: MouseEvent) {
    if (scenario.prevent === title) event.preventDefault();
    events.push(['item', callbackRevision, title, event.type, event.defaultPrevented]);
    const update = scenario.update;
    if (callbackRevision || update?.title !== title) return;

    flushSync(() => {
      revision = 1;
      if (update.initial !== undefined) initial = update.initial;
      if (update.current !== undefined) current = update.current;
      if (update.hasChange !== undefined) hasChange = update.hasChange;
      if (update.mounted !== undefined) mounted = update.mounted;
      if (update.order !== undefined) order = update.order;
      if (update.disabled !== undefined) disabled = update.disabled;
    });
  }
</script>

<section id="steps-owner-fixture">
  <button type="button">Before owner Steps</button>
  <ConfigProvider {theme} locale={enUS}>
    <div id="owner-steps-host">{#if mounted}<Steps {...settings} />{/if}</div>
  </ConfigProvider>
  <button type="button">After owner Steps</button>
  <output id="owner-steps-state">{JSON.stringify([revision, current, initial])}</output>
  <output id="owner-steps-events">{JSON.stringify(events)}</output>
</section>
