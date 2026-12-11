<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Switch, type SwitchEvent, type SwitchProps } from '@woodger/antd';
  import { switchOwners, type SwitchValueProfile } from '../switch/switch-value-driver';

  let { profile, refuse }: {
    profile: SwitchValueProfile;
    refuse?: 'checked' | 'value';
  } = $props();
  let owner = $state<keyof typeof switchOwners>(untrack(() => profile.start));
  let revised = $state(false);
  let events = $state.raw<[string, boolean, string][]>([]);
  let requests = $state.raw<(boolean | undefined)[]>([]);
  const defaults = $derived(profile.useDefaultValue
    ? { defaultValue: !revised }
    : { defaultChecked: !revised, defaultValue: revised });
  const settings = $derived<SwitchProps>({
    ...defaults,
    ...switchOwners[owner],
    'aria-label': 'Owned switch',
    name: 'choice',
    class: revised ? 'revised' : '',
    classNames: ({ props }) => ({
      root: `incoming-checked-${props.checked} incoming-value-${props.value}`
    }),
    onChange: (next, event) => record('change', next, event),
    onClick: (next, event) => record('click', next, event)
  });

  /** Records the requested value while the native event is available. */
  function record(kind: string, next: boolean, event: SwitchEvent) {
    events = [...events, [kind, next, event.type]];
  }

  /** Observes a function binding whose value stays unchanged. */
  function reject(next: boolean | undefined) {
    requests = [...requests, next];
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <label>Switch state owner
    <select bind:value={owner}>
      {#each Object.keys(switchOwners) as mode (mode)}
        <option value={mode}>{mode}</option>
      {/each}
    </select>
  </label>
  <button type="button" onclick={() => revised = true}>Revise switch props</button>
  <form>
    {#if refuse === 'checked'}
      <Switch {...settings} bind:checked={() => undefined, reject} />
    {:else if refuse === 'value'}
      <Switch {...settings} bind:value={() => false, reject} />
    {:else}
      <Switch {...settings} />
    {/if}
    <button type="reset">Reset owned switch</button>
  </form>
  <output id="switch-value-events" hidden>{JSON.stringify(events)}</output>
  <output id="switch-value-requests" hidden>{JSON.stringify(requests)}</output>
</ConfigProvider>
