<script lang="ts">
  import reference from './ant-design-select-open-reference.json';
  import SelectOpenCase, { type SelectOpenSample } from './SelectOpenCase.svelte';
  import { selectOptionFocusModes, selectOptionFocusOptions } from './select-option-focus-cases';

  const focusSamples = selectOptionFocusModes.map(mode => ({
    id: `pointer-focus-${mode}`, mode, open: false, options: selectOptionFocusOptions
  }));

  let selected = $state(reference.cases[0].sample.id as string);
  const boundMultiple = $derived(selected === 'bound-multiple' || selected === 'bound-suppressed');
  let sample = $derived(boundMultiple || ['bound', 'bound-default', 'accepted'].includes(selected)
    ? { id: selected, mode: boundMultiple ? 'multiple' : 'single',
      noContent: selected === 'bound-suppressed',
      open: selected === 'bound-default' ? undefined : false,
      defaultOpen: selected === 'bound-default' }
    : focusSamples.find(entry => entry.id === selected)
      ?? (reference.cases.find(entry => entry.sample.id === selected) ?? reference.cases[0]).sample);
</script>

<section id="select-open-fixture" aria-label="Select popup visibility">
  <label>Open sample <select bind:value={selected}>
    {#each reference.cases as { sample }}<option value={sample.id}>{sample.id}</option>{/each}
    {#each focusSamples as { id }}<option value={id}>{id}</option>{/each}
    <option value="bound">bound</option><option value="bound-default">bound-default</option>
    <option value="bound-multiple">bound-multiple</option><option value="accepted">accepted</option>
    <option value="bound-suppressed">bound-suppressed</option>
  </select></label>
  {#each [sample] as current (current.id)}<SelectOpenCase sample={current as SelectOpenSample} />{/each}
</section>
