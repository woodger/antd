<script lang="ts">
  import { ConfigProvider, Select } from '@woodger/antd';
  import {
    selectClosedEditorCases, selectClosedEditorOptions,
    type ClosedEditorCase, type SelectClosedEditorProfile
  } from '../choice-closed-editor-driver';

  let { profile }: { profile: SelectClosedEditorProfile } = $props();
  const settings: ClosedEditorCase = $derived(selectClosedEditorCases[profile]);
  const showSearch = $derived(settings.readonly ? false : {
    searchValue: settings.query,
    autoClearSearchValue: false,
    filterOption: false as const
  });
  let events = $state<unknown[][]>([]);
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <Select id="closed-editor" options={selectClosedEditorOptions}
    style={{ width: 240 }} transitionName="" virtual={false}
    open={settings.closed ? false : undefined}
    mode={settings.query === undefined ? undefined : 'multiple'}
    {showSearch}
    components={settings.componentInput ? { input: settings.componentInput } : undefined}
    onOpenChange={open => events.push(['open', open])}
    onInputKeyDown={event => events.push(['input', event.key, event.defaultPrevented])}
    onKeyDown={event => events.push(['selector', event.key, event.defaultPrevented])} />
</ConfigProvider>
<output id="closed-editor-events">{JSON.stringify(events)}</output>
