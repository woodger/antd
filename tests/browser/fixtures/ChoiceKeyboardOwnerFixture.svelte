<script lang="ts">
  import { flushSync } from 'svelte';
  import { AutoComplete, Cascader, ConfigProvider, Select, TreeSelect,
    type CascaderValue, type TreeSelectChangeInfo, type TreeSelectInputContext } from '@woodger/antd';
  import { choiceKeyboardOptions, type ChoiceKeyboardEditor, type ChoiceKeyboardEvent,
    type ChoiceKeyboardMarker, type ChoiceKeyboardOption, type ChoiceKeyboardProfile, type ChoiceValue }
    from '../choice-keyboard-owner-driver';

  let { profile, editor }: { profile: ChoiceKeyboardProfile; editor: ChoiceKeyboardEditor } = $props();
  const SelectField = Select<string, 'multiple' | 'tags' | undefined, ChoiceKeyboardOption>;
  const TreeField = TreeSelect<ChoiceValue, ChoiceKeyboardOption>;
  const CompleteField = AutoComplete<ChoiceKeyboardOption>;
  const CascaderField = Cascader<ChoiceKeyboardOption, boolean, 'value'>;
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
  const paths = $derived(value?.map(item => [item]));
  const common = $derived({
    ...handlers.common,
    id: 'choice-keyboard-editor',
    'aria-label': 'Choices',
    open: open ?? settings.open,
    disabled: settings.update === 'disable' && revision > 0,
    styles,
    style: { width: 260 },
    ...(profile.family === 'cascader' ? {} : { virtual: false }),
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

  type OptionPath = (ChoiceKeyboardOption | undefined)[];

  /** Reads the revision of each record while keeping single and multiple path shapes. */
  function pathMarkers(options: ChoiceKeyboardOption | OptionPath | OptionPath[] | undefined): ChoiceKeyboardMarker {
    if (Array.isArray(options)) return options.map(pathMarkers);
    return options?.marker ?? null;
  }

  /** Identifies the listener that handled each phase even if the owner rewired the callbacks. */
  function callbacks(current: number) {
    return {
      common: {
        onInputKeyDown(event: KeyboardEvent) {
          events.push(['input', current, event.key, event.defaultPrevented]);
          updateOwner(event.key);
        },
        onKeyDown(event: KeyboardEvent) {
          if (profile.family === 'cascader'
            && !(event.currentTarget instanceof HTMLElement && event.currentTarget.matches('.ant-select'))) {
            throw new Error('Cascader keydown must keep the selector as its current target');
          }
          events.push(['down', current, event.key, event.defaultPrevented]);
        },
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
      selectChange(this: unknown, value: ChoiceValue,
        option?: Partial<ChoiceKeyboardOption> | Partial<ChoiceKeyboardOption>[]) {
        if (profile.family === 'select' && this !== undefined) {
          throw new Error('Select onChange must be called without a receiver');
        }
        const marker = Array.isArray(option) ? option.map(item => item.marker ?? null) : option?.marker ?? null;
        events.push(['change', current, value ?? null, marker]);
      },
      treeChange(value: ChoiceValue, _labels: unknown, extra: TreeSelectChangeInfo) {
        events.push(['change', current, value ?? null, extra.triggerValue ?? null]);
      },
      cascaderChange(value: CascaderValue<boolean, string> | undefined, options?: OptionPath | OptionPath[]) {
        events.push(['change', current, value ?? null, pathMarkers(options)]);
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
    {:else if profile.family === 'cascader'}
      <CascaderField {...common} {options} value={paths} multiple={profile.mode === 'multiple'}
        components={editor === 'replacement' ? { input: 'input' } : undefined}
        onChange={handlers.cascaderChange} />
    {:else}
      <SelectField {...common} {options} {value} mode={profile.mode === 'single' ? undefined : profile.mode}
        components={editor === 'replacement' ? { input: 'input' } : undefined}
        onChange={handlers.selectChange} onSelect={handlers.onSelect} onDeselect={handlers.onDeselect}
        onActive={handlers.onActive} />
    {/if}
  {/if}
  <button id="choice-keyboard-outside" type="button">Outside</button>
</ConfigProvider>
