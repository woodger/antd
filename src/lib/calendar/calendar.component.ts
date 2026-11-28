import CalendarRoot from './Calendar.svelte';
import { generateCalendar } from './calendar';

const Calendar: typeof CalendarRoot & {
  generateCalendar: typeof generateCalendar;
} = Object.assign(CalendarRoot, { generateCalendar });
type Calendar = CalendarRoot;

export default Calendar;
