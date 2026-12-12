<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import {
    ConfigProvider, DatePicker, Input, Mentions, TimePicker, enUS, TextArea, InputPassword,
    InputSearch, RangePicker, TimeRangePicker
  } from '@woodger/antd';
  import type { InputContent } from '@woodger/antd';
  import type { AffixGroup } from '../input/input-affix-content-driver';

  let { group }: { group: AffixGroup; } = $props();
  let revision = $state(0);
  let events = $state<string[]>([]);
  const start = dayjs('2026-10-11T09:05:00');
  const end = dayjs('2026-10-14T14:10:00');
  const dates: [Dayjs, Dayjs] = [start, end];
  const theme = { token: { motion: false } };
  const prefix = $derived(adorn('Prefix'));
  const suffix = $derived(adorn('Suffix'));
  const allowClear = $derived({ clearIcon: adorn('Clear') });

  function adorn(label: string): readonly InputContent[] {
    return [`${label} ${revision}: `, [false, [0, ' ', marker], null]];
  }

  function record(event: string) {
    events.push(event);
  }

  function recordDates(values: Dayjs[] | null) {
    const formattedDates = values?.map(value => value.format('YYYY-MM-DD')).join(',') ?? '';
    record(`multiple:${formattedDates}`);
  }
</script>

{#snippet marker()}<strong data-affix-fragment
  style:display="inline-block"
  style:line-height="1">mark</strong>{/snippet}

<ConfigProvider locale={enUS} {theme}
  inputSearch={{ searchIcon: adorn('Search') }}
  mentions={{ allowClear: { clearIcon: adorn('Mention clear') } }}
  timePicker={{ suffixIcon: adorn('Clock'), allowClear: { clearIcon: adorn('Time clear') } }}
  rangePicker={{ separator: adorn('Provider separator') }}>
  <main data-affix-fixture={group}>
    <button type="button" data-revise-affixes onclick={() => { revision = 1; }}>
      Revise affixes
    </button>
    {#if group === 'editors'}
      <section data-affix-case="input">
        <Input defaultValue="Input draft" {prefix} {suffix} {allowClear}
          onClear={() => record('input:clear')} />
      </section>
      <section data-affix-case="textarea">
        <TextArea defaultValue="Area draft" {allowClear} onClear={() => record('area:clear')} />
      </section>
      <section data-affix-case="mentions">
        <Mentions defaultValue="Mention draft" onClear={() => record('mentions:clear')} />
      </section>
      <section data-affix-case="password">
        <InputPassword defaultValue="Password draft" {prefix} {suffix}
          iconRender={visible => adorn(visible ? 'Hide' : 'Show')}
          visibilityToggle={{ onVisibleChange: visible => record(`password:${visible}`) }} />
      </section>
      <section data-affix-case="search">
        <InputSearch defaultValue="Search draft" {prefix}
          onSearch={(value, _, info) => record(`search:${info?.source}:${value}`)} />
      </section>
      <section data-affix-case="search-button">
        <InputSearch defaultValue="Button draft" enterButton={adorn('Submit')}
          onSearch={(value, _, info) => record(`search-button:${info?.source}:${value}`)} />
      </section>
    {:else}
      <section data-affix-case="date">
        <DatePicker defaultValue={start} {prefix} suffixIcon={suffix} {allowClear}
          prevIcon={adorn('Previous month')} nextIcon={adorn('Next month')}
          superPrevIcon={adorn('Previous year')} superNextIcon={adorn('Next year')}
          onChange={value => record(`date:${value?.format('YYYY-MM-DD')}`)} />
      </section>
      <section data-affix-case="range">
        <RangePicker defaultValue={dates} {prefix} suffixIcon={suffix} {allowClear}
          separator={adorn('Local separator')} open={false} onClear={() => record('range:clear')} />
      </section>
      <section data-affix-case="time">
        <TimePicker defaultValue={start} format="HH:mm" {prefix} open={false}
          onClear={() => record('time:clear')} />
      </section>
      <section data-affix-case="time-range">
        <TimeRangePicker defaultValue={dates} format="HH:mm" {prefix} open={false}
          onClear={() => record('time-range:clear')} />
      </section>
      <section data-affix-case="multiple">
        <DatePicker defaultValue={dates} multiple removeIcon={adorn('Remove')}
          open={false} onChange={recordDates} />
      </section>
    {/if}
    <output data-affix-events>{events.join('|')}</output>
  </main>
</ConfigProvider>
