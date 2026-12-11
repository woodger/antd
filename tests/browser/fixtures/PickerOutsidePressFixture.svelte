<script lang="ts">
  import type { Snippet } from 'svelte';
  import dayjs, { type Dayjs } from 'dayjs';
  import {
    ConfigProvider, DatePicker, Popover, RangePicker, Select, Slider,
    TimePicker, TimeRangePicker, Tooltip
  } from '@woodger/antd';
  import type { PickerOutsideProfile } from '../picker/picker-outside-press-driver';

  let { profile }: { profile: PickerOutsideProfile } = $props();
  let open = $state(true);
  let events = $state<string[]>([]);
  const theme = { token: { motion: false } };
  const first = dayjs('2025-06-18T10:15:00');
  const datePair: [Dayjs, Dayjs] = [first, dayjs('2025-06-24T11:15:00')];
  const timePair: [Dayjs, Dayjs] = [first, dayjs('2025-06-18T11:15:00')];
  const settings = $derived({
    open,
    classNames: { popup: { root: 'picker-press-primary' } },
    onOpenChange: setVisibility,
    onFocus: () => { events.push('focus'); },
    onBlur: () => { events.push('blur'); },
    onCalendarChange: () => { events.push('calendar'); },
    onChange: () => { events.push('change'); },
    panelRender: profile.peer === 'owned' ? { render: wrapPanel } : undefined,
    needConfirm: true
  });

  /** Records requests whether the owner accepts or keeps the panel open. */
  function setVisibility(next: boolean) {
    events.push(next ? 'open' : 'close');
    if (profile.accept) open = next;
  }

  /** Gives the portaled popover an anchor inside the picker panel. */
  function wrapPanel(content: Snippet) {
    return [owned, content];
  }
</script>

{#snippet owned()}
  <Popover open trigger={[]} unique={false} getPopupContainer={node => node.ownerDocument.body}>
    {#snippet content()}
      <button id="picker-press-peer" type="button" onmousedown={event => event.preventDefault()}>
        Owned control
      </button>
    {/snippet}
    <span>Owned trigger</span>
  </Popover>
{/snippet}

<ConfigProvider {theme}>
  <div id="picker-press-stage" style:margin="65px 45px">
    {#if profile.family === 'date'}
      <DatePicker {...settings} defaultValue={first} />
    {:else if profile.family === 'date-range'}
      <RangePicker {...settings} defaultValue={datePair} />
    {:else if profile.family === 'time'}
      <TimePicker {...settings} defaultValue={first} format="HH:mm" />
    {:else if profile.family === 'time-range'}
      <TimeRangePicker {...settings} defaultValue={timePair} format="HH:mm" />
    {:else}
      <Select {open} onOpenChange={setVisibility} style={{ width: '210px' }}
        classNames={settings.classNames} options={[{ value: 'alpha', label: 'Alpha' }]} />
    {/if}
  </div>
  {#if profile.peer === 'neighbors'}
    <div
      style:position="absolute"
      style:top="365px"
      style:left="665px"
    >
      <Tooltip open trigger={[]} unique={false} getPopupContainer={node => node.ownerDocument.body}>
        {#snippet title()}
          <button id="picker-press-peer" type="button">Tooltip peer</button>
        {/snippet}
        <span>Tooltip trigger</span>
      </Tooltip>
    </div>
    <div id="picker-press-range"
      style:position="absolute"
      style:top="513px"
      style:left="665px"
      style:width="255px"
    >
      <Slider range defaultValue={[30, 65]} tooltip={false}
        ariaLabelForHandle={['First', 'Last']} />
    </div>
  {:else if profile.peer === 'picker'}
    <div
      style:position="absolute"
      style:top="70px"
      style:left="690px"
    >
      <DatePicker open defaultValue={first}
        classNames={{ popup: { root: 'picker-press-neighbor' } }} />
    </div>
  {/if}
  <div
    style:position="absolute"
    style:top="640px"
    style:left="760px"
  >
    <button id="picker-press-outside" type="button"
      onmousedown={event => event.preventDefault()}>Outside target</button>
    <button id="picker-press-focus" type="button">Focus outside</button>
  </div>
  <output id="picker-press-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
