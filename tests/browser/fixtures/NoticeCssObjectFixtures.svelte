<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, MessageHolder, NotificationHolder, createMessage, createNotification
  } from '@woodger/antd';
  import messageCase from './ant-design-message-css-object-reference.json';
  import notificationCase from './ant-design-notification-css-object-reference.json';

  let { kind }: { kind: 'message' | 'notification'; } = $props();
  let phase = $state(0);
  const surfaceStyle = $derived({ '--probe-surface-phase': phase });
  const message = createMessage({
    classNames: messageCase.settings.classes, styles: () => messageCase.settings.holder,
    transitionName: '', stack: false, getContainer: portal
  });
  const notification = createNotification({
    classNames: notificationCase.settings.classes, styles: () => notificationCase.settings.holder,
    stack: false, getContainer: portal
  });

  function portal() {
    return document.getElementById('notice-portal');
  }

  function open(index: number) {
    if (kind === 'message') {
      const { phases, plain } = messageCase.settings;
      message.success({
        key: 'probe', content: editor, duration: 0,
        styles: () => phases[index], style: { ...plain[index], '--probe-phase': String(index) }
      });
    }
    else {
      const { phases, plain } = notificationCase.settings;
      notification.success({
        key: 'probe', title: 'Notice', description: editor, duration: 20,
        showProgress: true, actions: 'Next',
        styles: () => phases[index], style: { ...plain[index], '--probe-phase': String(index) }
      });
    }
  }

  function update() {
    phase += 1;
    open(phase);
  }

  untrack(() => open(0));
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

<button type="button" id="probe-update" disabled={phase >= 2} onclick={update}>Update</button>
<div id="notice-portal"></div>
<ConfigProvider message={messageCase.settings.provider} notification={notificationCase.settings.provider}
  theme={{ token: { motion: false } }}>
  {#if kind === 'message'}
    <MessageHolder {message} style={surfaceStyle} />
  {:else}
    <NotificationHolder {notification} style={surfaceStyle} />
  {/if}
</ConfigProvider>
