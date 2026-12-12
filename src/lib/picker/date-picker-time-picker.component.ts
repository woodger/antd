// The time panel of DatePicker uses date-picker defaults, unlike the standalone TimePicker.
import { createTimePickerComponent } from './time-picker.component';
import { dayjsPickerDates } from './picker-date-operations.engine';

export default createTimePickerComponent(dayjsPickerDates);
