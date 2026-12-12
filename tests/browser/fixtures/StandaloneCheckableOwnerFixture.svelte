<script lang="ts">
  import { untrack } from 'svelte';
  import { Checkbox, ConfigProvider, Radio, RadioButton } from '@woodger/antd';
  import type { CheckboxChangeEvent, RadioChangeEvent } from '@woodger/antd';
  import { initialChecked, type CheckableOwnerProfile } from '../checkable-owner-driver';

  let { profile, refuse = false }: { profile: CheckableOwnerProfile; refuse?: boolean } = $props();
  let owner = $state<'local' | 'off' | 'on'>(untrack(() => profile.controlled ? 'off' : 'local'));
  let revised = $state(false);
  let events = $state.raw<[string, boolean][]>([]);
  let requests = $state.raw<(boolean | undefined)[]>([]);
  const paired = $derived(profile.id === 'radio-peers');
  const RadioControl = $derived(profile.id.startsWith('radio-button-') ? RadioButton : Radio);
  const provided = $derived(!refuse && owner !== 'local');
  const checked = $derived(owner === 'on');
  const defaultChecked = $derived(initialChecked(profile));
  const primary = $derived({
    name: 'choice',
    defaultChecked: !refuse && (revised ? !defaultChecked : defaultChecked),
    class: revised ? 'revised' : '',
    ...provided ? { checked } : {}
  });

  /** Records the requested checked state independently of the outcome. */
  function record(label: string, event: CheckboxChangeEvent | RadioChangeEvent) {
    events = [...events, [label, event.target.checked]];
  }

  /** Acts as an owner whose binding remains undefined. */
  function reject(next: boolean | undefined) {
    requests = [...requests, next];
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <label>Checkable owner
    <select bind:value={owner}>
      <option value="local">Local</option>
      <option value="off">Force unchecked</option>
      <option value="on">Force checked</option>
    </select>
  </label>
  <button type="button" onclick={() => revised = true}>Update checkable props</button>
  <form id="checkable-owner-form">
    {#if profile.kind === 'checkbox'}
      {#if refuse}
        <Checkbox {...primary} value="" bind:checked={() => undefined, reject}
          onChange={event => record('primary', event)}>Primary choice</Checkbox>
      {:else}
        <Checkbox {...primary} value="" onCheckedChange={next => requests = [...requests, next]}
          onChange={event => record('primary', event)}>Primary choice</Checkbox>
      {/if}
    {:else if refuse}
      <RadioControl {...primary} value="primary" bind:checked={() => undefined, reject}
        onChange={event => record('primary', event)}>Primary choice</RadioControl>
    {:else}
      <RadioControl {...primary} value="primary"
        onChange={event => record('primary', event)}>Primary choice</RadioControl>
      {#if paired}
        <Radio name="choice" value="neighbor" {...provided ? { checked: !checked } : {}}
          onChange={event => record('neighbor', event)}>Neighbor choice</Radio>
      {/if}
    {/if}
    <button type="reset">Reset checkable form</button>
  </form>
  <output id="checkable-owner-events" hidden>{JSON.stringify(events)}</output>
  <output id="checkable-owner-requests" hidden>{JSON.stringify(requests)}</output>
</ConfigProvider>
