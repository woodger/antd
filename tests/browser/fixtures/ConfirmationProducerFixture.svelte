<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Popconfirm, type RenderEmptyContent } from '@woodger/antd';
  import {
    confirmationDraftLabel, type ConfirmationProducerProfile, type ConfirmationProducerSlot
  } from '../popconfirm/popconfirm-producer-driver';

  let { profile, initialOpen = false, shared = false, onProduce }: {
    profile: ConfirmationProducerProfile;
    initialOpen?: boolean;
    shared?: boolean;
    onProduce?: (phase: number, slot: ConfirmationProducerSlot) => void;
  } = $props();
  let phase = $state(0);
  let open = $state(untrack(() => initialOpen));
  let events = $state<string[]>([]);
  const theme = { token: { motion: false } };
  const sharedTooltip = { unique: true };
  const labels = ['Initial', 'Before open', 'Open edit', 'Hidden edit'];

  /** Keeps the descriptor stable as the owner updates its input. */
  function producer(slot: ConfirmationProducerSlot) {
    return {
      /** Records the read and returns the current optional confirmation section. */
      render(): RenderEmptyContent {
        onProduce?.(phase, slot);
        if (phase === 5) return slot === 'title' ? false : '';
        if (phase === 4) return slot === 'title' ? 0 : true;
        const label = labels[phase];
        return slot === 'title' ? [label, ' heading ', [titlePart, 0]]
          : [label, ' details ', [descriptionPart, 0, draft]];
      }
    };
  }

  const title = producer('title');
  const description = producer('description');

  /** Accepts the controlled request and records its ordering relative to the action. */
  function onOpenChange(value: boolean) {
    open = value;
    events.push('open:' + value);
  }
</script>

{#snippet titlePart()}<b data-confirm-produced="title">!</b>{/snippet}
{#snippet descriptionPart()}<em data-confirm-produced="description">+</em>{/snippet}
{#snippet draft()}<input aria-label={confirmationDraftLabel} value="Initial draft" />{/snippet}

<section id="confirmation-producer-fixture" style:padding="210px">
  <div data-confirmation-phase={phase}></div>
  <button type="button" onclick={() => phase++}>Advance confirmation data</button>
  <ConfigProvider {theme} tooltip={shared ? sharedTooltip : undefined}>
    <Popconfirm {title} {description} {open} {onOpenChange} unique={shared} trigger="click" fresh={profile.fresh}
      forceRender={profile.forceRender} destroyOnHidden={profile.destroyOnHidden}
      okText="Confirm removal" cancelText="Keep entry"
      afterOpenChange={next => events.push('after:' + next)}
      onConfirm={() => { events.push('confirm'); }}>
      <button type="button">Remove entry</button>
    </Popconfirm>
  </ConfigProvider>
  <output id="confirmation-producer-events" hidden>{JSON.stringify(events)}</output>
</section>
