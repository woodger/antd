<script lang="ts">
  import { DatePicker, TimePicker } from '@woodger/antd';
  import dayjs from 'dayjs';
  import { flushSync } from 'svelte';

  let { profile }: { profile: string; } = $props();
  const [kind, callback, action] = $derived(profile.split(':'));
  const isClock = $derived(kind === 'time');
  let mounted = $state(true);
  let revision = $state(0);
  let events = $state<unknown[][]>([]);
  let blurs = $state(0);
  let receiverMatches = $state<boolean[]>([]);
  const callbackReceivers = new Map<'calendar' | 'open', unknown>();
  const initial = dayjs('2024-06-19T08:09:10');

  /** Keep the date and its hidden units in the recorded callback. */
  function fixedDate(value: unknown) {
    return dayjs.isDayjs(value) ? value.format('YYYY-MM-DD HH:mm:ss') : null;
  }

  /** Change all handlers in the same update that may remove the editor. */
  function updateOwner() {
    flushSync(() => {
      revision++;
      if (action === 'unmount') mounted = false;
    });
  }

  function callbacks(ownerRevision: number) {
    return {
      onChange(this: unknown, value: unknown, text: unknown) {
        receiverMatches.push(Boolean(this && this === callbackReceivers.get('calendar')));
        events.push(['change', ownerRevision, fixedDate(value), text]);
        if (callback === 'change' || callback === 'clear') updateOwner();
      },
      onCalendarChange(this: unknown, value: unknown, text: unknown) {
        callbackReceivers.set('calendar', this);
        events.push(['calendar', ownerRevision, fixedDate(value), text, null]);
      },
      onOk(value: unknown) {
        events.push(['ok', ownerRevision, fixedDate(value)]);
        if (callback === 'ok') updateOwner();
      },
      onOpenChange(this: unknown, open: boolean) {
        if (open) {
          callbackReceivers.set('open', this);
        }
        else {
          receiverMatches.push(Boolean(this && this === callbackReceivers.get('open')));
        }
        events.push(['open', ownerRevision, open]);
      },
      onClear(this: unknown) {
        receiverMatches.push(Boolean(this && this === callbackReceivers.get('open')));
        events.push(['clear', ownerRevision]);
      }
    };
  }

  const handlers = $derived(callbacks(revision));
  const common = $derived({
    ...handlers,
    id: 'start',
    needConfirm: isClock || callback !== 'clear',
    format: isClock ? 'HH:mm:ss' : 'YYYY-MM-DD',
    previewValue: false as const,
    transitionName: '',
    onBlur: () => { blurs++; },
    defaultValue: initial
  });
</script>

{#if mounted}
  {#if isClock}
    <TimePicker {...common} />
  {:else}
    <DatePicker {...common} />
  {/if}
{/if}
<output id="owner-events" hidden>{JSON.stringify(events)}</output>
<output id="owner-blurs" hidden>{blurs}</output>
<output id="owner-receivers" hidden>{JSON.stringify(receiverMatches)}</output>
