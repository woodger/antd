import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  Calendar, generateCalendar, type CalendarHeaderRender, type CalendarHeaderRenderInfo, type CalendarProps
} from '@woodger/antd';
import dayjs from 'dayjs';
import CalendarFixtures from '../../browser/fixtures/CalendarFixtures.svelte';
import { calendarDateAdapter } from '../../browser/fixtures/calendar-date-adapter';

describe('Calendar package SSR', () => {
  it('renders the public Dayjs Calendar with range restrictions and native header controls', () => {
    const props: CalendarProps = {
      value: dayjs('2024-09-15'),
      validRange: [dayjs('2024-09-10'), dayjs('2024-09-20')],
      fullscreen: false
    };

    const body = render(Calendar, { props }).body;

    expect(body).toContain('ant-picker-calendar-mini');
    expect(body).toContain('ant-picker-cell-disabled');
    expect(body).toContain('ant-radio-button-input');
    expect(body).toContain('title="2024-09-15"');
  });

  it('creates a custom native Date Calendar without converting its values to Dayjs', () => {
    const CustomCalendar = generateCalendar(calendarDateAdapter);

    const body = render(CustomCalendar, { props: {
      value: new Date('2024-02-29T12:34:56.789Z'),
      mode: 'year',
      fullscreen: false
    } }).body;

    expect(body).toContain('ant-picker-month-panel');
    expect(body).toContain('title="2024-02"');
    expect(body.match(/role="gridcell"/g)).toHaveLength(12);
    expect(body).toContain('aria-selected="true"');
  });

  it('renders the factory calendar with value-producing header and month cells', () => {
    const CustomCalendar = generateCalendar(calendarDateAdapter);
    const value = new Date('2024-02-29T12:34:56.789Z');
    const header = vi.fn((info: CalendarHeaderRenderInfo<Date>) => {
      expectTypeOf(info.value).toEqualTypeOf<Date>();
      return null;
    });
    const headerRender: CalendarHeaderRender<Date> = { render: header };
    const extra = vi.fn(() => 'Unexpected fallback');
    const props: CalendarProps<Date> = {
      value,
      mode: 'year',
      headerRender,
      cellRender: { render: extra },
      fullCellRender: {
        render(current, info) {
          expectTypeOf(current).toEqualTypeOf<Date>();
          expectTypeOf(info.today).toEqualTypeOf<Date>();
          return current.getUTCMonth() === 1 ? ['Month #', 0, false, [info.originNode]] : null;
        }
      }
    };

    const body = render(CustomCalendar, { props }).body.replace(/<!--.*?-->/g, '');

    expect(header).toHaveBeenCalledWith(expect.objectContaining({ value, type: 'year' }));
    expect(extra).not.toHaveBeenCalled();
    expect(body).not.toContain('ant-picker-calendar-header');
    expect(body).not.toContain('ant-picker-calendar-date-content');
    expect(body.match(/role="gridcell"/g)).toHaveLength(12);
    expect(body).toMatch(/Month #0<div class="ant-picker-cell-inner\b[^"]*">Фев<\/div>/);
  });

  it('renders both owned fixture calendars through the built package', () => {
    const body = render(CalendarFixtures).body;

    expect(body).toContain('id="calendar-fixture"');
    expect(body).toContain('fixture-calendar');
    expect(body).toContain('generated-calendar');
    expect(body).toContain('calendar-context');
    expect(body).toContain('2024-02-29T12:34:56.789Z');
  });
});
