export const pickerCellProducerFamilies = ['date', 'date-range', 'datetime', 'time', 'time-range', 'date-clock'] as const;
export type PickerCellProducerFamily = typeof pickerCellProducerFamilies[number];
export const pickerCellProducerClock = '2025-02-21T12:00:00.000Z';
export const pickerCellProducerValue = '2025-02-18T14:30:00';
export const pickerCellProducerViewport = { width: 1280, height: 820 };
export const pickerCellClockFormat = 'hh:mm:ss.SSS A';
export const pickerCellClock = {
  format: pickerCellClockFormat,
  use12Hours: true,
  showMillisecond: true,
  minuteStep: 15,
  secondStep: 15,
  millisecondStep: 500
};

/** Identifies the observed date and time cells independently of their labels. */
export function pickerCellKey(type: string, subType: string | undefined, value: string | number) {
  return (type === 'time' ? subType : type) + ':' + value;
}

const calendarCells = [18, 19, 20, 21, 22].map(day => `date:2025-02-${day}`);
const clockCells = [14, 15, 16, 17, 18].map(hour => 'hour:' + hour);

/** Includes each layout and the combined panel's extended time types. */
export function pickerCellTargets(family: PickerCellProducerFamily) {
  if (family === 'date' || family === 'date-range') return calendarCells;
  if (family === 'datetime') return [...calendarCells, ...clockCells, 'meridiem:pm', 'millisecond:500'];
  return clockCells;
}

/** Assigns a return value to the same logical cell in both frameworks. */
export function pickerCellOutput(key: string) {
  switch (key) {
    case 'date:2025-02-19':
    case 'hour:15':
    case 'millisecond:500': return 'zero';
    case 'date:2025-02-20':
    case 'hour:16': return 'empty';
    case 'date:2025-02-21':
    case 'hour:17': return 'false';
    case 'date:2025-02-22':
    case 'hour:18':
    case 'meridiem:pm': return 'wrap';
    default: return 'origin';
  }
}

interface PickerCellMetadata {
  prefixCls: string;
  today: { toISOString: () => string };
  type: string;
  locale?: { locale: string };
  range?: string;
  subType?: string;
}

/** Records owned metadata and the callback value without serializing React nodes or Snippets. */
export function pickerCellObservation(current: string | number, info: PickerCellMetadata) {
  return {
    current, keys: Object.keys(info), prefixCls: info.prefixCls, today: info.today.toISOString(),
    type: info.type, locale: info.locale?.locale ?? null, range: info.range ?? null,
    subType: info.subType ?? null
  };
}
