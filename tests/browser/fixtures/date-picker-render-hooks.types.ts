import { DatePicker, RangePicker, TimePicker, TimeRangePicker,
  type DatePickerCellRenderInfo, type DatePickerMode,
  type TimePickerCellRenderInfo, type TimePickerColumnType,
  type PickerPanelRender, type PickerExtraFooter, type RenderEmptyContent } from '@woodger/antd';
import type { ComponentProps, Snippet } from 'svelte';
import type { Dayjs } from 'dayjs';

type DateProps = ComponentProps<typeof DatePicker>;
type RangeProps = ComponentProps<typeof RangePicker>;
type TimeProps = ComponentProps<typeof TimePicker>;
type TimeRangeProps = ComponentProps<typeof TimeRangePicker>;
type Hooks = 'cellRender' | 'panelRender' | 'renderExtraFooter';
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends
  (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<Value extends true> = Value;

export type DatePickerRenderHookContracts = [
  Assert<Equal<DateProps['cellRender'],
    Snippet<[Dayjs | number | 'am' | 'pm', DatePickerCellRenderInfo]> | undefined>>,
  Assert<Equal<Pick<RangeProps, Hooks>, Pick<DateProps, Hooks>>>,
  Assert<Equal<DateProps['panelRender'], PickerPanelRender | undefined>>,
  Assert<Equal<DateProps['renderExtraFooter'], PickerExtraFooter | undefined>>,
  Assert<Equal<PickerPanelRender, Snippet<[Snippet]> | { render: (origin: Snippet) => RenderEmptyContent; }>>,
  Assert<Equal<PickerExtraFooter, Snippet<[DatePickerMode]> | { render: (mode: DatePickerMode) => RenderEmptyContent; }>>,
  Assert<Equal<TimeProps['cellRender'],
    Snippet<[number | 'am' | 'pm', TimePickerCellRenderInfo]> | undefined>>,
  Assert<Equal<TimeRangeProps['cellRender'], TimeProps['cellRender']>>,
  Assert<Equal<TimeProps['panelRender'], DateProps['panelRender']>>,
  Assert<Equal<TimeRangeProps['panelRender'], DateProps['panelRender']>>,
  Assert<Equal<TimeProps['renderExtraFooter'], PickerExtraFooter<'time'> | undefined>>,
  Assert<Equal<TimeRangeProps['renderExtraFooter'], PickerExtraFooter<'time'> | undefined>>,
  Assert<Equal<Pick<DatePickerCellRenderInfo, 'range' | 'subType' | 'locale' | 'originNode'>, {
    range?: 'start' | 'end'; subType?: TimePickerColumnType;
    locale: TimePickerCellRenderInfo['locale']; originNode: Snippet;
  }>>
];

export function footerCompatibility(
  legacy: Snippet
): [DateProps, RangeProps, TimeProps, TimeRangeProps] {
  return [
    { renderExtraFooter: legacy }, { renderExtraFooter: legacy },
    { renderExtraFooter: legacy }, { renderExtraFooter: legacy }
  ];
}

export function rejectedHookContracts(
  calendar: Snippet<[Exclude<DatePickerMode, 'time'>]>,
  time: Snippet<['time']>,
  timeCell: NonNullable<TimeProps['cellRender']>
) {
  // @ts-expect-error The DatePicker footer must also accept calendar modes.
  const wrongDate: DateProps['renderExtraFooter'] = time;
  // @ts-expect-error Single TimePicker's standard footer receives the time mode.
  const wrongSingleTime: TimeProps['renderExtraFooter'] = calendar;
  // @ts-expect-error TimeRange footer receives time, not date-panel modes.
  const wrongTimeRange: TimeRangeProps['renderExtraFooter'] = calendar;
  // @ts-expect-error A time-only renderer cannot accept a Dayjs date cell.
  const wrongCell: DateProps['cellRender'] = timeCell;
  // @ts-expect-error The producer also takes the full set of DatePicker modes.
  const wrongDateProducer: DateProps['renderExtraFooter'] = { render: (mode: 'time') => mode };
  // @ts-expect-error A TimePicker producer receives the time mode.
  const wrongTimeProducer: TimeProps['renderExtraFooter'] = { render: (mode: 'date') => mode };
  return { wrongDate, wrongSingleTime, wrongTimeRange, wrongCell, wrongDateProducer, wrongTimeProducer };
}
