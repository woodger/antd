<script lang="ts">
  import { untrack } from 'svelte';
  import {
    Checkbox, CheckboxGroup, ConfigProvider, Radio, RadioGroup,
    type CheckboxGroupProps, type RadioGroupProps
  } from '@woodger/antd';
  import {
    checkableGroupChoices, type CheckableGroupChoice, type CheckableGroupValueProfile
  } from '../checkable-group-value-driver';

  let { profile, refuse = false }: {
    profile: CheckableGroupValueProfile;
    refuse?: boolean;
  } = $props();
  let owner = $state<'local' | 'owned'>(untrack(() => profile.startsControlled ? 'owned' : 'local'));
  let revised = $state(false);
  let changes = $state.raw<(CheckableGroupChoice | CheckableGroupChoice[])[]>([]);
  let requests = $state.raw<(CheckableGroupChoice | CheckableGroupChoice[] | undefined)[]>([]);
  const defaultValue = $derived<CheckableGroupChoice>(revised ? false : 0);
  const owned = $derived(owner === 'owned' && !refuse);
  const shared = $derived({
    id: 'choice-owner-group',
    name: 'choice',
    rootClassName: revised ? 'revised' : '',
    options: profile.authored ? undefined : checkableGroupChoices
  });
  const checkboxProps = $derived<CheckboxGroupProps<CheckableGroupChoice>>({
    ...shared, defaultValue: [defaultValue],
    ...owned ? { value: [false as const] } : {}
  });
  const radioProps = $derived<RadioGroupProps<CheckableGroupChoice>>({
    ...shared, defaultValue, ...owned ? { value: false as const } : {}
  });

  /** Captures typed onChange values independently from the visible selection. */
  function record(next: CheckableGroupChoice | CheckableGroupChoice[]) {
    changes = [...changes, next];
  }

  /** Logs a function binding write while leaving its getter at undefined. */
  function reject(next: CheckableGroupChoice | CheckableGroupChoice[] | undefined) {
    requests = [...requests, next];
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <label>Selection owner
    <select bind:value={owner}>
      <option value="local">Local</option>
      <option value="owned">Owned</option>
    </select>
  </label>
  <button type="button" onclick={() => revised = true}>Update group props</button>
  <form id="choice-owner-form">
    {#if profile.family === 'checkbox'}
      {#if refuse}
        <CheckboxGroup {...checkboxProps} bind:value={() => undefined, reject} onChange={record} />
      {:else}
        <CheckboxGroup {...checkboxProps} onChange={record}>
          {#each checkableGroupChoices as { value, label } (value)}
            <Checkbox {value}>{label}</Checkbox>
          {/each}
        </CheckboxGroup>
      {/if}
    {:else if refuse}
      <RadioGroup {...radioProps} bind:value={() => undefined, reject}
        onChange={event => record(event.target.value)} />
    {:else}
      <RadioGroup {...radioProps} onChange={event => record(event.target.value)}>
        {#each checkableGroupChoices as { value, label } (value)}
          <Radio {value}>{label}</Radio>
        {/each}
      </RadioGroup>
    {/if}
    <button type="reset">Reset group form</button>
  </form>
  <output id="choice-owner-events" hidden>{JSON.stringify(changes)}</output>
  <output id="choice-owner-requests" hidden>{JSON.stringify(requests)}</output>
</ConfigProvider>
