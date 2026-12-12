<script lang="ts">
  import { createRawSnippet } from 'svelte';
  import {
    ConfigProvider, Dropdown, Tabs, type DropdownProps, type TabsItem, type TabsMoreProps
  } from '@woodger/antd';
  import {
    getPopupCacheOptions, type PopupCacheCase
  } from '../popup/popup-content-cache-driver';

  let { profile, calls }: { profile: PopupCacheCase; calls?: string[] } = $props();
  const options = $derived(getPopupCacheOptions(profile));
  let open = $state(false);
  let forced = $state<boolean>();
  const forceRender = $derived(forced ?? options.forceRender);
  let fresh = $state<boolean>();
  let revision = $state(0);
  let replaced = $state(false);
  let target = $state<HTMLDivElement>();

  const items = $state<TabsItem[]>(Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: labelFor(index, 0)
  })));
  const commands = $state([{ key: 'action', label: labelFor(0, 0) }]);
  const menu = { items: commands };
  const actions = ['edit', 'open', 'close', 'close-edit', 'replace', 'fresh', 'cached', 'force', 'unforce'];

  /** Applies batched owner changes without interacting with the popup. */
  function update(action: string) {
    switch (action) {
      case 'edit':
        revise();
        break;
      case 'open':
        open = true;
        break;
      case 'close':
        open = false;
        break;
      case 'close-edit':
        revise();
        open = false;
        break;
      case 'replace':
        replaced = true;
        break;
      case 'fresh':
        fresh = true;
        break;
      case 'cached':
        fresh = false;
        break;
      case 'force':
        forced = true;
        break;
      case 'unforce':
        forced = false;
        break;
    }
  }

  /** Edits the existing records so the hidden menu cannot rely on reference replacement. */
  function revise() {
    revision++;
    commands[0].label = labelFor(0, revision);
    for (const [index, item] of items.entries()) {
      item.label = labelFor(index, revision);
    }
  }

  /** Keeps labels similar in width while changing the resolved label value. */
  function labelFor(index: number, current: number) {
    return createRawSnippet(() => ({
      render: () => `<span class="cache-probe-label">Option ${index} / ${current}</span>`
    }));
  }

  /** Selects the same explicit outlet during forced and ordinary mounting. */
  function getPopupContainer(trigger: HTMLElement) {
    return target ?? trigger.ownerDocument.body;
  }

  /** Returns a scalar next to a stable editor Snippet, so cache changes can preserve drafts. */
  function producer(name: string) {
    return {
      render() {
        calls?.push(name);
        return [editor, name + ':' + revision];
      }
    };
  }

  const first = producer('first');
  const second = producer('second');
  const renderer = $derived(replaced ? second : first);
  const dropdown = $derived<DropdownProps['popupRender']>(
    profile.body === 'producer' ? renderer : undefined
  );
  const more = $derived<TabsMoreProps>({
    visible: open,
    trigger: [],
    popupRender: profile.body === 'producer' ? renderer : undefined,
    ...(profile.body === 'overlay' ? { overlay: replaced ? secondOverlay : firstOverlay } : {}),
    forceRender,
    fresh,
    autoDestroy: options.destroy,
    overlayClassName: 'cache-probe-panel',
    getPopupContainer
  });
</script>

<style>
  .cache-stage {
    margin: 120px;
  }
</style>

{#snippet editor()}
  <input aria-label="Cache draft" defaultValue="Initial draft" />
{/snippet}

{#snippet firstOverlay()}
  {@render editor()}first
{/snippet}

{#snippet secondOverlay()}
  {@render editor()}second
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <div id="cache-probe-portal" bind:this={target}></div>
  {#each actions as action (action)}
    <button type="button" id={'cache-action-' + action} onclick={() => update(action)}>
      {action}
    </button>
  {/each}
  <div class="cache-stage">
    {#if profile.widget === 'tabs'}
      <Tabs {items} {more} style="width:180px" />
    {:else}
      <Dropdown {open} trigger={[]} rootClassName="cache-probe-panel" {fresh}
        {forceRender} destroyOnHidden={options.destroy} {getPopupContainer}
        popupRender={dropdown} menu={profile.body === 'menu' ? menu : undefined}>
        <button type="button">Dropdown</button>
      </Dropdown>
    {/if}
  </div>
</ConfigProvider>
