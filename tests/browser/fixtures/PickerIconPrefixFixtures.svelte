<script lang="ts">
  import dayjs from 'dayjs';
  import {
    ConfigProvider, DatePicker, TimePicker, RangePicker, TimeRangePicker
  } from '@woodger/antd';
  import {
    pickerIconDate, pickerIconEndDate, pickerIconProfiles, pickerIconTheme
  } from '../picker/picker-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = pickerIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? pickerIconProfiles[0];
  const prefixCls = profile.id === 'canonical' ? undefined : profile.component;
  const theme = params?.has('zero-runtime') ? { ...pickerIconTheme, zeroRuntime: true } : pickerIconTheme;
  const start = dayjs(`${pickerIconDate}T09:05:00`);
  const end = dayjs(`${pickerIconEndDate}T14:10:00`);
  const dates: [typeof start, typeof end] = [start, end];
  let namespace = $state('glyph');
  let reset = $state(false);
  const activePrefix = $derived(reset ? 'anticon' : namespace);
  let events = $state<string[]>([]);

  /** Makes duplicate clear or removal events visible in the public callback log. */
  function record(event: string) {
    events = [...events, event];
  }
</script>

<style>
  .fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
</style>

{#snippet authoredSuffix()}
  <svg data-authored-picker-icon width="13" height="13" viewBox="0 0 13 13">
    <circle cx="6.5" cy="6.5" r="4" />
  </svg>
{/snippet}
{#snippet authoredClear()}<span data-authored-picker-clear>×</span>{/snippet}

<main id="picker-icon-prefix-fixture" data-picker-icons={activePrefix}>
  <input id="picker-icon-namespace" aria-label="Picker icon prefix" bind:value={namespace} />
  <button type="button" id="picker-default-icons" onclick={() => { reset = true; }}>
    Use default namespace
  </button>
  <output id="picker-icon-events">{events.join('|')}</output>
  <ConfigProvider prefixCls={profile.root} iconPrefixCls={namespace} direction={profile.direction}
    {theme} csp={{ nonce: 'picker-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={reset ? 'anticon' : ''}>
      <div class="fields">
        <div id="picker-icon-date">
          <DatePicker {prefixCls} defaultValue={start} open={false}
            onChange={value => record(value === null ? 'date:empty' : 'date:value')} />
        </div>
        <div id="picker-icon-range">
          <RangePicker {prefixCls} defaultValue={dates} open={false} />
        </div>
        <div id="picker-icon-time">
          <TimePicker {prefixCls} defaultValue={start} open={false} />
        </div>
        <div id="picker-icon-time-range">
          <TimeRangePicker {prefixCls} defaultValue={dates} open={false}
            onChange={value => record(value === null ? 'time-range:empty' : 'time-range:value')} />
        </div>
        <div id="picker-icon-multiple">
          <DatePicker {prefixCls} multiple defaultValue={dates} open={false}
            onChange={value => record(`multiple:${value?.map(day => day.format('YYYY-MM-DD')).join(',') ?? ''}`)} />
        </div>
        <div id="picker-icon-authored">
          <DatePicker {prefixCls} defaultValue={start} open={false} suffixIcon={authoredSuffix}
            allowClear={{ clearIcon: authoredClear }} />
        </div>
      </div>
    </ConfigProvider>
  </ConfigProvider>
</main>
