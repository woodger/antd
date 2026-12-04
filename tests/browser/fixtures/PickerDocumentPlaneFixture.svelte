<script lang="ts">
  import dayjs from 'dayjs';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS } from '@woodger/antd';
  import { pickerDocumentValue, type PickerDocumentCase } from '../picker-document-plane-driver';

  let { profile }: { profile: PickerDocumentCase } = $props();
  const initial = dayjs(pickerDocumentValue);
  const pair: [typeof initial, typeof initial] = [initial, initial.add(1, 'day')];
  const rangeIds = { start: 'picker-document-start', end: 'picker-document-end' };
  const theme = { token: { motion: false } };
  let actions = $state(0);

  const pickerProps = $derived({
    needConfirm: true,
    style: { width: '100%' },
    panelRender: content,
    popupAlign: profile.align,
    styles: profile.popupZoom ? { popup: { root: { zoom: profile.popupZoom } } } : undefined,
    getPopupContainer: profile.container ? container : undefined
  });

  /** Resolves the explicit body or scrolling portal from the actual picker. */
  function container(trigger: HTMLElement) {
    if (profile.container === 'local') {
      const host = trigger.closest<HTMLElement>('#picker-document-stage');
      if (host) return host;
    }
    return trigger.ownerDocument.body;
  }
</script>

{#snippet content()}
  <div id="picker-document-panel">
    <input id="picker-document-draft" aria-label="Panel draft" value="Authored input" />
    <button type="button" id="picker-document-action" onclick={() => { actions++; }}>Lower action</button>
  </div>
{/snippet}

<ConfigProvider locale={enUS} {theme}>
  {#if profile.kind === 'range'}
    <RangePicker {...pickerProps} id={rangeIds} defaultValue={pair} />
  {:else if profile.kind === 'time-range'}
    <TimeRangePicker {...pickerProps} id={rangeIds} defaultValue={pair} />
  {:else if profile.kind === 'time'}
    <TimePicker {...pickerProps} id="picker-document-start" defaultValue={initial} />
  {:else}
    <DatePicker {...pickerProps} id="picker-document-start" defaultValue={initial} />
  {/if}
</ConfigProvider>
<output id="picker-document-actions">{actions}</output>
