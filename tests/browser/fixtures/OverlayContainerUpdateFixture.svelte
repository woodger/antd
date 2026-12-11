<script lang="ts">
  import { ConfigProvider, Dropdown, Popconfirm, Popover, Tooltip } from '@woodger/antd';

  const params = new URLSearchParams(globalThis.location?.search);
  const family = params.get('family');
  const mode = params.get('mode');
  const getPopupContainer = mode === 'local' ? lookup : undefined;
  const getTooltipContainer = mode === 'alias' ? lookup : undefined;
  const provider = mode === 'provider' ? lookup : undefined;
  const classNames = { root: 'overlay-container-update-surface' };
  let open = $state(false);
  let message = $state('Initial message');

  /** Reads the DOM destination independently of the overlay's reactive props. */
  function lookup(anchor?: HTMLElement) {
    if (anchor?.id !== 'popup-trigger') throw new Error('Unexpected overlay container trigger');
    const document = anchor.ownerDocument;
    return document.querySelector<HTMLElement>('[data-popup-target]') ?? document.body;
  }
</script>

{#snippet anchor()}<button id="popup-trigger" type="button">Open overlay</button>{/snippet}
{#snippet draft()}<input aria-label="Popup draft" value="Initial draft" />{/snippet}

<section id="overlay-container-update-fixture">
  <div id="overlay-site-one" data-popup-site data-popup-target></div>
  <div id="overlay-site-two" data-popup-site></div>
  <ConfigProvider theme={{ token: { motion: false } }} getPopupContainer={provider}>
    <div style="margin:100px">
      <button id="same-popup" type="button" onclick={() => message = 'Updated message'}>Update overlay</button>
      <button id="move-popup" type="button" onclick={() => message = 'Moved message'}>Move overlay</button>
      {#if family === 'tooltip'}
        <Tooltip bind:open title={message} trigger="click" {classNames}
          {getPopupContainer} {getTooltipContainer} children={anchor} />
      {:else if family === 'popover'}
        <Popover bind:open title={message} content={draft} trigger="click" {classNames}
          {getPopupContainer} {getTooltipContainer} children={anchor} />
      {:else if family === 'popconfirm'}
        <Popconfirm bind:open title={message} description={draft} trigger="click" {classNames}
          {getPopupContainer} {getTooltipContainer} children={anchor} />
      {:else}
        <Dropdown bind:open menu={{ items: [{ key: 'one', label: message }] }}
          trigger="click" {classNames} {getPopupContainer} children={anchor} />
      {/if}
    </div>
  </ConfigProvider>
</section>
