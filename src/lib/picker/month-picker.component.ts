import { createDatePickerComponent } from './date-picker';
import { dayjsPickerDates } from './picker-date-operations.engine';

export default createDatePickerComponent(dayjsPickerDates, 'month');
