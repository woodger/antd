<script lang="ts">
  import {
    ConfigProvider, Dropdown, Popover, Select, Tooltip,
    type DropdownMenuClickInfo, type DropdownOpenChangeInfo
  } from '@woodger/antd';
  import { flushSync } from 'svelte';
  import {
    readOverlayClick, type OverlayClickEvent, type OverlayClickProfile
  } from '../dropdown/dropdown-overlay-click-driver';

  let { profile, outsideMount = false }: {
    profile: OverlayClickProfile;
    outsideMount?: boolean;
  } = $props();
  let events = $state<OverlayClickEvent[]>([]);
  let mounted = $state(true);
  let open = $state(true);
  let updated = $state(false);
  const isCommand = $derived(profile.startsWith('command'));
  const isNested = $derived(profile.startsWith('nested'));
  const items = [{ key: 'run', label: 'Run command' }];
  const options = [{ value: 'a', label: 'Choose Alpha' }];
  const actions = ['passive', 'prevent', 'stop', 'replace', 'remove'];

  /** Applies cancellation or a synchronous owner change before the click bubbles. */
  function handleContent(action: string, event: MouseEvent) {
    events.push(['content', action]);
    if (action === 'prevent') event.preventDefault();
    if (action === 'stop') event.stopPropagation();
    if (action === 'replace') flushSync(() => { updated = true; });
    if (action === 'remove') flushSync(() => { mounted = false; });
  }

  /** Replaces the listener or removes the owner from inside the Menu callback. */
  function handleCommand({ key }: DropdownMenuClickInfo) {
    events.push(['command', String(key)]);
    flushSync(() => {
      if (profile === 'command-removed') mounted = false;
      else updated = true;
    });
  }

  /** Accepts only command closure, keeping passive click effects observable. */
  function handleOpenChange(visible: boolean, { source }: DropdownOpenChangeInfo) {
    events.push(['request', visible, source]);
    if (source === 'menu') open = visible;
  }

  /** Logs public motion completion after the click has settled. */
  function handleVisibility(visible: boolean) {
    events.push(['visible', visible]);
  }

  /** Records the listener installed when a click starts. */
  function handleInitialClick(event: MouseEvent) {
    events.push(readOverlayClick('initial', event, event.currentTarget));
  }

  /** Distinguishes callbacks after the owner swaps listeners. */
  function handleUpdatedClick(event: MouseEvent) {
    events.push(readOverlayClick('updated', event, event.currentTarget));
  }

  /** The inner overlay can stop propagation to its logical Dropdown ancestor. */
  function handleInnerClick(event: MouseEvent) {
    events.push(readOverlayClick('inner', event, event.currentTarget));
    if (profile === 'nested-stop') event.stopPropagation();
  }

  /** Lets a portaled surface consume its own click before notifying its Dropdown. */
  function handlePopupClick(event: MouseEvent) {
    const target = event.target;
    const action = target instanceof HTMLElement ? target.textContent ?? '' : '';
    events.push(['popup', action]);
    if (action === 'Stop at popup') event.stopPropagation();
  }

  /** Keeps the portal outside the physical DOM subtree of the enclosing Dropdown. */
  function getPortal(trigger: HTMLElement) {
    const document = trigger.ownerDocument;
    return document.getElementById('overlay-click-native-host') ?? document.body;
  }

  /** Moves the Svelte host outside the mount target to exercise document delegation. */
  function attachNativeHost(host: HTMLElement) {
    host.ownerDocument.body.append(host);
    return () => host.remove();
  }

  /** Confirms ordinary DOM ancestors still receive their own delegated click. */
  function handleNativeHostClick(event: MouseEvent & { currentTarget: HTMLDivElement }) {
    events.push(['native-host', event.currentTarget.id]);
  }

  /** Records selection before the enclosing popup receives the click. */
  function handleSelect(value: string | number | undefined) {
    events.push(['select', value]);
  }
</script>

{#snippet selectPanel()}
  <Select open virtual={false} {options} onChange={handleSelect}
    getPopupContainer={getPortal} style="width:160px" aria-label="Portaled choice" />
{/snippet}

{#snippet clickingPanel()}
  <button type="button">Continue</button>
  <button type="button">Stop at popup</button>
{/snippet}

{#snippet customPanel()}
  {#if profile === 'local'}
    <div class="local-content">
      {#each actions as action (action)}
        <button type="button" onclick={event => handleContent(action, event)}>{action}</button>
      {/each}
    </div>
  {:else if profile === 'portaled-popover'}
    <Popover open rootClassName="overlay-click-popover" content={clickingPanel}
      getPopupContainer={getPortal} onPopupClick={handlePopupClick}>
      <button type="button">Popover</button>
    </Popover>
  {:else if profile === 'portaled-tooltip'}
    <Tooltip open rootClassName="overlay-click-tooltip" title={clickingPanel}
      getPopupContainer={getPortal} onPopupClick={handlePopupClick}>
      <button type="button">Tooltip</button>
    </Tooltip>
  {:else if isNested}
    <Dropdown open trigger="click" rootClassName="overlay-click-inner" popupRender={selectPanel}
      onOverlayClick={handleInnerClick} getPopupContainer={getPortal}>
      <button type="button">Inner</button>
    </Dropdown>
  {:else}
    {@render selectPanel()}
  {/if}
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  {#if outsideMount}
    <div id="overlay-click-native-host" role="presentation"
      onclick={handleNativeHostClick} {@attach attachNativeHost}></div>
  {/if}
  {#if mounted}
    <div style="margin:120px">
      <Dropdown {open} trigger="click" rootClassName="overlay-click-outer" destroyOnHidden
        menu={isCommand ? { items, onClick: handleCommand } : undefined}
        popupRender={isCommand ? undefined : customPanel}
        onOpenChange={handleOpenChange} afterOpenChange={isCommand ? handleVisibility : undefined}
        onOverlayClick={updated ? handleUpdatedClick : handleInitialClick}>
        <button type="button">Outer</button>
      </Dropdown>
    </div>
  {/if}
  <output id="overlay-click-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>

<style>
  .local-content {
    background: white;
    padding: 8px;
  }
</style>
