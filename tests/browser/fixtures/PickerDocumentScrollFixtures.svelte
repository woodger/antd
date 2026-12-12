<script lang="ts">
  import type { Snippet } from 'svelte';
  import dayjs from 'dayjs';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS }
    from '@woodger/antd';

  const query = new URLSearchParams(window.location.search);
  const kind = query.get('kind');
  const date = dayjs('2026-05-14T10:24:30');
  const range: [typeof date, typeof date] = [date, date.add(3, 'hour')];
  const rangeId = { start: 'picker-scroll-field', end: 'picker-scroll-end' };
  let actions = $state(0);
  const options = {
    needConfirm: true,
    getPopupContainer: query.get('container') === 'body' ? () => document.body : undefined,
    panelRender: panel
  };
</script>

{#snippet panel(content: Snippet)}
  <div style="position:relative">
    <button type="button" data-scroll-first
      style="
        position:absolute;
        top:2px;
        left:2px;
        z-index:1
      ">Top action</button>
    <button type="button" data-scroll-action onclick={() => actions++}
      style="
        position:absolute;
        bottom:2px;
        left:2px;
        z-index:1
      ">Bottom action</button>
    {@render content()}
  </div>
{/snippet}

<ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
  <section id="picker-document-scroll-fixture" style="
    position:absolute;
    left:520px;
    top:48px
  ">
    {#if kind === 'range'}
      <RangePicker {...options} id={rangeId} defaultValue={range} />
    {:else if kind === 'time'}
      <TimePicker {...options} id="picker-scroll-field" defaultValue={date} />
    {:else if kind === 'time-range'}
      <TimeRangePicker {...options} id={rangeId} defaultValue={range} />
    {:else}
      <DatePicker {...options} id="picker-scroll-field" defaultValue={date}
        showTime={kind === 'datetime'} />
    {/if}
  </section>
</ConfigProvider>
<button type="button" id="picker-scroll-outside" style="
  position:fixed;
  top:8px;
  right:8px
">
  Outside picker
</button>
<output id="picker-scroll-actions" style="
  position:fixed;
  right:8px;
  top:40px
">{actions}</output>
