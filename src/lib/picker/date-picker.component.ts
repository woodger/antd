// Only the adapter factory needs to bind a family of pickers to a single calendar.
import type { Dayjs } from 'dayjs';
import { createDatePickerComponent, generatePicker } from './date-picker';
import { dayjsPickerDates } from './picker-date-operations.engine';

const DatePicker: ReturnType<typeof createDatePickerComponent<Dayjs>> & {
  generatePicker: typeof generatePicker;
} = Object.assign(createDatePickerComponent(dayjsPickerDates), { generatePicker });

export default DatePicker;
