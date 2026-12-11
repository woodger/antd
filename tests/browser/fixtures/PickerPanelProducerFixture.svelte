<script lang="ts">
  import {
    ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS,
    type PickerExtraFooter, type PickerPanelRender
  } from '@woodger/antd';
  import dayjs, { type Dayjs } from 'dayjs';
  import { createRawSnippet, untrack } from 'svelte';
  import { pickerFooterScalar, pickerPanelProducerValue, type PickerPanelProducerCase } from './picker-panel-producer-cases';

  let { profile, initiallyOpen = false, capture }: {
    profile: PickerPanelProducerCase;
    initiallyOpen?: boolean;
    capture?: string[];
  } = $props();
  const calls = untrack(() => capture ?? []);
  const selected = dayjs(pickerPanelProducerValue);
  const range: [Dayjs, Dayjs] = [selected, selected.add(1, 'day')];
  const theme = { token: { motion: false } };
  let open = $state(untrack(() => initiallyOpen));
  let revision = $state(0);
  let snapshot = $state<string[]>([]);
  const mode = $derived(revision ? 'month' : 'date');
  /** Constructs a stable renderer pair with either fixed or live owner data. */
  function createRenderers(fixedRevision?: number): {
    panelRender: PickerPanelRender;
    renderExtraFooter: PickerExtraFooter;
  } {
    return {
      panelRender: {
        /** Keeps the origin intact when it is included in the produced content. */
        render(origin) {
          const version = fixedRevision ?? revision;
          calls.push('panel:' + version);
          if (profile.panel === 'empty') return null;
          if (profile.panel === 'replace') return 0;
          if (profile.panel === 'origin') return origin;
          const marker = createRawSnippet(() => ({
            render: () => `<b data-panel-producer>Panel ${version}</b>`
          }));
          return [marker, [origin]];
        }
      },
      renderExtraFooter: {
        /** Emits a focusable control in the rich case and records the exact panel mode. */
        render(panelMode) {
          const version = fixedRevision ?? revision;
          calls.push('footer:' + panelMode + ':' + version);
          if (profile.footer !== 'markup') return pickerFooterScalar(profile.footer);
          const button = createRawSnippet(() => ({
            render: () => `<button type="button" data-produced-footer-button>Footer ${panelMode} ${version}</button>`
          }));
          return [button, [' / ', 0]];
        }
      }
    };
  }
  const liveRenderers = createRenderers();
  const fixedRenderers = [createRenderers(0), createRenderers(1)];
  const renderers = $derived(profile.lifecycle === 'renderer' ? fixedRenderers[revision] : liveRenderers);
  const shared = $derived({
    ...renderers, open, needConfirm: profile.confirm, showNow: false,
    'aria-label': 'Produced picker'
  });
</script>

<button id="panel-producer-open" type="button" onclick={() => { open = true; }}>Open</button>
<button id="panel-producer-close" type="button" onclick={() => { open = false; }}>Close</button>
<button id="panel-producer-update" type="button" onclick={() => { revision = 1; }}>Update</button>
<button id="panel-producer-read" type="button" onclick={() => {
  snapshot = [...new Set(calls.splice(0))];
}}>Read</button>
<output id="panel-producer-log" hidden>{JSON.stringify(snapshot)}</output>

<ConfigProvider locale={enUS} {theme}>
  {#if profile.family === 'date'}
    <DatePicker {...shared} value={selected} {mode} />
  {:else if profile.family === 'date-range'}
    <RangePicker {...shared} value={range} mode={[mode, mode]} />
  {:else if profile.family === 'time'}
    <TimePicker {...shared} value={selected} />
  {:else}
    <TimeRangePicker {...shared} value={range} />
  {/if}
</ConfigProvider>
