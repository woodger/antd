<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Switch, type SwitchEvent, type SwitchProps } from '@woodger/antd';
  import source from '../../reference/ant-design-switch-owner-reference.json' with { type: 'json' };

  type Entry = (string | number | boolean)[];
  type KeyEvent = Parameters<NonNullable<SwitchProps['onKeyDown']>>[0];
  type Phase = 'binding' | 'checked' | 'change';

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = source.profiles.find(({ scenario }) => scenario.id === query.get('profile'));
  const { scenario } = profile ?? source.profiles[0];
  const phase = query.get('phase') ?? 'change';
  const theme = { token: { motion: false } };
  const wave = { disabled: true };
  let owner = $state.raw({ revision: 0, checked: scenario.start ?? false,
    disabled: false, mounted: true, notify: scenario.notify ?? true });
  let instance = $state<{ focus(): void; blur(): void; }>();
  let events = $state<Entry[]>([]);
  let lastEvent: Event | undefined;
  let keyEvent: Event | undefined;

  const settings = $derived.by(() => {
    const { revision, disabled, notify } = owner;
    return {
      disabled,
      onCheckedChange(next: boolean) {
        events.push(['checked', revision, next]);
        revise('checked', revision);
      },
      onChange(next: boolean, event: SwitchEvent) {
        lastEvent = event;
        events.push(['change', revision, next, event.type, event.currentTarget.tagName,
          event.defaultPrevented]);
        revise('change', revision);
        if (scenario.accept) owner = { ...owner, checked: next };
      },
      onClick: notify ? (next: boolean, event: SwitchEvent) => {
        events.push(['click', revision, next, event.type, event.currentTarget.tagName,
          event.defaultPrevented, lastEvent === event]);
      } : undefined,
      onKeyDown(event: KeyEvent) {
        keyEvent = event;
        events.push(['key', revision, event.key, event.type, event.currentTarget.tagName,
          event.defaultPrevented, lastEvent === event]);
      },
      onkeydown(event: KeyEvent) {
        events.push(['native-key', revision, event.key, event.currentTarget.tagName, keyEvent === event]);
      }
    } satisfies SwitchProps;
  });

  /** Applies the owner's update while the binding or callback that started it is on the stack. */
  function revise(from: Phase, revision: number) {
    const update = scenario.update;
    if (from !== phase || revision || !update) return;

    flushSync(() => { owner = { ...owner, ...update, revision: 1 }; });
  }

  /** Keeps controlled acceptance with onChange and reports the preceding native binding write. */
  function requestChecked(next: boolean | undefined) {
    const { revision } = owner;
    if (next === undefined) return;

    events.push(['binding', revision, next]);
    revise('binding', revision);
  }
</script>

<section id="switch-owner-fixture">
  <ConfigProvider {theme} {wave} direction={scenario.rtl ? 'rtl' : 'ltr'}>
    {#if owner.mounted}
      {#if scenario.local}
        <Switch {...settings} defaultChecked={scenario.start} bind:this={instance} aria-label="Owner switch" />
      {:else}
        <Switch {...settings} bind:checked={() => owner.checked, requestChecked}
          bind:this={instance} aria-label="Owner switch" />
      {/if}
    {/if}
  </ConfigProvider>
  <button type="button" onclick={() => instance?.focus()}>Focus ref</button>
  <button type="button" onclick={() => instance?.blur()}>Blur ref</button>
  <output id="switch-owner-state">{JSON.stringify(owner)}</output>
  <output id="switch-owner-events">{JSON.stringify(events)}</output>
</section>
