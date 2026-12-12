<script lang="ts">
  import {
    Alert, ConfigProvider, MessageHolder, NotificationHolder, Segmented, createMessage,
    createNotification, FormErrorList
  } from '@woodger/antd';
  import {
    feedbackMotionTheme, type FeedbackMotionProfile
  } from '../notice/feedback-motion-setting-driver';

  let { profile }: { profile: FeedbackMotionProfile } = $props();
  const message = createMessage();
  const notification = createNotification();
  const prefixCls = $derived(profile === 'namespaced' ? 'studio' : undefined);
  let phase = $state(0);
  let showError = $state(false);
  let alertEvents = $state<string[]>([]);
  let formEvents = $state<boolean[]>([]);
  const theme = $derived(feedbackMotionTheme(profile, phase % 2 === 1));

  /** Shows one validation error and two persistent notices with stable keys. */
  function start() {
    showError = true;
    message.open({ key: 'probe', duration: 0, content: messageTitle });
    notification.open({ key: 'probe', duration: 0, title: notificationTitle });
  }

  /** Starts closing the same entries while keeping the holders mounted. */
  function clear() {
    showError = false;
    message.destroy('probe');
    notification.destroy('probe');
  }
</script>

{#snippet messageTitle()}<span class="feedback-motion-message">Message</span>{/snippet}
{#snippet notificationTitle()}<span class="feedback-motion-notification">Notification</span>{/snippet}

<ConfigProvider {prefixCls} {theme}>
  <button id="feedback-motion-start" type="button" onclick={start}>Start feedback</button>
  <button id="feedback-motion-clear" type="button" onclick={clear}>Clear feedback</button>
  <button id="feedback-motion-toggle" type="button" onclick={() => { phase += 1; }}>Toggle motion</button>
  {#key phase}
    <Alert class="feedback-motion-alert" title="Feedback alert" closable={{
      'aria-label': 'Dismiss feedback alert',
      onClose: () => { alertEvents.push('close'); },
      afterClose: () => {
        const connected = document.querySelector('.feedback-motion-alert');
        alertEvents.push(connected ? 'after:connected' : 'after:removed');
      }
    }} />
  {/key}
  <div class={`${prefixCls ?? 'ant'}-form-item`}>
    <FormErrorList fieldId="feedback-motion" errors={showError ? ['Check this value'] : []}
      onVisibleChanged={open => { formEvents.push(open); }} />
  </div>
  <Segmented class="feedback-motion-segmented" options={['Short', 'Longer option']} />
  <MessageHolder {message} />
  <NotificationHolder {notification} stack={false} />
  <output id="feedback-motion-alert-log" hidden>{JSON.stringify(alertEvents)}</output>
  <output id="feedback-motion-form-log" hidden>{JSON.stringify(formEvents)}</output>
</ConfigProvider>
