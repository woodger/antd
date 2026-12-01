<script module lang="ts">
  export interface TreeSelectEditorFocusProfile {
    kind: string;
    initial: boolean;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, TreeSelect, enUS, type TreeSelectInputContext, type TreeSelectRootContext
  } from '@woodger/antd';

  let { profile, native = false }: { profile: TreeSelectEditorFocusProfile; native?: boolean } = $props();
  let autoFocus = $state(untrack(() => profile.initial));
  let tabIndex = $state(-1);
  let events = $state<(string | boolean)[][]>([]);
  const treeData = [{ value: 'node', title: 'Node' }];
  const theme = { token: { motion: false } };
  const showAction: 'focus'[] = ['focus'];
  const rootTabIndex = 3;
  const settings = $derived({
    id: 'focus-owner-field', autoFocus, tabIndex, showAction,
    defaultOpen: profile.kind === 'default-open', disabled: profile.kind === 'disabled',
    ...(native ? { autofocus: false, tabindex: 0 } : {}),
    onOpenChange: (open: boolean) => events.push(['open', open]),
    onFocus: () => events.push(['focus'])
  });

  /** Updates the settings on the already mounted editor. */
  function update() {
    autoFocus = true;
    tabIndex = 4;
  }
</script>

{#snippet editor(context: TreeSelectInputContext<HTMLTextAreaElement>)}
  <textarea {...context.attributes} {@attach node => context.register(node)}></textarea>
{/snippet}

{#snippet root(context: TreeSelectRootContext<HTMLButtonElement>)}
  <button {...context.attributes} {@attach node => context.register(node)} type="button"
    id="focus-owner-field" tabindex={rootTabIndex}>Trigger</button>
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  <TreeSelect {...settings} {treeData}
    components={profile.kind === 'root' ? { root } : profile.kind === 'editor' ? { input: editor }
      : profile.kind === 'own' ? { input: { render: editor, props: { autofocus: false, tabindex: 1 } } } : undefined} />
  <button type="button" id="update-owner-focus" onclick={update}>Update</button>
  <output id="focus-owner-events">{JSON.stringify(events)}</output>
</ConfigProvider>
