<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { Calendar, ConfigProvider, enUS, type CalendarHeaderRenderInfo } from '@woodger/antd';
  import source from './ant-design-calendar-css-object-reference.json';

  const { settings } = source;
  const calendar = { ...settings.provider, styles: () => settings.provider.styles };
  const theme = { token: { motion: false } };
  const defaultValue = dayjs(settings.date);
  const customDate = dayjs(settings.customDate);
  const classNames = {
    root: 'probe-root',
    header: 'probe-header',
    body: 'probe-body',
    content: 'probe-content',
    item: 'probe-item',
    itemContent: 'probe-item-content'
  };
  let phase = $state(0);
  let styles = $derived(settings.phases[phase]);
  let events = $state<string[]>([]);

  function append(name: string, type: string, date: Dayjs, detail = '') {
    events.push(name + ':' + type + ':' + date.format('YYYY-MM-DD') + detail);
  }
</script>

{#snippet customHeader({ onChange }: CalendarHeaderRenderInfo)}
  <button id="probe-custom-select" onclick={() => onChange(customDate)}>Choose date</button>
{/snippet}

{#snippet customCell(date: Dayjs)}
  <span class="probe-custom-cell">{date.date()}</span>
{/snippet}

{#snippet cellDetail(date: Dayjs)}
  <span class="probe-cell-detail">{date.date()}</span>
{/snippet}

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {calendar} {theme} locale={enUS}>
  <input id="probe-draft" aria-label="Outside draft" value="Initial draft" />
  {#each ['month', 'year', 'custom'] as name (name)}
    <section id={'probe-' + name} style="width:440px;
      margin-block:8px">
      <Calendar {defaultValue} mode={name === 'year' ? 'year' : 'month'} fullscreen={false}
        showWeek={name === 'month'} {classNames} styles={() => styles.slots} style={styles.direct}
        headerRender={name === 'custom' ? customHeader : undefined}
        fullCellRender={name === 'custom' ? customCell : undefined}
        cellRender={name === 'custom' ? undefined : cellDetail}
        onPanelChange={(date, mode) => append(name, 'panel', date, ':' + mode)}
        onChange={date => append(name, 'change', date)}
        onSelect={(date, info) => append(name, 'select', date, ':' + info.source)} />
    </section>
  {/each}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
