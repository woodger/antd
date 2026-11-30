<script lang="ts">
  import { expectTypeOf } from 'vitest';
  import { CheckableTagGroup, Tag, type CheckableTagGroupProps } from '@woodger/antd';

  const labels = ['a', 'b'];
  const ids = [1, 2];
  let { group = {} }: { group?: CheckableTagGroupProps<string>; } = $props();
</script>

<CheckableTagGroup options={labels} defaultValue="a"
  onChange={value => expectTypeOf(value).toEqualTypeOf<string | null>()} />
<Tag.CheckableTagGroup options={labels} value={null}
  onChange={value => expectTypeOf(value).toEqualTypeOf<string | null>()} />
<CheckableTagGroup options={ids} multiple defaultValue={[2]}
  onChange={values => expectTypeOf(values).toEqualTypeOf<number[]>()} />
<Tag.CheckableTagGroup options={ids} multiple value={[1]}
  onChange={values => expectTypeOf(values).toEqualTypeOf<number[]>()} />
<Tag.CheckableTagGroup {...group} />
