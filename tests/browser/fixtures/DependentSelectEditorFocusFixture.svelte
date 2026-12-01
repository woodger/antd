<script module lang="ts">
  export interface DependentSelectFocusProfile {
    family: string;
    kind: string;
    initial: boolean;
  }

  export interface CascaderFocusSequence {
    id: string;
    autoFocus?: boolean;
    textarea?: boolean;
    own?: boolean;
    children?: boolean;
    popup?: boolean;
    nested?: boolean;
    open?: boolean;
    multiple?: boolean;
  }
</script>

<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import {
    Cascader, ConfigProvider, TreeSelect, enUS,
    type CascaderTriggerInfo, type TreeSelectInputContext, type TreeSelectRootContext
  } from '@woodger/antd';

  let { profile, native = false, sequence }: {
    profile: DependentSelectFocusProfile;
    native?: boolean;
    sequence?: CascaderFocusSequence;
  } = $props();
  let autoFocus = $state(untrack(() => profile.initial));
  let tabIndex = $state(-1);
  let events = $state<unknown[][]>([]);
  let replaced = $state(false);
  const treeData = [{ value: 'node', title: 'Node' }];
  const options = [{ value: 'node', label: 'Node' }];
  const selection = [['node']];
  const theme = { token: { motion: false } };
  const showAction: 'focus'[] = ['focus'];
  const rootTabIndex = 3;
  const settings = $derived({
    id: 'focus-owner-field', autoFocus, tabIndex, showAction,
    defaultOpen: profile.kind === 'default-open', disabled: profile.kind === 'disabled',
    ...(native ? { autofocus: false, tabindex: 0 } : {}),
    onOpenChange: (open: boolean) => events.push(['open', open]),
    onFocus: (event: FocusEvent) => record('focus', event)
  });
  const cascaderControls = $derived({
    ...settings,
    open: sequence?.open,
    onBlur: sequence ? (event: FocusEvent) => record('blur', event) : undefined,
    getPopupContainer: sequence?.nested ? placeInside : undefined,
    popupRender: sequence?.popup ? popup : undefined,
    children: profile.kind === 'children' || sequence?.children ? trigger : undefined
  });
  const components = $derived.by(() => {
    if (profile.kind === 'own') {
      return { input: { element: 'textarea', props: { autofocus: false, tabindex: 1 } } };
    }
    if (sequence?.own) {
      return { input: { element: 'textarea', props: {
        onfocus: (event: FocusEvent) => record('own-focus', event),
        onblur: (event: FocusEvent) => record('own-blur', event)
      } } };
    }
    return profile.kind === 'editor' || sequence?.textarea || replaced ? { input: 'textarea' } : undefined;
  });

  /** Records the native payload while the callback still has a currentTarget. */
  function record(name: string, event: FocusEvent) {
    events.push(sequence
      ? [name, elementInfo(event.currentTarget), elementInfo(event.target), elementInfo(event.relatedTarget)]
      : [name]);
  }

  /** Projects visible identities shared by the source and native implementations. */
  function elementInfo(target: EventTarget | null) {
    return target instanceof Element ? [target.localName, target.id] : null;
  }

  /** Updates the settings on the already mounted editor. */
  function update() {
    autoFocus = true;
    tabIndex = 4;
  }

  /** Exercises a popup in the trigger's DOM subtree. */
  function placeInside(trigger: HTMLElement) {
    return trigger;
  }
</script>

{#snippet editor(context: TreeSelectInputContext<HTMLTextAreaElement>)}
  <textarea {...context.attributes} {@attach node => context.register(node)}></textarea>
{/snippet}

{#snippet root(context: TreeSelectRootContext<HTMLButtonElement>)}
  <button {...context.attributes} {@attach node => context.register(node)} type="button"
    id="focus-owner-field" tabindex={rootTabIndex}>Trigger</button>
{/snippet}

{#snippet trigger(context: CascaderTriggerInfo)}
  <button type="button" id="focus-owner-field" tabindex={rootTabIndex} onclick={context.onClick}>Trigger</button>
{/snippet}

{#snippet popup(menu: Snippet)}
  <div>
    {@render menu()}
    <button type="button" id="popup-focus">Popup button</button>
  </div>
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  {#if profile.family === 'tree-select'}
    <TreeSelect {...settings} {treeData}
      components={profile.kind === 'root' ? { root } : profile.kind === 'editor' ? { input: editor }
        : profile.kind === 'own' ? { input: { render: editor, props: { autofocus: false, tabindex: 1 } } } : undefined} />
  {:else if sequence?.multiple}
    <Cascader {...cascaderControls} {options} {components} multiple defaultValue={selection} />
  {:else}
    <Cascader {...cascaderControls} {options} {components} />
  {/if}
  <button type="button" id="update-owner-focus" onclick={update}>Update</button>
  <button type="button" id="replace-owner-editor" onclick={() => { replaced = true; }}>Replace editor</button>
  <output id="focus-owner-events">{JSON.stringify(events)}</output>
</ConfigProvider>
