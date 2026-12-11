<script lang="ts">
  import { flushSync } from 'svelte';
  import { AutoComplete, ConfigProvider, type AutoCompleteInput } from '@woodger/antd';
  import { autoCompleteKeyboardOptions, type AutoCompleteOwnerUpdate, type AutoCompleteKeyboardEditor,
    type AutoCompleteKeyboardEvent, type AutoCompleteKeyboardProfile
  } from '../auto-complete/auto-complete-keyboard-driver';

  let { editor, profile }: { editor: AutoCompleteKeyboardEditor; profile: AutoCompleteKeyboardProfile } = $props();
  let revision = $state(0);
  let mounted = $state(true);
  let owner = $state<AutoCompleteOwnerUpdate>({});
  const events: AutoCompleteKeyboardEvent[] = [];
  window.takeAutoCompleteKeyboardEvents = () => events.splice(0);
  window.updateAutoCompleteKeyboardOwner = update => flushSync(() => { owner = { ...owner, ...update }; });

  const preset = $derived(revision && profile.ownerAction === 'replace'
    ? 'replacement' : profile.options ?? 'standard');
  const options = $derived(autoCompleteKeyboardOptions[owner.options ?? preset]);
  const disabled = $derived(owner.disabled ?? profile.initiallyDisabled);
  // Feed the same editor dimensions to both renderers for a prefilled replacement.
  const styles = $derived(editor === 'component' && profile.defaultValue !== undefined
    ? { content: { minHeight: '1lh' } } : undefined);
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
      if (action === 'open' || action === 'close') owner.open = action === 'open';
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
      onClear() { events.push(['clear', current]); },
      showSearch: { onSearch(value: string) { events.push(['search', current, value]); } }
    };
  }
</script>

{#snippet authoredEditor(control: AutoCompleteInput)}
  <input {...control.attributes} use:control.register />
{/snippet}

{#snippet controls()}
  {#if mounted}
    <AutoComplete id="keyboard-editor" aria-label="Suggestions" style={{ width: 240 }}
      open={owner.open ?? profile.controlledOpen} defaultOpen={profile.defaultOpen}
      disabled={profile.disableThroughProvider ? undefined : disabled}
      {options} {styles} backfill={owner.backfill ?? true}
      defaultActiveFirstOption={profile.firstActive} defaultValue={profile.defaultValue}
      value={owner.value ?? profile.value} allowClear={profile.allowClear ? { label: 'Clear' } : undefined}
      virtual={false} transitionName=""
      components={editor === 'component' ? { input: 'input' } : undefined}
      children={editor === 'snippet' ? authoredEditor : undefined}
      {...handlers} />
  {/if}
  <button id="keyboard-outside" type="button">Outside</button>
{/snippet}

{#if profile.disableThroughProvider}
  <ConfigProvider componentDisabled={disabled}>
    {@render controls()}
  </ConfigProvider>
{:else}
  {@render controls()}
{/if}
