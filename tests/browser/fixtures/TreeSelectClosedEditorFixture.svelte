<script lang="ts">
  import { ConfigProvider, TreeSelect, type TreeSelectInputContext } from '@woodger/antd';
  import {
    closedEditorTreeData, treeSelectClosedEditorCases,
    type ClosedEditorCase, type ClosedEditorProfile
  } from '../choice-closed-editor-driver';

  let { profile }: { profile: ClosedEditorProfile } = $props();
  const settings: ClosedEditorCase = $derived(treeSelectClosedEditorCases[profile]);
  const showSearch = $derived(settings.readonly ? false : {
    searchValue: settings.query,
    autoClearSearchValue: false
  });
  let events = $state<unknown[][]>([]);
</script>

{#snippet replacement({ attributes, register }: TreeSelectInputContext<HTMLTextAreaElement>)}
  <textarea {...attributes} {@attach register}></textarea>
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <TreeSelect id="closed-editor" treeData={closedEditorTreeData} virtual={false}
    transitionName="" style={{ width: 240 }} multiple={settings.query !== undefined}
    open={settings.closed ? false : undefined}
    {showSearch}
    components={settings.textarea ? { input: replacement } : undefined}
    onOpenChange={open => events.push(['open', open])}
    onInputKeyDown={event => events.push(['input', event.key, event.defaultPrevented])}
    onKeyDown={event => events.push(['selector', event.key, event.defaultPrevented])} />
</ConfigProvider>
<output id="closed-editor-events">{JSON.stringify(events)}</output>
