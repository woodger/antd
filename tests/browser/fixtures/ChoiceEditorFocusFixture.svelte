<script module lang="ts">
  export interface ChoiceEditorFocusProfile {
    family: string;
    kind: string;
    initial: boolean;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import {
    AutoComplete, ConfigProvider, Pagination, Select, enUS, type AutoCompleteInput
  } from '@woodger/antd';

  let { profile, native = false }: { profile: ChoiceEditorFocusProfile; native?: boolean } = $props();
  const theme = { token: { motion: false } };
  const options = [{ value: 'choice', label: 'Choice' }];
  const showAction = ['focus'] as const;
  let autoFocus = $state(untrack(() => profile.initial));
  let tabIndex = $state(-1);
  let useTextarea = $state(false);
  let events = $state<(string | boolean)[][]>([]);
  const sizeChanger = $derived({
    id: 'settings-field', 'aria-label': 'Focus settings', autoFocus, tabIndex, showAction,
    ...(native ? { autofocus: false, tabindex: 0 } : {}),
    onOpenChange: (open: boolean) => events.push(['open', open]),
    onFocus: () => events.push(['focus'])
  });
  const field = $derived({ ...sizeChanger, options, disabled: profile.kind === 'disabled' });
  const textarea = { input: 'textarea' };
  const ownTextarea = { input: { element: 'textarea', props: { autofocus: false, tabindex: 1 } } };
  const ownRoot = { root: { element: 'input', props: { id: 'settings-field', tabindex: 3 } } };

  /** Changes both settings without remounting the field. */
  function update() {
    autoFocus = true;
    tabIndex = 4;
  }

  /** Keeps the editor mounted after withdrawing the autofocus request. */
  function removeAutoFocus() {
    autoFocus = false;
  }

  /** Replaces only the native editor and records its new focus lifecycle. */
  function switchEditor() {
    events = [];
    useTextarea = true;
  }
</script>

{#snippet textareaChild(control: AutoCompleteInput)}
  <textarea {...control.attributes} use:control.register></textarea>
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  {#if profile.family === 'pagination'}
    <Pagination total={200} showSizeChanger={sizeChanger} pageSizeOptions={[10, 20]} />
  {:else if profile.kind === 'multiple'}
    <Select mode="multiple" {...field} defaultOpen />
  {:else if profile.family === 'select'}
    <Select {...field} components={profile.kind === 'root' ? ownRoot
      : profile.kind === 'intrinsic' || useTextarea ? textarea : undefined} />
  {:else}
    <AutoComplete {...field} components={profile.kind === 'own' ? ownTextarea : undefined}
      children={profile.kind === 'children' ? textareaChild : undefined} />
  {/if}
  <button id="update-settings" type="button" onclick={update}>Update settings</button>
  <button id="remove-autofocus" type="button" onclick={removeAutoFocus}>Remove autofocus</button>
  {#if profile.kind === 'remount'}
    <button id="switch-editor" type="button" onclick={switchEditor}>Switch editor</button>
  {/if}
  <output id="settings-events">{JSON.stringify(events)}</output>
</ConfigProvider>
