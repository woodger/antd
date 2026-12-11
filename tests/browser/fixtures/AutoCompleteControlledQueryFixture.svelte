<script lang="ts">
  import { untrack } from 'svelte';
  import {
    AutoComplete, ConfigProvider, type AutoCompleteInput, type AutoCompleteOption
  } from '@woodger/antd';
  import {
    controlledQueryOptions, replacementQueryOptions, type ControlledQueryProfile
  } from '../auto-complete/auto-complete-controlled-query-driver';

  let { profile }: { profile: ControlledQueryProfile } = $props();
  let value = $state(untrack(() => profile === 'hidden' ? 'unknown' : 'al'));
  let options = $state.raw(controlledQueryOptions);
  let query = $state<string | undefined>(untrack(() => profile === 'provider' ? 'be' : undefined));
  let events = $state<unknown[][]>([]);

  /** Logs the proposal and accepts a different text in the transform profile. */
  function change(next: string | undefined, option: Partial<AutoCompleteOption> | undefined) {
    events.push(['change', next ?? null, option?.label ?? null]);
    if (profile === 'transform') value = 'cedar';
  }

  /** Records the option chosen from a list filtered by the pending query. */
  function select(next: string, option: AutoCompleteOption) {
    events.push(['select', next, option.label ?? null]);
  }

  /** Records the search callback independently of value acceptance. */
  function search(next: string) {
    events.push(['search', next]);
  }

  const localSearch = { filterOption: true, onSearch: search };
  const provider = $derived(profile === 'provider'
    ? { showSearch: { ...localSearch, searchValue: query } } : undefined);
</script>

{#snippet authoredEditor(control: AutoCompleteInput)}
  <textarea {...control.attributes} use:control.register rows={2}></textarea>
{/snippet}

<form id="controlled-query-form">
  <ConfigProvider select={provider} theme={{ token: { motion: false } }}>
    <AutoComplete id="controlled-query-editor" {value} {options} style={{ width: 260 }}
      open={profile === 'hidden' ? true : undefined}
      showAction={profile === 'hidden' ? undefined : ['focus']} transitionName="" virtual={false}
      allowClear={profile === 'clear' ? { label: 'Clear query' } : false}
      components={profile === 'replace' ? { input: 'textarea' } : undefined}
      children={profile === 'child' ? authoredEditor : undefined}
      showSearch={profile === 'provider' ? undefined : localSearch}
      onChange={change} onSelect={select}
      onClear={() => events.push(['clear'])}
      onOpenChange={open => events.push(['open', open])} />
  </ConfigProvider>
</form>
<button type="button" data-query-command="replace" onclick={() => options = replacementQueryOptions}>
  Replace options
</button>
<button type="button" data-query-command="accept" onclick={() => value = 'cedar'}>Replace value</button>
<button type="button" data-query-command="provider-al" onclick={() => query = 'al'}>Replace query</button>
<button type="button" data-query-command="release" onclick={() => query = undefined}>Release query</button>
<output id="controlled-query-events">{JSON.stringify(events)}</output>
