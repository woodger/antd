<script lang="ts">
  import { ConfigProvider, DatePicker, TimePicker, enUS, type DatePickerTagContext } from '@woodger/antd';
  import dayjs, { type Dayjs } from 'dayjs';
  import { createRawSnippet } from 'svelte';
  import { on } from 'svelte/events';
  import reference from '../../reference/ant-design-picker-tag-producer-reference.json';

  let { family, responsive = false }: { family: 'date' | 'time'; responsive?: boolean; } = $props();
  const initial = reference.dates.map(date => dayjs(date));
  const theme = { token: { motion: false } };
  let value = $state.raw<Dayjs[] | null>(initial);
  let events = $state.raw<unknown[][]>([]);
  const tagRender = { render: produce };

  /** Composes the formatted date and a scalar alongside an accessible remove button. */
  function produce(info: DatePickerTagContext) {
    const button = createRawSnippet(() => ({
      render: () => `<button type="button" aria-label="Remove selected date" data-produced-picker-tag>${info.label}</button>`,
      /** Keeps pointer activation from changing focus and wires the real remove action. */
      setup(node) {
        if (!(node instanceof HTMLButtonElement)) {
          throw new Error('Missing the authored picker button');
        }
        const stop = on(node, 'mousedown', event => {
          event.preventDefault();
          event.stopPropagation();
        });
        const remove = on(node, 'click', info.onClose);
        return () => {
          stop();
          remove();
        };
      }
    }));

    return [button, [false, 0]] as const;
  }

  const shared = $derived({
    name: 'picker-tags', 'aria-label': 'Picker tags', style: 'width:100%', value, tagRender,
    format: family === 'time' ? 'HH:mm' : 'YYYY/MM/DD',
    maxTagCount: responsive ? 'responsive' as const : 1,
    onCalendarChange: (next: Dayjs[], text: string[], info: unknown) => {
      events = [...events, ['calendar', next.map(date => initial.indexOf(date)), text, info]];
    },
    onChange: (next: Dayjs[] | null, text: string[] | null) => {
      events = [...events, ['change', next?.map(date => initial.indexOf(date)) ?? null, text]];
      value = next;
    },
    onOpenChange: (open: boolean) => { events = [...events, ['open', open]]; }
  });
</script>

<ConfigProvider locale={enUS} {theme}>
  <form aria-label="Picker form" style:width={responsive ? '125px' : '420px'}>
    {#if family === 'time'}
      <TimePicker multiple {...shared} />
    {:else}
      <DatePicker multiple {...shared} />
    {/if}
  </form>
</ConfigProvider>
<output id="picker-tag-events" hidden>{JSON.stringify(events)}</output>
