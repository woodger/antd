<script lang="ts">
  import { Mentions } from '@woodger/antd';
  import reference from '../../reference/ant-design-mentions-split.json';

  let { profileId }: { profileId: string; } = $props();
  const sample = $derived(reference.cases.find(({ profile }) => profile.id === profileId));
  const events = $state<string[][]>([]);
</script>

{#if sample}
  {@const { before, after, split, prefix, option } = sample.profile}
  <Mentions aria-label="Split editor" defaultValue={before + after} {split} {prefix}
    options={[{ value: option, label: 'Suggestion' }]}
    onChange={value => events.push(['change', value])}
    onSearch={(value, prefix) => events.push(['search', value, prefix])}
    onSelect={(item, prefix) => events.push(['select', item.value ?? '', prefix])} />
{/if}
<output id="split-events" hidden>{JSON.stringify(events)}</output>
