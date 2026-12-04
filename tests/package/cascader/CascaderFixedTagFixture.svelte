<script lang="ts">
  import { Cascader, type CascaderTagInfo } from '@woodger/antd';

  let { maxTagCount }: { maxTagCount: number; } = $props();
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' },
    { value: 'c', label: 'Gamma' }];
</script>

{#snippet tag(info: CascaderTagInfo)}
  <b data-fixed-count-tag={info.isMaxTag ? 'summary' : info.value}>{@render info.label()}</b>
{/snippet}

<Cascader {options} multiple defaultValue={[['a'], ['b'], ['c']]} {maxTagCount} tagRender={tag} />
