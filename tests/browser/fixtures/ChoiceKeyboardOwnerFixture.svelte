<script lang="ts">
  import { flushSync } from 'svelte';
  import { AutoComplete, ConfigProvider, Select, TreeSelect,
    type TreeSelectChangeInfo, type TreeSelectInputContext } from '@woodger/antd';
  import { choiceKeyboardOptions, type ChoiceKeyboardEditor, type ChoiceKeyboardEvent,
    type ChoiceKeyboardOption, type ChoiceKeyboardProfile, type ChoiceValue } from '../choice-keyboard-owner-driver';

  let { profile, editor }: { profile: ChoiceKeyboardProfile; editor: ChoiceKeyboardEditor } = $props();
  const SelectField = Select<string, 'multiple' | 'tags' | undefined, ChoiceKeyboardOption>;
  const TreeField = TreeSelect<ChoiceValue, ChoiceKeyboardOption>;
  const CompleteField = AutoComplete<ChoiceKeyboardOption>;
  const events: ChoiceKeyboardEvent[] = [];
  const styles = { content: { minHeight: '1lh' } };

  let revision = $state(0);
  let mounted = $state(true);
  let open = $state<boolean>();
  let selection = $state<string[]>();

  const settings = $derived(profile.settings);
  const options = $derived(choiceKeyboardOptions(profile, revision > 0));
  const handlers = $derived(callbacks(revision));
  const value = $derived(settings.update === 'selection' ? selection ?? ['alpha', 'beta'] : undefined);
  const common = $derived({
    ...handlers.common,
    id: 'choice-keyboard-editor',
    'aria-label': 'Choices',
    open: open ?? settings.open,
    disabled: settings.update === 'disable' && revision > 0,
    styles,
    style: { width: 260 },
    virtual: false,
    transitionName: '',
    showSearch: { searchValue: settings.search, onSearch: handlers.onSearch }
  });
  window.takeChoiceOwnerEvents = () => events.splice(0);

  /** Commits the owner reaction during the input hook, before the same event bubbles. */
  function updateOwner(key: string) {
    if (revision || key !== settings.trigger) {
      return;
    }

    flushSync(() => {
      revision++;
      if (settings.update === 'open') open = true;
      if (settings.update === 'close' || settings.update === 'disable') open = false;
      if (settings.update === 'remove') mounted = false;
      if (settings.update === 'selection') selection = ['alpha'];
    });
  }

  /** Identifies the listener that handled each phase even if the owner rewired the callbacks. */
  function callbacks(current: number) {
    return {
      common: {
        onInputKeyDown(event: KeyboardEvent) {
          events.push(['input', current, event.key, event.defaultPrevented]);
          updateOwner(event.key);
        },
        onKeyDown(event: KeyboardEvent) { events.push(['down', current, event.key, event.defaultPrevented]); },
        onKeyUp(event: KeyboardEvent) { events.push(['up', current, event.key]); },
        onOpenChange(visible: boolean) { events.push(['open', current, visible]); },
        onBlur() { events.push(['blur', current]); }
      },
      onActive(value: string | null) { events.push(['active', current, value]); },
      onSearch(value: string) { events.push(['search', current, value]); },
      onSelect(value: string | number, option?: Partial<ChoiceKeyboardOption>) {
        events.push(['select', current, value, option?.marker ?? null]);
      },
      onDeselect(value: string | number, option?: Partial<ChoiceKeyboardOption>) {
        events.push(['deselect', current, value, option?.marker ?? null]);
      },
      selectChange(value: ChoiceValue, option?: Partial<ChoiceKeyboardOption> | Partial<ChoiceKeyboardOption>[]) {
        const marker = Array.isArray(option) ? option.map(item => item.marker ?? null) : option?.marker ?? null;
        events.push(['change', current, value ?? null, marker]);
      },
      treeChange(value: ChoiceValue, _labels: unknown, extra: TreeSelectChangeInfo) {
        events.push(['change', current, value ?? null, extra.triggerValue ?? null]);
      }
    };
  }

  /** A closed selector leaves Escape available to its ancestors during the owner update. */
  function recordWindowEscape(event: KeyboardEvent) {
    if (event.key === 'Escape') events.push(['window', event.key, event.defaultPrevented]);
  }
</script>

{#snippet treeInput(context: TreeSelectInputContext)}
  <input {...context.attributes} {@attach context.register} />
{/snippet}

<svelte:window onkeydown={recordWindowEscape} />
<ConfigProvider theme={{ token: { motion: false } }}>
  {#if mounted}
    {#if profile.family === 'tree-select'}
      <TreeField {...common} treeData={options} multiple={profile.mode === 'multiple'} {value}
        components={editor === 'replacement' ? { input: treeInput } : undefined}
        onChange={handlers.treeChange}
        onSelect={handlers.onSelect} onDeselect={handlers.onDeselect} />
    {:else if profile.family === 'auto-complete'}
      <CompleteField {...common} {options} components={editor === 'replacement' ? { input: 'input' } : undefined}
        onChange={handlers.selectChange} onSelect={handlers.onSelect} onActive={handlers.onActive} />
    {:else}
      <SelectField {...common} {options} {value} mode={profile.mode === 'single' ? undefined : profile.mode}
        components={editor === 'replacement' ? { input: 'input' } : undefined}
        onChange={handlers.selectChange} onSelect={handlers.onSelect} onDeselect={handlers.onDeselect}
        onActive={handlers.onActive} />
    {/if}
  {/if}
  <button id="choice-keyboard-outside" type="button">Outside</button>
</ConfigProvider>
