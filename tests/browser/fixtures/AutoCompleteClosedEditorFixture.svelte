<script lang="ts">
  import { AutoComplete, ConfigProvider } from '@woodger/antd';
  import {
    autoCompleteClosedEditorCases, closedEditorOptions,
    type AutoCompleteClosedEditorProfile, type ClosedEditorCase
  } from '../choice-closed-editor-driver';

  let { profile }: { profile: AutoCompleteClosedEditorProfile } = $props();
  const settings: ClosedEditorCase = $derived(autoCompleteClosedEditorCases[profile]);
  let events = $state<unknown[][]>([]);
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <AutoComplete id="closed-editor" options={closedEditorOptions}
    style={{ width: 240 }} transitionName="" virtual={false}
    open={settings.closed ? false : undefined} value={settings.query}
    showSearch={{ filterOption: false }}
    components={settings.componentInput ? { input: settings.componentInput } : undefined}
    onOpenChange={open => events.push(['open', open])}
    onInputKeyDown={event => events.push(['input', event.key, event.defaultPrevented])}
    onKeyDown={event => events.push(['selector', event.key, event.defaultPrevented])} />
</ConfigProvider>
<output id="closed-editor-events">{JSON.stringify(events)}</output>
