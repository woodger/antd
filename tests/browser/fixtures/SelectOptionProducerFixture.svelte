<script lang="ts">
  import { AutoComplete, ConfigProvider, Select, type RenderEmptyContent, type SelectFlattenOption }
    from '@woodger/antd';
  import {
    optionProducerFields, optionProducerOptions, optionProducerPhases,
    type OptionProducerProfile, type ProducerOption
  } from '../select/select-option-producer-driver';

  const DataSelect = Select<string, undefined, ProducerOption>;
  const DataAutoComplete = AutoComplete<ProducerOption>;
  let { profile }: { profile: OptionProducerProfile; } = $props();
  let index = $state(0);
  let phase = $derived(optionProducerPhases[index]);
  let events = $state<[string, string][]>([]);
  const options = optionProducerOptions();
  const records = new Map(options.flatMap(group => group.entries?.map(entry => [entry.code, entry]) ?? []));
  const theme = { token: { motion: false } };
  const producer = {
    /** Reads the live owner phase and returns content without changing the option data. */
    render(option: SelectFlattenOption<string, ProducerOption>, info: { index: number; }): RenderEmptyContent {
      if (phase === 'zero') return 0;
      if (phase === 'false') return false;
      if (phase === 'null') return null;
      if (phase === 'array') return [];
      if (phase === 'blank') return undefined;

      const label = typeof option.label === 'string' ? option.label : '';
      const ownership = records.get(option.value) === option.data ? 'owner' : 'copy';
      return [marker, [' ', option.value, ':', label, ':', info.index, ':', option.data.detail,
        ':', ownership, ':', 0]];
    }
  };

  /** Filters on the original option caption regardless of rendered content. */
  function filterOption(input: string, option: ProducerOption) {
    return option.caption.toLowerCase().includes(input.toLowerCase());
  }

  /** Records the public selection value and its original label field. */
  function onSelect(value: string, option: ProducerOption) {
    events.push([value, option.caption]);
  }
</script>

{#snippet marker()}<b data-produced-option="glyph">+</b>{/snippet}

<section style:padding="150px" data-option-producer-phase={phase}>
  <button type="button" onclick={() => index++}>Advance option renderer</button>
  <ConfigProvider {theme}>
    {#if profile.family === 'select'}
      <DataSelect aria-label="Computed option" {options} fieldNames={optionProducerFields}
        style="width:280px" virtual={profile.virtual} listHeight={144} listItemHeight={32}
        showSearch={{ filterOption }} optionRender={phase === 'default' ? undefined : producer}
        {onSelect} />
    {:else}
      <DataAutoComplete aria-label="Computed option" {options} fieldNames={optionProducerFields}
        style="width:280px" virtual={profile.virtual} listHeight={144} listItemHeight={32}
        showSearch={{ filterOption }} optionRender={phase === 'default' ? undefined : producer}
        {onSelect} />
    {/if}
  </ConfigProvider>
  <output id="option-producer-events" hidden>{JSON.stringify(events)}</output>
</section>
