<script lang="ts">
  import { App } from '@woodger/antd';
  import { feedbackTypes, messageIconTypes } from '../feedback-icon-prefix-driver';

  const { message, notification } = App.useApp();
  let closeEvents = $state<string[]>([]);

  /** Uses persistent queues to let the provider change while all glyphs remain visible. */
  function show() {
    for (const type of messageIconTypes) {
      void message.open({ key: type, type, content: `Message ${type}`, duration: 0,
        class: `feedback-message-${type}` });
    }
    for (const type of feedbackTypes) {
      notification[type]({ key: type, title: `Notification ${type}`, duration: 0,
        class: `feedback-notification-${type}`,
        onClose: () => { closeEvents = [...closeEvents, `notification:${type}`]; } });
    }
    void message.success({ key: 'authored', content: 'Authored icon', duration: 0,
      class: 'feedback-message-authored', icon: authored,
      classNames: { icon: 'authored-icon-slot' }, styles: { icon: { color: 'rgb(17, 34, 51)' } } });
  }

  /** Resolves the loading entry using the same key and keeps its window in the list. */
  function replaceLoading() {
    void message.success({ key: 'loading', content: 'Loading finished', duration: 0,
      class: 'feedback-message-loading' });
  }
</script>

{#snippet authored()}
  <svg width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="4" /></svg>
{/snippet}

<button type="button" onclick={show}>Open feedback</button>
<button type="button" id="feedback-replace-loading" onclick={replaceLoading}>Finish loading</button>
<output id="feedback-close-events">{closeEvents.join(',')}</output>
