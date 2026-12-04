<script lang="ts">
  import { flushSync } from 'svelte';
  import { AutoComplete, type AutoCompleteInput } from '@woodger/antd';
  import { autoCompleteKeyboardOptions, autoCompleteReplacementOptions,
    type AutoCompleteKeyboardEditor, type AutoCompleteKeyboardEvent, type AutoCompleteKeyboardProfile
  } from '../auto-complete/auto-complete-keyboard-driver';

  let { editor, profile }: { editor: AutoCompleteKeyboardEditor; profile: AutoCompleteKeyboardProfile } = $props();
  let revision = $state(0);
  let mounted = $state(true);
  let open = $state<boolean>();
  const events: AutoCompleteKeyboardEvent[] = [];
  window.takeAutoCompleteKeyboardEvents = () => events.splice(0);

  const options = $derived(revision && profile.ownerAction === 'replace'
    ? autoCompleteReplacementOptions : autoCompleteKeyboardOptions);
  const handlers = $derived(callbacks(revision));

  /** Commits the owner reaction inline so the root handles the same native key event. */
  function updateOwner(key: string) {
    const action = profile.ownerAction;
    const trigger = action === 'remove' ? 'Enter' : 'ArrowDown';
    if (!action || key !== trigger || revision) {
      return;
    }

    flushSync(() => {
      revision++;
      if (action === 'open' || action === 'close') open = action === 'open';
      if (action === 'remove') mounted = false;
    });
  }

  /** Identifies which listener handled each operation after a synchronous owner update. */
  function callbacks(current: number) {
    return {
      onInputKeyDown(event: KeyboardEvent) {
        events.push(['input', current, event.key, event.repeat, event.defaultPrevented]);
        updateOwner(event.key);
      },
      onKeyDown(event: KeyboardEvent) {
        events.push(['down', current, event.key, event.repeat, event.defaultPrevented]);
      },
      onKeyUp(event: KeyboardEvent) {
        events.push(['up', current, event.key, event.repeat]);
      },
      onActive(value: string | null) { events.push(['active', current, value]); },
      onChange(value: string | undefined) { events.push(['change', current, value ?? null]); },
      onSelect(value: string) { events.push(['select', current, value]); },
      onOpenChange(value: boolean) { events.push(['open', current, value]); },
      onBlur() { events.push(['blur', current]); },
      showSearch: { onSearch(value: string) { events.push(['search', current, value]); } }
    };
  }
</script>

{#snippet authoredEditor(control: AutoCompleteInput)}
  <input {...control.attributes} use:control.register />
{/snippet}

{#if mounted}
  <AutoComplete id="keyboard-editor" aria-label="Suggestions" style={{ width: 240 }}
    open={open ?? profile.controlledOpen} {options} backfill defaultActiveFirstOption={profile.firstActive}
    virtual={false} transitionName=""
    components={editor === 'component' ? { input: 'input' } : undefined}
    children={editor === 'snippet' ? authoredEditor : undefined}
    {...handlers} />
{/if}
<button id="keyboard-outside" type="button">Outside</button>
