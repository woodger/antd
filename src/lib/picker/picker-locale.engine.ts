// Resolves Picker locale formats and editor placeholders using the active mode and locale.
// useLocale rc-picker 1.12.2; MIT, vendor/LICENSE.rc-picker.
import type { DatePickerLocale, DatePickerPicker } from './date-picker.types';
import { datePickerEnUS } from './date-picker.locale';
import type { PickerLocale } from './picker-locale.types';

type PickerMode = DatePickerPicker | 'time';

const periodPlaceholderFields = {
  week: { single: 'weekPlaceholder', range: 'rangeWeekPlaceholder' },
  month: { single: 'monthPlaceholder', range: 'rangeMonthPlaceholder' },
  quarter: { single: 'quarterPlaceholder', range: 'rangeQuarterPlaceholder' },
  year: { single: 'yearPlaceholder', range: 'rangeYearPlaceholder' }
} as const;

/** Distinguishes an omitted clock locale field from an explicit reset to the date label. */
export function mergeTimePickerLocale(
  provider: DatePickerLocale['timePickerLocale'], local: DatePickerLocale['timePickerLocale']
): NonNullable<DatePickerLocale['timePickerLocale']> {
  return { ...datePickerEnUS.timePickerLocale, ...provider, ...local };
}

/** Uses the generic date label when the mode's localized label is empty or absent. */
export function getPickerPlaceholder(locale: PickerLocale, mode: PickerMode, clock?: string) {
  if (mode === 'date') {
    return locale.placeholder;
  }

  const label = mode === 'time' ? clock : locale[periodPlaceholderFields[mode].single];
  return label || locale.placeholder;
}

/** Resolves the full pair of localized labels, preserving an empty label at either endpoint. */
export function getRangePickerPlaceholder(
  locale: PickerLocale, mode: PickerMode, clock?: [string, string]
) {
  if (mode === 'date') {
    return locale.rangePlaceholder;
  }

  const labels = mode === 'time' ? clock : locale[periodPlaceholderFields[mode].range];
  return labels ?? locale.rangePlaceholder;
}

// Uses non-empty locale formats. The time format sets part of the total date and time format.
export function fillPickerLocale(locale: PickerLocale, timeFormat = 'HH:mm:ss'): PickerLocale {
  return {
    ...locale,
    fieldDateTimeFormat: locale.fieldDateTimeFormat || `YYYY-MM-DD ${timeFormat}`,
    fieldDateFormat: locale.fieldDateFormat || 'YYYY-MM-DD',
    fieldTimeFormat: locale.fieldTimeFormat || timeFormat,
    fieldMonthFormat: locale.fieldMonthFormat || 'YYYY-MM',
    fieldYearFormat: locale.fieldYearFormat || 'YYYY',
    fieldWeekFormat: locale.fieldWeekFormat || 'gggg-wo',
    fieldQuarterFormat: locale.fieldQuarterFormat || 'YYYY-[Q]Q',
    yearFormat: locale.yearFormat || 'YYYY',
    cellYearFormat: locale.cellYearFormat || 'YYYY',
    cellQuarterFormat: locale.cellQuarterFormat || '[Q]Q',
    cellDateFormat: locale.cellDateFormat || 'D'
  };
}
