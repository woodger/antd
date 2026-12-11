<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { createRawSnippet, type Snippet } from 'svelte';
  import {
    Calendar, ConfigProvider, enUS, type CalendarCellRenderInfo,
    type CalendarHeaderRender, type CalendarHeaderRenderInfo, type CalendarProps
  } from '@woodger/antd';
  import {
    calendarProducerCustomValue, calendarProducerDisabled, calendarProducerOutput, calendarProducerValue
  } from '../calendar-render-producer-driver';

  let { full = false }: { full?: boolean; } = $props();
  const defaultValue = dayjs(calendarProducerValue);
  const customValue = dayjs(calendarProducerCustomValue);
  const theme = { token: { motion: false } };
  const cellMarkers = new Map<string, Snippet>();
  let events = $state<string[]>([]);

  /** Records timestamp and source after an action using a rendered control. */
  function record(kind: string, date: Dayjs, detail?: string) {
    events.push([kind, date.toISOString(), detail].filter(Boolean).join(':'));
  }

  /** Reuses the authored snippet when a reactive read produces identical metadata. */
  function cellMarker(metadata: string) {
    const existing = cellMarkers.get(metadata);
    if (existing) {
      return existing;
    }

    const marker = createRawSnippet(() => ({
      render: () => `<em data-produced-cell="${metadata}">Cell </em>`
    }));
    cellMarkers.set(metadata, marker);
    return marker;
  }

  /** Leaves cell selection to Calendar even when the authored contents are empty. */
  function renderCell(current: Dayjs, info: CalendarCellRenderInfo) {
    const key = current.format(info.type === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM');
    switch (calendarProducerOutput(key)) {
      case 'zero': return 0;
      case 'empty': return null;
      case 'false': return false;
      case 'wrap': {
        const metadata = [current.toISOString(), info.today.format('YYYY-MM-DD'),
          info.prefixCls, info.type, info.locale.locale].join('|');
        const marker = cellMarker(metadata);
        return [marker, [info.originNode], [' / ', 0]];
      }
      default: return info.originNode;
    }
  }

  const cellRender = {
    /** Makes a secondary renderer call in full mode visible. */
    render(current, info) {
      return full ? 'Unexpected fallback' : renderCell(current, info);
    }
  } satisfies NonNullable<CalendarProps['cellRender']>;
  const fullCellRender = { render: renderCell };

  /** Binds the current header controls to the state supplied by Calendar. */
  function headerControls(info: CalendarHeaderRenderInfo) {
    const value = info.value.toISOString();
    return createRawSnippet(() => ({
      render: () => `<div data-produced-header="${info.type}" data-value="${value}">
        <button type="button" data-action="mode">Change mode</button>
        <button type="button" data-action="date">Change date</button></div>`,
      /** Keeps the installed handlers tied to this authored header. */
      setup(node) {
        const onClick = (event: Event) => {
          if (!(event.target instanceof HTMLButtonElement)) {
            return;
          }

          const action = event.target.dataset.action;
          if (action === 'mode') {
            info.onTypeChange('year');
          }
          else if (action === 'date') {
            info.onChange(customValue);
          }
        };
        node.addEventListener('click', onClick);
        return () => node.removeEventListener('click', onClick);
      }
    }));
  }
  const headerRender: CalendarHeaderRender = {
    /** Removes the standard header even when the producer returns no content. */
    render(info) {
      return full ? null : headerControls(info);
    }
  };
</script>

<section id="calendar-render-producer">
  <ConfigProvider locale={enUS} {theme}>
    <Calendar {defaultValue} fullscreen={false} showWeek {cellRender} {headerRender}
      fullCellRender={full ? fullCellRender : undefined}
      disabledDate={date => date.format('YYYY-MM-DD') === calendarProducerDisabled}
      onPanelChange={(date, mode) => record('panel', date, mode)}
      onChange={date => record('change', date)}
      onSelect={(date, info) => record('select', date, info.source)} />
  </ConfigProvider>
  <output data-producer-events>{JSON.stringify(events)}</output>
</section>
