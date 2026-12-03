<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Rate, enUS, type RateProps } from '@woodger/antd';
  import source from '../../reference/ant-design-rate-owner-reference.json' with { type: 'json' };

  type Entry = ['hover', number, number | null] | ['change', number, number]
    | ['key', number, string, boolean, string | null] | ['leave', number, string | null];
  type NativeEntry = ['key', number, boolean, boolean, string] | ['leave', number, boolean, string];

  interface Owner {
    revision: number;
    value: number | null;
    count: number;
    keyboard: boolean;
    allowClear: boolean;
    disabled: boolean;
    mounted: boolean;
    notify: boolean;
  }

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = source.profiles.find(entry => entry.scenario.id === query.get('profile'));
  const { scenario } = profile ?? source.profiles[0];
  const theme = { token: { motion: false }, components: { Rate: { starHoverScale: 'none' } } };
  let owner = $state.raw<Owner>({
    revision: 0,
    value: scenario.value ?? null,
    count: 5,
    keyboard: scenario.keyboard ?? true,
    allowClear: true,
    disabled: false,
    mounted: true,
    notify: scenario.notify ?? true
  });
  let rating = $state<{ focus(): void; blur(): void; }>();
  let events = $state<Entry[]>([]);
  let nativeEvents = $state<NativeEntry[]>([]);
  let lastEvent: Event | undefined;

  const settings = $derived.by(() => {
    const revision = owner.revision;
    return {
      value: owner.value ?? undefined,
      defaultValue: scenario.defaultValue,
      allowHalf: Boolean(scenario.half),
      count: owner.count,
      allowClear: owner.allowClear,
      keyboard: owner.keyboard,
      disabled: owner.disabled,
      onHoverChange: next => {
        events.push(['hover', revision, next ?? null]);
        if (next === undefined) revise('hover', revision);
      },
      onChange: owner.notify
        ? next => {
          events.push(['change', revision, next]);
          revise('change', revision);
          if (scenario.accept) owner = { ...owner, value: next };
        }
        : undefined,
      onKeyDown: event => {
        lastEvent = event;
        events.push(['key', revision, event.key, event.defaultPrevented, currentTag(event)]);
      },
      onkeydown: event => {
        nativeEvents.push(['key', revision, lastEvent === event, event.defaultPrevented,
          event.currentTarget.tagName]);
      },
      onMouseLeave: event => {
        lastEvent = event;
        events.push(['leave', revision, currentTag(event)]);
      },
      onmouseleave: event => {
        nativeEvents.push(['leave', revision, lastEvent === event, event.currentTarget.tagName]);
      }
    } satisfies RateProps;
  });

  /** Records the DOM owner of the callback while the event is being dispatched. */
  function currentTag(event: Event) {
    const node = event.currentTarget;
    return node instanceof Element ? node.tagName : null;
  }

  /** Commits replacement props from inside the callback that began the update. */
  function revise(phase: 'hover' | 'change', revision: number) {
    const update = scenario.update;
    if (revision || update?.phase !== phase) return;
    const { phase: _phase, ...changes } = update;

    flushSync(() => { owner = { ...owner, ...changes, revision: 1 }; });
  }
</script>

<section id="rate-owner-fixture">
  <ConfigProvider {theme} locale={enUS} direction={scenario.rtl ? 'rtl' : 'ltr'}>
    <div id="owner-rate-host">{#if owner.mounted}<Rate {...settings} bind:this={rating} />{/if}</div>
  </ConfigProvider>
  <button type="button">After owner Rate</button>
  <button type="button" onclick={() => rating?.focus()}>Focus ref</button>
  <button type="button" onclick={() => rating?.blur()}>Blur ref</button>
  <output id="owner-rate-state">{JSON.stringify(owner)}</output>
  <output id="owner-rate-events">{JSON.stringify(events)}</output>
  <output id="owner-rate-native-events">{JSON.stringify(nativeEvents)}</output>
</section>
