<script lang="ts">
  import { Cascader, ConfigProvider } from '@woodger/antd';
  import {
    closedEditorCases, closedEditorOptions, type ClosedEditorCase, type ClosedEditorProfile
  } from '../cascader/cascader-closed-editor-driver';

  let { profile }: { profile: ClosedEditorProfile } = $props();
  const settings: ClosedEditorCase = $derived(closedEditorCases[profile]);
  let events = $state<unknown[][]>([]);
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <Cascader id="closed-editor" options={closedEditorOptions}
    style={{ width: 240 }} transitionName=""
    open={settings.closed ? false : undefined}
    showSearch={settings.readonly ? false : { searchValue: settings.query }}
    components={settings.textarea ? { input: 'textarea' } : undefined}
    onOpenChange={open => events.push(['open', open])}
    onInputKeyDown={event => events.push(['input', event.key, event.defaultPrevented])}
    onKeyDown={event => events.push(['selector', event.key, event.defaultPrevented])} />
</ConfigProvider>
<output id="closed-editor-events">{JSON.stringify(events)}</output>
