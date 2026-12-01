<script module lang="ts">
  export interface ChoiceEditorLengthProfile {
    id: string;
    family: string;
    mode?: string;
    limit: number;
    editor?: string;
    nativeLimit?: number;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import { AutoComplete, ConfigProvider, Select, enUS, type AutoCompleteInput } from '@woodger/antd';

  let { profile }: { profile: ChoiceEditorLengthProfile; } = $props();
  const options = [
    { value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }
  ];
  const theme = { token: { motion: false } };
  let maxLength = $state(untrack(() => profile.limit));
  let value = $state<string>();
  let events = $state<unknown[][]>([]);
  const showSearch = { filterOption: false, onSearch: (text: string) => events.push(['search', text]) };
  const settings = $derived({
    id: 'audit-editor', 'aria-label': 'Audit editor', options, showSearch, maxLength,
    ...(profile.nativeLimit === undefined ? {} : { maxlength: profile.nativeLimit }),
    styles: styleSlots, onChange: reportChange
  });

  /** Records the authored selector setting before translating it to an editor attribute. */
  function styleSlots({ props }: { props: { maxLength?: number; }; }) {
    return { root: { '--author-length': String(props.maxLength) } };
  }

  /** Records model changes in the same ordered event ledger as searching. */
  function reportChange(next: unknown) {
    events.push(['change', next]);
  }

  const components = $derived.by(() => {
    switch (profile.editor) {
      case 'intrinsic': return { input: 'textarea' as const };
      case 'own': return { input: { element: 'textarea' as const, props: { maxlength: 1 } } };
      case 'undefined': return { input: { element: 'textarea' as const, props: { maxlength: undefined } } };
      default: return undefined;
    }
  });
</script>

{#snippet children(control: AutoCompleteInput)}
  <textarea {...control.attributes} {...profile.editor === 'children' ? { maxlength: 1 } : {}}
    use:control.register></textarea>
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  <section class="choice-audit">
    {#if profile.family === 'select'}
      {#if profile.mode === 'multiple'}
        <Select {...settings} mode="multiple" />
      {:else if profile.mode === 'tags'}
        <Select {...settings} mode="tags" />
      {:else}
        <Select {...settings} />
      {/if}
    {:else}
      <AutoComplete {...settings} {value} {components}
        children={profile.editor?.startsWith('children') ? children : undefined} />
    {/if}
    <button type="button" id="shrink" onclick={() => { maxLength = 1; }}>Shrink limit</button>
    <button type="button" id="set-value" onclick={() => { value = 'stored'; }}>Set value</button>
    <output id="audit-events">{JSON.stringify(events)}</output>
  </section>
</ConfigProvider>
