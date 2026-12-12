<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    Checkbox, CheckboxGroup, ConfigProvider, Radio, RadioButton, RadioGroup,
    type CheckboxChangeEvent, type RadioChangeEvent, type RadioValue
  } from '@woodger/antd';
  import source from '../../reference/ant-design-checkable-owner-reference.json' with { type: 'json' };

  type Selection = RadioValue | RadioValue[];
  type Phase = 'item' | 'group' | 'binding' | 'checked';
  interface Owner {
    revision: number;
    names: string[];
    mounted: boolean;
    disabled: boolean;
    notify: boolean;
    skip: boolean;
    selection: Selection;
  }

  const query = new URLSearchParams(globalThis.location?.search);
  const profiles = [...source.profiles, ...source.observations];
  const { scenario } = profiles.find(({ scenario }) => scenario.id === query.get('profile'))
    ?? profiles[0];
  const phase = query.get('phase') ?? scenario.phase;
  const checkbox = scenario.control === 'checkbox';
  const fromOptions = scenario.rendering === 'options';
  const Member = scenario.rendering === 'buttons' ? RadioButton : Radio;
  const typedKeys = 'alias' in scenario && scenario.alias;
  const values: Record<string, RadioValue> = {
    Alpha: 0, Beta: false, Gamma: '', Delta: typedKeys ? '0' : 'delta'
  };
  const theme = { token: { motion: false } };
  const wave = { disabled: true };

  let owner = $state.raw<Owner>({
    revision: 0, names: Object.keys(values), mounted: true, disabled: false, notify: true,
    skip: false, selection: checkbox ? [0] : 0
  });
  let checkedValues = $derived(Array.isArray(owner.selection) ? owner.selection : undefined);
  let radioValue = $derived(Array.isArray(owner.selection) ? undefined : owner.selection);
  let events = $state<unknown[][]>([]);
  let controls = $state<Record<string, { focus(): void; } | undefined>>({});
  let lastEvent: CheckboxChangeEvent | RadioChangeEvent | undefined;

  /** Changes the current render before the initiating event handler returns. */
  function revise(from: Phase, revision: number) {
    if (from !== phase || revision) return;

    const next = { ...owner, revision: 1 };
    switch (scenario.update) {
      case 'replace-options':
        next.names = ['Gamma', 'Alpha', 'Delta'];
        break;
      case 'remove-item':
        next.names = owner.names.filter(name => name !== 'Beta');
        break;
      case 'remove-group':
        next.mounted = false;
        break;
      case 'drop-callback':
        next.notify = false;
        break;
      case 'disable':
        next.disabled = true;
        break;
      case 'new-selection':
        next.selection = checkbox ? [''] : false;
        break;
      case 'skip':
        next.skip = true;
        break;
    }
    flushSync(() => { owner = next; });
  }

  /** Records a bind:value request. The owner accepts the value in onChange. */
  function requestValue(next: Selection | undefined) {
    const { revision } = owner;
    events.push(['binding', revision, next]);
    revise('binding', revision);
  }

  const settings = $derived.by(() => {
    const { revision, names, notify } = owner;
    const items = names.map(label => ({
      label,
      value: values[label],
      onChange(event: CheckboxChangeEvent | RadioChangeEvent) {
        lastEvent = event;
        const { target, type } = event.nativeEvent;
        events.push(['item', revision, event.target.value, event.target.checked, type,
          target instanceof Element ? target.tagName : null]);
        revise('item', revision);
      },
      onCheckedChange(checked: boolean) {
        events.push(['checked', revision, checked]);
        revise('checked', revision);
      },
      onchange(event: Event) {
        events.push(['native', revision, event.type, lastEvent?.nativeEvent === event]);
      }
    }));

    return {
      items,
      checkboxChange: notify ? (value: RadioValue[]) => {
        events.push(['group', revision, [...value]]);
        revise('group', revision);
        if (scenario.accept) owner = { ...owner, selection: [...value] };
      } : undefined,
      radioChange: notify ? (event: RadioChangeEvent) => {
        const { value, checked } = event.target;
        events.push(['group', revision, value, checked, event === lastEvent]);
        revise('group', revision);
        if (scenario.accept) owner = { ...owner, selection: value };
      } : undefined,
      onValueChange(value: Selection) {
        events.push(['value', revision, value]);
      }
    };
  });
</script>

<section id="checkable-owner-fixture">
  <ConfigProvider {theme} {wave}>
    {#if owner.mounted}
      {#if checkbox}
        <CheckboxGroup options={fromOptions ? settings.items : undefined} name="owner"
          disabled={owner.disabled} bind:value={() => checkedValues, requestValue}
          onChange={settings.checkboxChange} onValueChange={settings.onValueChange}>
          {#if !fromOptions}
            {#each settings.items as { label, ...item } (label)}
              <Checkbox {...item} bind:this={controls[label]}
                skipGroup={owner.skip && label === 'Beta'}>{label}</Checkbox>
            {/each}
          {/if}
        </CheckboxGroup>
      {:else}
        <RadioGroup options={fromOptions ? settings.items : undefined} name="owner"
          disabled={owner.disabled} bind:value={() => radioValue, requestValue}
          onChange={settings.radioChange} onValueChange={settings.onValueChange}>
          {#if !fromOptions}
            {#each settings.items as { label, ...item } (label)}
              <Member {...item} bind:this={controls[label]}>{label}</Member>
            {/each}
          {/if}
        </RadioGroup>
      {/if}
    {/if}
  </ConfigProvider>
  <button type="button" onclick={() => controls.Alpha?.focus()}>Focus Alpha</button>
  <output id="owner-state">{JSON.stringify(owner)}</output>
  <output id="owner-events">{JSON.stringify(events)}</output>
</section>
