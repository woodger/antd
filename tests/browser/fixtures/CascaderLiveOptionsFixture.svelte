<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import { Cascader, ConfigProvider, type CascaderOption, type SelectInputContext } from '@woodger/antd';
  import { cascaderLiveCases, cascaderMissingPath, makeCascaderOptions, type CascaderLiveCase,
    type CascaderLiveProfile } from '../cascader/cascader-live-options-driver';

  let { profile }: { profile: CascaderLiveProfile } = $props();
  const settings: CascaderLiveCase = $derived(cascaderLiveCases[profile]);
  const Control = Cascader<CascaderOption, boolean>;
  const controlled = untrack(() => settings.keepMissingValue ? cascaderMissingPath : undefined);
  let options = $state.raw(makeCascaderOptions());
  let events = $state<unknown[][]>([]);

  /** Lets the owner replace options inside the confirmation event. */
  function editorKey(event: KeyboardEvent) {
    if (settings.updateOnEnter && event.key === 'Enter') {
      events.push(['owner']);
      flushSync(() => { options = makeCascaderOptions(settings.update); });
    }
  }
</script>

{#snippet editor({ attributes, register }: SelectInputContext<HTMLInputElement>)}
  <input {...attributes} {@attach register} />
{/snippet}

<button id="cascader-live-update" type="button" onclick={() => options = makeCascaderOptions(settings.update)}>
  Update options
</button>
<button id="cascader-live-restore" type="button" onclick={() => options = makeCascaderOptions()}>
  Restore options
</button>
<ConfigProvider theme={{ token: { motion: false } }} direction={settings.rtl ? 'rtl' : 'ltr'}>
  <Control id="cascader-live-editor" {options} value={controlled} defaultOpen showSearch
    style={{ width: 260 }} multiple={settings.multiple} changeOnSelect={settings.changeOnSelect}
    components={settings.customInput ? { input: editor } : undefined} onInputKeyDown={editorKey}
    onChange={(value, selected) => events.push(['change', value, selected])}
    onOpenChange={open => events.push(['open', open])}
    onBlur={() => events.push(['blur'])} />
</ConfigProvider>
<output id="cascader-live-events">{JSON.stringify(events)}</output>
