<script module lang="ts">
  export interface ChoiceFocusActionProfile {
    id: string;
    family: string;
    focus?: boolean;
    clickOnly?: boolean;
    empty?: boolean;
    multiple?: boolean;
    controlled?: boolean;
    editor?: string;
    pointer?: boolean;
    pointerTarget?: string;
    searchable?: boolean;
    disabled?: boolean;
  }
</script>

<script lang="ts">
  import { AutoComplete, ConfigProvider, Select, enUS, type AutoCompleteInput } from '@woodger/antd';

  let { profile }: { profile: ChoiceFocusActionProfile; } = $props();
  const theme = { token: { motion: false } };
  const options = [{ value: 'alpha', label: 'Alpha' }];
  let ownerOpen = $state(false);
  let events = $state<unknown[][]>([]);

  /** Records the public callbacks in their order within the focus or pointer action. */
  function record(...event: unknown[]) {
    events.push(event);
  }

  /** Records the exact authored action in semantic props. */
  function styleSlots({ props }: { props: { showAction?: readonly string[] } }) {
    return {
      root: { '--focus-action': String(props.showAction) },
      ...(profile.pointerTarget === 'editor'
        ? { input: { width: 160, height: 20, pointerEvents: 'auto' } } : {})
    };
  }

  const settings = $derived({
    id: 'focus-audit-field', 'aria-label': 'Focus audit', options: profile.empty ? [] : options,
    ...(profile.focus ? { showAction: ['focus'] as const } : profile.clickOnly
      ? { showAction: ['click'] as const } : {}),
    ...(profile.controlled ? { open: ownerOpen } : {}),
    ...(profile.disabled ? { disabled: true } : {}),
    ...(profile.empty ? { notFoundContent: '' } : {}),
    ...(profile.pointerTarget === 'editor' ? { style: { width: 220 } } : {}),
    showSearch: Boolean(profile.searchable) || profile.editor === 'textarea'
      || profile.multiple || profile.family === 'auto-complete',
    onOpenChange: (open: boolean) => record('open', open),
    onFocus: () => record('focus'), onBlur: () => record('blur'), styles: styleSlots
  });
  const components = $derived(profile.editor === 'root'
    ? { root: { element: 'input' as const, props: { type: 'text', role: 'combobox' } } }
    : profile.editor === 'textarea' ? { input: 'textarea' as const } : undefined);
</script>

{#snippet children(control: AutoCompleteInput)}
  <textarea {...control.attributes} use:control.register></textarea>
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  <section class="focus-audit">
    <button type="button" id="before">Before</button>
    {#if profile.family === 'select'}
      {#if profile.multiple}
        <Select {...settings} {components} mode="multiple" />
      {:else}
        <Select {...settings} {components} />
      {/if}
    {:else}
      <AutoComplete {...settings} {components}
        children={profile.editor === 'children' ? children : undefined} />
    {/if}
    <button type="button" id="after">After</button>
    <button type="button" id="accept" onclick={() => { ownerOpen = true; }}>Accept</button>
    <output id="focus-events">{JSON.stringify(events)}</output>
  </section>
</ConfigProvider>
