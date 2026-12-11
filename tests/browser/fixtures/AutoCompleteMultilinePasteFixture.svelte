<script lang="ts">
  import { flushSync } from 'svelte';
  import { AutoComplete, type AutoCompleteInput } from '@woodger/antd';
  import { autoCompletePasteProfiles } from '../auto-complete/auto-complete-multiline-paste-driver';

  type PasteEvent = [string, number, string | boolean | null];

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = autoCompletePasteProfiles.find(entry => entry.id === query.get('profile'))
    ?? autoCompletePasteProfiles[0];
  const options = [{ value: 'alpha' }, { value: 'beta' }];
  let events = $state<PasteEvent[]>([]);
  let revision = $state(0);
  const settings = $derived(listeners(revision));

  /** Reports the render version even if the tokenizer replaces the current listeners. */
  function listeners(rendered: number) {
    /** Records the text seen by the tokenizer before either query callback. */
    function tokenize(text: string) {
      events.push(['tokenize', rendered, text]);
      if (rendered === 0 && profile.followup === 'replace') {
        flushSync(() => { revision = 1; });
      }
      return text.split(/\r?\n/);
    }

    return {
      tokenSeparators: profile.separators === 'function' ? tokenize
        : profile.separators === 'newline' ? ['\n'] : undefined,
      onChange(text: string | undefined) { events.push(['change', rendered, text ?? null]); },
      showSearch: { filterOption: false, onSearch(text: string) { events.push(['search', rendered, text]); } },
      onOpenChange(open: boolean) { events.push(['open', rendered, open]); }
    };
  }

  /** Reports or cancels paste in the authored editor before forwarding AutoComplete's handler. */
  function paste(event: ClipboardEvent, control: AutoCompleteInput) {
    events.push(['paste', revision, event.clipboardData?.getData('text') ?? null]);
    if (profile.followup === 'cancel') event.preventDefault();
    control.attributes.onpaste?.(event);
  }

  /** Cancels a default editor paste after the internal handler ran. */
  function cancelInAncestor(event: ClipboardEvent) {
    if (profile.followup !== 'cancel' || profile.editor !== 'default') {
      return;
    }
    events.push(['paste', revision, event.clipboardData?.getData('text') ?? null]);
    event.preventDefault();
  }
</script>

{#snippet customEditor(control: AutoCompleteInput)}<textarea {...control.attributes}
  use:control.register onpaste={event => paste(event, control)}></textarea>{/snippet}

<section id="auto-complete-multiline-paste-fixture" onpaste={cancelInAncestor}>
  <AutoComplete aria-label="Paste query" {...settings} {options}
    transitionName="" virtual={false}
    allowClear={profile.followup === 'clear' ? { label: 'Clear paste query' } : false}
    children={profile.editor === 'children' ? customEditor : undefined}
    components={profile.editor === 'component-textarea' ? { input: 'textarea' }
      : profile.editor === 'component-input' ? { input: 'input' } : undefined} />
  <output id="auto-complete-paste-events">{JSON.stringify(events)}</output>
</section>
