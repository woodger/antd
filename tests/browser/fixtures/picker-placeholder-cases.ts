// Shares public locale and placeholder inputs across the React capture and Svelte tests.
import type { DatePickerLocale, DatePickerPicker } from '@woodger/antd';

export interface PickerPlaceholderCase {
  id: string;
  component: 'date' | 'range' | 'time' | 'time-range';
  picker?: DatePickerPicker;
  locale: DatePickerLocale;
  updatedLocale?: DatePickerLocale;
  placeholder?: string;
  rangePlaceholder?: [string, string];
}

const periodFields = [
  { picker: 'week', single: 'weekPlaceholder', range: 'rangeWeekPlaceholder' },
  { picker: 'month', single: 'monthPlaceholder', range: 'rangeMonthPlaceholder' },
  { picker: 'quarter', single: 'quarterPlaceholder', range: 'rangeQuarterPlaceholder' },
  { picker: 'year', single: 'yearPlaceholder', range: 'rangeYearPlaceholder' }
] as const;
const dateLabel = 'Local date';
const dateRange: [string, string] = ['From local date', 'To local date'];
const emptyYear = { lang: { placeholder: dateLabel, yearPlaceholder: '' } };
const missingYearRange = { lang: { rangeYearPlaceholder: undefined } };

export const pickerPlaceholderCases: readonly PickerPlaceholderCase[] = [
  ...periodFields.flatMap(({ picker, single, range }): PickerPlaceholderCase[] => [
    { id: `${picker}-empty-label`, component: 'date', picker,
      locale: { lang: { placeholder: dateLabel, [single]: '' } } },
    { id: `${picker}-missing-range-label`, component: 'range', picker,
      locale: { lang: { rangePlaceholder: dateRange, [range]: undefined } } }
  ]),
  { id: 'year-explicit-empty-label', component: 'date', picker: 'year',
    locale: emptyYear, placeholder: '' },
  { id: 'year-explicit-range-label', component: 'range', picker: 'year',
    locale: missingYearRange, rangePlaceholder: ['', 'Choose end'] },
  { id: 'date-missing-generic-range-label', component: 'range',
    locale: { lang: { rangePlaceholder: undefined } } },
  { id: 'time-empty-label', component: 'time',
    locale: { lang: { placeholder: dateLabel }, timePickerLocale: { placeholder: '' } } },
  { id: 'time-undefined-label', component: 'time',
    locale: { lang: { placeholder: dateLabel }, timePickerLocale: { placeholder: undefined } } },
  { id: 'time-inherited-label', component: 'time',
    locale: { lang: { placeholder: dateLabel }, timePickerLocale: {} } },
  { id: 'time-undefined-range-label', component: 'time-range',
    locale: {
      lang: { rangePlaceholder: dateRange }, timePickerLocale: { rangePlaceholder: undefined }
    } },
  { id: 'year-range-locale-update', component: 'range', picker: 'year',
    locale: { lang: { rangeYearPlaceholder: ['From year', 'To year'] } },
    updatedLocale: missingYearRange }
];
