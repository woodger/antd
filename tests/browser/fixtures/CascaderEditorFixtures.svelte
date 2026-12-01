<script lang="ts">
  import {
    Cascader, ConfigProvider, enUS, type CascaderPath, type SelectInputComponent, type SelectInputContext
  } from '@woodger/antd';
  import { flushSync } from 'svelte';

  type Editor = HTMLInputElement | HTMLTextAreaElement;
  type Path = CascaderPath<string | number>;
  type Choice = { value: string | number; label: string; probe?: string; };
  type Profile = 'single' | 'multiple' | 'controlled' | 'tag' | 'trigger' | 'snippet'
    | 'keys-input' | 'keys-textarea';
  const Single = Cascader<Choice, false, 'value', Editor>;
  const Multiple = Cascader<Choice, true, 'value', Editor>;
  const Textarea = Cascader<Choice, false, 'value', HTMLTextAreaElement>;
  let { profile, initiallyOpen = false }: {
    profile: Profile;
    initiallyOpen?: boolean;
  } = $props();
  const options: readonly Choice[] = [
    { value: 0, label: 'Origin', probe: 'a' }, { value: 'other', label: 'Other' }
  ];
  const theme = { token: { motion: false } };
  const rtl = $derived(profile === 'multiple' || profile === 'trigger');
  const search = $derived({
    ...(profile === 'controlled' ? { searchValue: 'Or' } : {}),
    ...(profile === 'multiple' ? { autoClearSearchValue: false } : {}),
    onSearch: searchChanged
  });
  let value = $state.raw<Path>();
  let values = $state.raw<readonly Path[]>([['other']]);
  let phase = $state(false);
  let replacement = $state(false);
  const inputTag = $derived(replacement || profile === 'keys-input' ? 'input' : 'textarea');
  let blocked = $state(false);
  let defaultInput = $state(false);
  let removeOnSearch = $state(false);
  let attached = $state(true);
  let editor = $state<Editor>();
  let control = $state<{ focus: (options?: FocusOptions) => void; blur: () => void; }>();
  let ledger = $state.raw<unknown[][]>([]);
  let refs = $state.raw<unknown[]>([]);
  const common = $derived({
    options, id: 'probe-path', class: 'probe-cascader', 'aria-label': 'Select path',
    style: { width: 280 }, disabled: blocked, defaultOpen: initiallyOpen, placeholder: 'Find path',
    styles: { input: { borderColor: 'rgb(210, 30, 40)' } }, classNames: { input: 'probe-semantic' },
    showSearch: search,
    onOpenChange: (open: boolean) => log('open', open), onClear: () => log('clear'),
    onInputKeyDown: observeKey,
    ...(initiallyOpen ? {
      onKeyDown: (event: KeyboardEvent) => log('selector-keydown', event.key,
        event.currentTarget instanceof HTMLDivElement),
      onKeyUp: (event: KeyboardEvent) => log('selector-keyup', event.key,
        event.currentTarget instanceof HTMLDivElement),
      onMouseDown: (event: MouseEvent) => log('selector-mousedown',
        event.currentTarget instanceof Element && event.currentTarget.matches('.ant-cascader-dropdown'))
    } : {})
  });
  let field = $derived<SelectInputComponent<Editor> | undefined>(defaultInput ? undefined
    : profile === 'tag' ? 'textarea'
    : {
      element: inputTag,
      props: {
        name: 'query', 'data-authored-editor': '',
        ...(inputTag === 'textarea' ? { rows: phase ? 3 : 2 } : {}),
        ...(profile === 'keys-textarea' ? { value: 'Top\nBottom' } : {}),
        style: { width: phase ? 125 : 96, color: phase ? 'rgb(49, 90, 124)' : 'rgb(20, 65, 90)' },
        placeholder: 'Authored filter',
        oninput: (event: Event & { currentTarget: Editor; }) => log('own-input', event.currentTarget.value),
        onkeydown: (event: KeyboardEvent) => log('own-key', event.key)
      },
      ref: observeRef
    });

  /** Records pointer and input callbacks before any owner updates. */
  function log(...event: unknown[]) {
    ledger = [...ledger, event];
  }

  /** Lets an owner close the entire field while the editor is dispatching a search. */
  function searchChanged(text: string) {
    log('search', text);
    if (removeOnSearch) flushSync(() => { attached = false; });
  }

  /** Captures caret prevention at the public hook before menu navigation. */
  function observeKey(event: KeyboardEvent) {
    if (profile.startsWith('keys-')) log('key', event.key, event.defaultPrevented);
    else log('key', event.key);
  }

  /** Captures whether the node's authored styles are ready when its ref runs. */
  function observeRef(node: Editor | null) {
    refs = [...refs, node ? [node.tagName, node.style.width] : null];
  }

  /** Compares returned options with the exact objects supplied by the caller. */
  function sameChoices(path: Path, choices: (Choice | undefined)[] | undefined) {
    return path.every((segment, index) => options.find(option => option.value === segment) === choices?.[index]);
  }

  /** Accepts the ordinary selection and records the original option identity. */
  function changePath(path: Path | undefined, choices: (Choice | undefined)[] | undefined) {
    log('change', path ?? null, path ? sameChoices(path, choices) : choices === undefined);
    value = path;
  }

  /** Accepts a set of paths without cloning its option data for the callback. */
  function changePaths(paths: readonly Path[], choices: (Choice | undefined)[][]) {
    log('change', paths, paths.every((path, index) => sameChoices(path, choices[index])));
    values = paths;
  }
</script>

{#snippet authored({ attributes, register }: SelectInputContext<HTMLTextAreaElement>)}
  <textarea {...attributes} name="query" rows={2} data-snippet-editor
    {@attach element => register({
      nativeElement: element, inputElement: element,
      focus: options => { log('delegate-focus'); element.focus(options); },
      blur: () => { log('delegate-blur'); element.blur(); }
    })}></textarea>
{/snippet}

<ConfigProvider direction={rtl ? 'rtl' : 'ltr'} locale={enUS} {theme}>
  <form id="probe-form" onsubmit={event => { event.preventDefault(); log('submit'); }}>
    <div id="probe-field">
      {#if !attached}
        <span>Field removed</span>
      {:else if profile === 'multiple'}
        <Multiple {...common} multiple value={values} onChange={changePaths}
          components={{ input: field }} bind:inputElement={editor} bind:this={control} />
      {:else if profile === 'trigger'}
        <Single {...common} {value} onChange={changePath} components={{ input: field }}>
          {#snippet children(props)}
            <button type="button" data-authored-trigger onclick={props.onClick}
              onkeydown={props.onKeyDown} onkeyup={props.onKeyUp} aria-expanded={props.open}
              aria-controls={props['aria-controls']}>Choose with trigger</button>
          {/snippet}
        </Single>
      {:else if profile === 'snippet'}
        <Textarea {...common} {value} onChange={changePath}
          components={{ input: defaultInput ? undefined : authored }}
          bind:inputElement={editor} bind:this={control} />
      {:else}
        <Single {...common} {value} onChange={changePath} components={{ input: field }}
          bind:inputElement={editor} bind:this={control} />
      {/if}
    </div>
    <button id="probe-styles" type="button" onclick={() => { phase = true; }}>styles</button>
    <button id="probe-replace" type="button" onclick={() => { replacement = true; }}>replace</button>
    <button id="probe-disable" type="button" onclick={() => { blocked = true; }}>disable</button>
    <button id="probe-default" type="button" onclick={() => { defaultInput = true; }}>default</button>
    <button id="probe-remove-on-search" type="button" onclick={() => { removeOnSearch = true; }}>remove</button>
    <button id="probe-focus" type="button" onclick={() => control?.focus()}>focus</button>
    <button id="probe-blur" type="button" onclick={() => control?.blur()}>blur</button>
  </form>
</ConfigProvider>
<output id="probe-events">{JSON.stringify(ledger)}</output>
<output id="probe-refs">{JSON.stringify(refs)}</output>
<output id="probe-bound">{editor?.tagName ?? ''}</output>
