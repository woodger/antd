<script lang="ts">
  import { untrack } from 'svelte';
  import {
    App, ConfigProvider, MessageHolder, NotificationHolder, createMessage, createNotification
  } from '@woodger/antd';
  import { feedbackIconProfiles, feedbackIconTheme } from '../feedback-icon-prefix-driver';
  import FeedbackIconPrefixActions from './FeedbackIconPrefixActions.svelte';

  let { preload = false }: { preload?: boolean; } = $props();
  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = feedbackIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? feedbackIconProfiles[0];
  const theme = params?.has('zero-runtime') ? { ...feedbackIconTheme, zeroRuntime: true } : feedbackIconTheme;
  const shouldPreload = untrack(() => preload);
  const message = shouldPreload ? createMessage() : undefined;
  const notification = shouldPreload ? createNotification() : undefined;
  let namespace = $state('glyph');
  let reset = $state(false);
  const activePrefix = $derived(reset ? 'anticon' : namespace);

  if (message && notification) {
    void message.loading({ content: 'Server loading', duration: 0 });
    notification.info({ title: 'Server notification', duration: 0 });
  }

  /** Looks up the message portal only when the browser connects the App holder. */
  function messagePortal() {
    return document.getElementById('feedback-message-portal');
  }

  /** Keeps notification DOM outside App while retaining its config context. */
  function notificationPortal() {
    return document.getElementById('feedback-notification-portal');
  }

  const messageOptions = { getContainer: messagePortal, stack: false,
    prefixCls: profile.id === 'canonical' ? undefined : profile.message };
  const notificationOptions = { getContainer: notificationPortal, stack: false,
    prefixCls: profile.id === 'canonical' ? undefined : profile.notification };
</script>

<main id="feedback-icon-prefix-fixture" data-feedback-icons={activePrefix}>
  <input id="feedback-icon-namespace" aria-label="Feedback icon prefix" bind:value={namespace} />
  <button type="button" id="feedback-default-icons" onclick={() => { reset = true; }}>
    Use default namespace
  </button>
  <ConfigProvider iconPrefixCls={namespace} prefixCls={profile.root} direction={profile.direction}
    {theme} csp={{ nonce: 'feedback-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={reset ? 'anticon' : ''}>
      {#if message && notification}
        <MessageHolder {message} />
        <NotificationHolder {notification} />
      {:else}
        <App message={messageOptions} notification={notificationOptions}>
          <FeedbackIconPrefixActions />
        </App>
      {/if}
    </ConfigProvider>
  </ConfigProvider>
</main>

<div id="feedback-message-portal"></div>
<div id="feedback-notification-portal"></div>
