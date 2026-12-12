// Templates support both picker modes. Keep dates last in both signatures so mount, render
// and ComponentProps infer calendar props when the caller omits the picker mode.
import type { Component, ComponentConstructorOptions, SvelteComponent } from 'svelte';
import type { Dayjs } from 'dayjs';
import { createRangePickerComponent, type PickerTimeRangeProps } from './date-picker';
import { dayjsPickerDates } from './picker-date-operations.engine';
import type RangePickerRoot from './RangePicker.svelte';
import type { RangePickerProps } from './range-picker.types';
import { parseTimeRangeInput } from './time-range-picker.engine';

type TimeMode = PickerTimeRangeProps<Dayjs>;
type RangeBindings = 'nativeElement' | 'startInput' | 'endInput';
type RangeHandle = ReturnType<typeof RangePickerRoot>;
type RangeInstance<Props extends RangePickerProps | TimeMode> = SvelteComponent<Props, {}, {}>
  & RangeHandle & { $$bindings?: RangeBindings };

interface RangeTemplate {
  new (options: ComponentConstructorOptions<TimeMode>): RangeInstance<TimeMode>;
  new (options: ComponentConstructorOptions<RangePickerProps>): RangeInstance<RangePickerProps>;
}

type RangeControl = RangeTemplate & ReturnType<typeof createRangePickerComponent<Dayjs>>
  & Component<RangePickerProps, RangeHandle, RangeBindings>;

const RangePicker = createRangePickerComponent(dayjsPickerDates, parseTimeRangeInput);

export default RangePicker as RangeControl;
