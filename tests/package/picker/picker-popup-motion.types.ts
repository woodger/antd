import { expectTypeOf } from 'vitest';
import type {
  DatePickerMultipleProps, DatePickerProps, RangePickerProps, TimePickerProps, TimeRangePickerProps
} from '@woodger/antd';

expectTypeOf<DatePickerProps['transitionName']>().toEqualTypeOf<string | undefined>();
expectTypeOf<DatePickerMultipleProps['transitionName']>().toEqualTypeOf<string | undefined>();
expectTypeOf<RangePickerProps['transitionName']>().toEqualTypeOf<string | undefined>();
expectTypeOf<TimePickerProps['transitionName']>().toEqualTypeOf<string | undefined>();
expectTypeOf<TimeRangePickerProps['transitionName']>().toEqualTypeOf<string | undefined>();
