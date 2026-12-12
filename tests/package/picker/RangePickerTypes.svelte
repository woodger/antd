<script lang="ts">
  import { RangePicker, type RangePickerValue } from '@woodger/antd';
  import { expectTypeOf } from 'vitest';

  let { value }: { value: RangePickerValue } = $props();
</script>

<RangePicker {value}
  onChange={next => expectTypeOf(next).toEqualTypeOf<RangePickerValue | null>()} />
<RangePicker picker="time" {value}
  onChange={next => expectTypeOf(next).toEqualTypeOf<RangePickerValue | null>()} />

<RangePicker value={[
  // @ts-expect-error A calendar endpoint must be a Dayjs value or null.
  123, null
]} />
<RangePicker picker="time" value={[
  // @ts-expect-error A time endpoint must also use Dayjs.
  null, 456
]} />
