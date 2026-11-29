<script lang="ts">
  import dayjs from 'dayjs';
  import {
    ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS
  } from '@woodger/antd';
  import {
    pickerPortalCases, pickerPortalText, pickerPortalValue
  } from './picker-portal-cases';
  import './picker-portal.css';

  const params = new URLSearchParams(typeof window === 'undefined' ? '' : location.search);
  const name = params.get('sample') ?? 'plain';
  const entry = pickerPortalCases.find(item => item.name === name);
  if (!entry) throw new Error('Unknown picker portal case');

  const sample = entry;
  const base = dayjs(pickerPortalValue);
  const pair: [typeof base, typeof base] = [base, base.add(1, 'day')];
  const theme = { cssVar: { key: 'picker-portal' }, token: { motion: params.has('motion') } };
  let target = $state<HTMLDivElement>();
  let changes = $state(0);
  const transitionName = params.get('transition');
  const options = {
    ...sample.props,
    style: 'width:100%',
    ...(transitionName === null ? {} : { transitionName }),
    ...(params.has('standard') ? {} : { panelRender: content }),
    classNames: { popup: { root: 'motion-audit-popup' } },
    styles: { popup: { root: sample.dropdownStyle } },
    getPopupContainer: (trigger: HTMLElement) => target ?? trigger.ownerDocument.body,
    onChange: () => { changes += 1; }
  };
</script>

{#snippet content()}
  <div class="picker-portal-content" data-wrap={sample.wrap || undefined}>
    <input aria-label="Portal editor draft" value="Draft in the panel" />
    <button type="button">Portal command</button>
    {#if sample.wrap}<p>{pickerPortalText}</p>{/if}
  </div>
{/snippet}

<section id="picker-portal-fixture">
  <div style={sample.frame}>
    <div class="picker-portal-target" bind:this={target} style={sample.portal}>
      {#if sample.scroll}<div class="picker-portal-scroll-spacer"></div>{/if}
    </div>
  </div>
  <div class="picker-portal-stage" style={sample.stage}>
    <ConfigProvider locale={enUS} direction={sample.rtl ? 'rtl' : 'ltr'} {theme}>
      {#if sample.entry === 'range'}
        <RangePicker {...options} defaultValue={pair} />
      {:else if sample.entry === 'time-range'}
        <TimeRangePicker {...options} defaultValue={pair} />
      {:else if sample.entry === 'time'}
        <TimePicker {...options} defaultValue={base} />
      {:else if sample.entry === 'date-time'}
        <DatePicker {...options} defaultValue={base} picker="time" />
      {:else}
        <DatePicker {...options} defaultValue={base} />
      {/if}
    </ConfigProvider>
  </div>
  <output aria-label="Portal picker changes">{changes}</output>
</section>
