<script lang="ts">
  import { untrack } from 'svelte';
  import { AutoComplete, ConfigProvider, type AutoCompleteOption, type SelectInputContext }
    from '@woodger/antd';
  import { nullableCompletionOptions, type NullableCompletionEditor }
    from '../auto-complete/auto-complete-null-value-driver';

  let { editor, initial = { value: null, defaultValue: 'stored default' } }: {
    editor: NullableCompletionEditor;
    initial?: { value?: string | null; defaultValue?: string | null; };
  } = $props();
  const TextAreaCompletion = AutoComplete<AutoCompleteOption, HTMLDivElement, HTMLTextAreaElement>;
  let value = $state(untrack(() => initial.value));
  let events = $state<(string | boolean | undefined)[][]>([]);

  /** Records public notifications without accepting controlled edits. */
  function record(...event: (string | boolean | undefined)[]) {
    events.push(event);
  }

  const completionProps = $derived({
    id: 'nullable-completion', name: 'query', 'aria-label': 'Nullable completion',
    value, defaultValue: initial.defaultValue, options: nullableCompletionOptions,
    style: { width: 240 },
    showSearch: { onSearch: (text: string) => record('search', text) },
    onChange: (next: string | undefined, option?: Partial<AutoCompleteOption>) =>
      record('change', next, option?.value),
    onSelect: (next: string, option: AutoCompleteOption) => record('select', next, option.value),
    onOpenChange: (open: boolean) => record('open', open)
  });
</script>

{#snippet textareaInput({ attributes, register }: SelectInputContext<HTMLTextAreaElement>)}
  {@const { value, ...rest } = attributes}
  <textarea {...rest} {value} name="query" rows={3} {@attach register}></textarea>
{/snippet}

<form id="nullable-completion-form">
  <ConfigProvider theme={{ token: { motion: false } }}>
    {#if editor === 'textarea'}
      <TextAreaCompletion {...completionProps} components={{ input: textareaInput }} />
    {:else}
      <AutoComplete {...completionProps} />
    {/if}
  </ConfigProvider>
</form>
<button id="nullable-completion-seed" type="button" onclick={() => { value = 'seed'; }}>Set text</button>
<button id="nullable-completion-null" type="button" onclick={() => { value = null; }}>Clear value</button>
<button id="nullable-completion-release" type="button" onclick={() => { value = undefined; }}>
  Release value
</button>
<output id="nullable-completion-events">{JSON.stringify(events)}</output>
