<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    ConfigProvider, MessageHolder, NotificationHolder, createMessage, createNotification, type MessageHandle
  } from '@woodger/antd';

  const params = new URLSearchParams(globalThis.location?.search);
  const local = params.get('owner') === 'local';
  const useMessage = params.get('kind') !== 'notification';
  const options = { duration: 0, stack: false, getContainer: local ? localContainer : undefined };
  const message = useMessage ? createMessage(options) : undefined;
  const notification = useMessage ? undefined : createNotification(options);
  let closeSecond: MessageHandle | undefined;
  let closed = $state<string[]>([]);

  /** Reads the live DOM marker without a reactive value or a new getter identity. */
  function lookup() {
    return document.querySelector<HTMLElement>('[data-notice-target]');
  }

  /** Supplies the local destination after the marker appears. */
  function localContainer(...args: unknown[]) {
    if (args.length) throw new Error('Unexpected arguments to getContainer');
    return lookup();
  }

  /** Gives the local getter a fallback and otherwise uses the live marker directly. */
  function providerContainer(...args: unknown[]) {
    if (args.length) throw new Error('Unexpected arguments to getPopupContainer');
    const target = local ? document.getElementById('fallback') : lookup();
    return target ?? document.body;
  }

  /** Opens or updates an entry while leaving its current holder mounted. */
  function open(key: string, content: Snippet) {
    const onClose = () => { closed = [...closed, key]; };
    if (message) {
      const handle = message.open({ key, content, onClose });
      if (key === 'two') closeSecond = handle;
    }
    else {
      notification?.open({ key, title: content, onClose });
    }
  }

  /** Closes the second entry through the Message handle or Notification destroy. */
  function close() {
    if (message) closeSecond?.();
    else notification?.destroy('two');
  }
</script>

{#snippet first()}<span data-notice-value="one">First notice</span>{/snippet}
{#snippet second()}<span data-notice-value="two">Second notice</span>{/snippet}
{#snippet updated()}<span data-notice-value="two">Updated notice</span>{/snippet}

<section id="notice-container-refresh-fixture">
  <div id="target-one" data-notice-site></div>
  <div id="target-two" data-notice-site></div>
  <div id="fallback" data-notice-site></div>
  <input id="outside-editor" aria-label="Outside editor" value="Retain selection" />
  <ConfigProvider theme={{ token: { motion: false } }} getPopupContainer={providerContainer}>
    {#if message}<MessageHolder {message} />{/if}
    {#if notification}<NotificationHolder {notification} />{/if}
  </ConfigProvider>
  <button type="button" id="first" onclick={() => open('one', first)}>First</button>
  <button type="button" id="second" onclick={() => open('two', second)}>Second</button>
  <button type="button" id="update" onclick={() => open('two', updated)}>Update</button>
  <button type="button" id="close" onclick={close}>Close</button>
  <output id="notice-closed">{JSON.stringify(closed)}</output>
</section>
