<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import {
    App, ConfigProvider, MessageHolder, NotificationHolder, createMessage, createNotification,
    type AppInstance, type MessageContent, type MessageInstance, type NotificationInstance
  } from '@woodger/antd';
  import AppConsumer from './AppConsumer.svelte';
  import type { NoticeArrayProfile } from './notice-arrays.types';

  let { sample, initiallyOpen = false, timed = false }: {
    sample: NoticeArrayProfile;
    initiallyOpen?: boolean;
    timed?: boolean;
  } = $props();
  let phase = $state<[number]>([1]);
  let presses = $state(0);
  let events = $state<string[]>([]);
  let portal = $state<HTMLDivElement>();
  let app = $state.raw<AppInstance>();
  const holder = { duration: 0, stack: false, getContainer: () => portal };
  const message = createMessage({ ...holder, transitionName: '' });
  const notification = createNotification({
    ...holder,
    closeIcon: untrack(() => sample.variant === 'holder' ? part('HolderClose', holderClose) : undefined)
  });

  /** Keeps a reactive leaf inside the authored array, including when no notice is reopened. */
  function part(label: string, mark: Snippet): MessageContent {
    switch (sample.variant) {
      case 'zero': return [[0]];
      case 'empty': return [[null, false], []];
      default: return [label + ' ', [phase, ' ', mark]];
    }
  }

  /** Records a real notice close rather than a change to its content. */
  function closed() {
    events.push('close');
  }

  /** Exercises both positional content and the options record in the typed Message API. */
  function showMessage(api: MessageInstance, duration: number) {
    const content = part('Message', messageMark);
    const options = {
      content, icon: part('Icon', iconMark), duration, key: 'structured', onClose: closed
    };
    const variant = sample.variant;
    let handle;
    if (variant === 'typed' || variant === 'app') {
      handle = api.info(content, duration, closed);
    }
    else if (variant === 'typed-options') {
      handle = api.success(options);
    }
    else {
      handle = api.open({ ...options, type: 'info' });
    }
    void handle.then(() => { events.push('then'); });
  }

  /** Preserves local, closable, holder, and provider close icon precedence. */
  function showNotification(api: NotificationInstance, duration: number) {
    const variant = sample.variant;
    const closeIcon = part('Close', closeMark);
    api.info({
      title: part('Title', titleMark),
      description: part('Description', descriptionMark),
      actions: part('Action', actionMark),
      icon: part('Icon', iconMark),
      closeIcon: ['provider', 'holder', 'closable'].includes(variant) ? undefined : closeIcon,
      closable: variant === 'closable' ? {
        closeIcon,
        'aria-label': 'Dismiss',
        onClose: () => { events.push('button'); }
      } : undefined,
      duration,
      key: 'structured',
      onClose: closed
    });
  }

  /** Runs the selected public method against a standalone holder or App. */
  function show() {
    const owner = sample.variant === 'app' ? app : { message, notification };
    if (!owner) {
      return;
    }
    const duration = timed ? 5 : 0;
    if (sample.family === 'message') {
      showMessage(owner.message, duration);
    }
    else {
      showNotification(owner.notification, duration);
    }
  }

  /** Updates by key with new arrays and the same authored Snippets. */
  function replace() {
    phase = [phase[0] + 1];
    show();
  }

  if (untrack(() => initiallyOpen)) {
    untrack(show);
  }
</script>

{#snippet emphasis(text: string)}<strong data-notice-mark={text}>{text}</strong>{/snippet}
{#snippet decoration(text: string)}<i data-notice-mark={text}>{text}</i>{/snippet}
{#snippet messageMark()}{@render emphasis('Message')}{/snippet}
{#snippet titleMark()}{@render emphasis('Title')}{/snippet}
{#snippet descriptionMark()}{@render emphasis('Description')}{/snippet}
{#snippet iconMark()}{@render decoration('Icon')}{/snippet}
{#snippet closeMark()}{@render decoration('Close')}{/snippet}
{#snippet holderClose()}{@render decoration('HolderClose')}{/snippet}
{#snippet providerClose()}{@render decoration('ProviderClose')}{/snippet}
{#snippet actionMark()}<button type="button" data-notice-mark="Action"
  onclick={() => { presses++; }}>Action</button>{/snippet}

<button type="button" onclick={show} disabled={sample.variant === 'app' && !app}>
  Open structured notice
</button>
<button type="button" onclick={replace}>Update structured notice</button>
<button type="button" onclick={() => { phase[0]++; }}>Mutate nested array</button>
<output id="notice-presses">{presses}</output>
<output id="notice-events">{JSON.stringify(events)}</output>
<div id="notice-portal" bind:this={portal}></div>

<ConfigProvider theme={{ token: { motion: false } }}
  notification={sample.variant === 'provider'
    ? { closeIcon: part('ProviderClose', providerClose) } : undefined}>
  {#if sample.variant === 'app'}
    <App message={{ ...holder, transitionName: '' }} notification={holder}>
      <AppConsumer scope="array" onApi={api => { app = api; }} />
    </App>
  {:else if sample.family === 'message'}
    <MessageHolder {message} />
  {:else}
    <NotificationHolder {notification} />
  {/if}
</ConfigProvider>
