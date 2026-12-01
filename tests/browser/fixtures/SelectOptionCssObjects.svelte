<script lang="ts">
  import {
    AutoComplete, ConfigProvider, Select, type AutoCompleteOption, type SelectOption
  } from '@woodger/antd';
  import source from './ant-design-select-option-css-object-reference.json';

  let { profile }: { profile: string; } = $props();
  const { options, phases, provider } = source.settings;
  const theme = { token: { motion: false } };
  const select = { styles: provider };
  const classNames = { popup: { root: 'probe-popup', listItem: 'probe-option' } };
  let phase = $state(0);
  let current = $derived(phases[phase]);
  let events = $state<unknown[][]>([]);
  const search = {
    filterOption: true,
    onSearch: (value: string) => { events.push(['search', value]); }
  };
  let selectOptions = $derived(options.map((entry): SelectOption => ({
    ...entry, style: current.option
  })));
  let completionOptions = $derived(options.map((entry): AutoCompleteOption => ({
    ...entry, style: current.option
  })));
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme} {select}>
  {#if profile === 'select'}
    <Select options={selectOptions} open virtual {classNames} styles={current.slots}
      aria-label="Style choices" placeholder="Find options" style={{ width: 240 }}
      showSearch={{ ...search, optionFilterProp: 'value' }}
      onSelect={(value, option) => { events.push(['select', value, option.style]); }} />
  {:else}
    <AutoComplete options={completionOptions} open virtual={false} {classNames}
      styles={current.slots} aria-label="Style choices" placeholder="Find options"
      style={{ width: 240 }} showSearch={search}
      onSelect={(value, option) => { events.push(['select', value, option.style]); }} />
  {/if}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
