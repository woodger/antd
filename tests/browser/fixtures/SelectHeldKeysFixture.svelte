<script lang="ts">
  import { onMount } from 'svelte';
  import { ConfigProvider, Select, TreeSelect, type TreeSelectInputContext } from '@woodger/antd';
  import { selectKeyOptions, type SelectKeyEvent, type SelectKeyProfile } from '../select/select-held-keys-driver';

  let { profile }: { profile: SelectKeyProfile; } = $props();
  type Option = typeof selectKeyOptions[number];
  const SelectField = Select<string, 'multiple' | 'tags' | undefined, Option>;
  const TreeField = TreeSelect<string[], Option>;
  const events: SelectKeyEvent[] = [];
  let generation = $state(0);
  const options = $derived(selectKeyOptions.filter(option => profile.mode !== 'tags' || !option.disabled));

  /** Records whether the selector leaves text editing shortcuts to the browser. */
  function onKeyDown(event: KeyboardEvent) {
    events.push(['down', event.key, event.repeat]);
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      events.push(['shortcut', event.key, event.defaultPrevented]);
    }
  }

  const fieldProps = $derived({
    id: 'key-editor',
    open: profile.open,
    defaultValue: profile.selected ? options.map(option => option.value) : undefined,
    virtual: false,
    style: { width: 240 },
    onInputKeyDown: (event: KeyboardEvent) => events.push(['input', event.key, event.repeat]),
    onKeyDown,
    onKeyUp: profile.recordKeyUp === false ? undefined
      : (event: KeyboardEvent) => events.push(['up', event.key, event.repeat]),
    onChange: (value: string[] | string | undefined) => events.push(['change', value]),
    onSelect: (value: string | number) => events.push(['select', value]),
    onDeselect: (value: string | number) => events.push(['deselect', value])
  });

  onMount(() => {
    window.takeSelectKeyEvents = () => events.splice(0);
  });
</script>

{#snippet treeInput(context: TreeSelectInputContext)}
  <input {...context.attributes} {@attach context.register} />
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  {#key generation}
    {#if profile.tree}
      <TreeField {...fieldProps} components={profile.customInput ? { input: treeInput } : undefined}
        multiple treeData={options} showSearch={{}} />
    {:else}
      <SelectField {...fieldProps}
        components={profile.customInput ? { input: profile.customInput } : undefined}
        showSearch={profile.trackCaret ? { filterOption: false } : {}}
        mode={profile.mode} {options} />
    {/if}
  {/key}
  <button id="key-outside" type="button" onclick={() => generation++}>Outside</button>
</ConfigProvider>
