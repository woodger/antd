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
      onChange(value: unknown, text: unknown) {
        events.push(['change', ownerRevision, fixedDate(value), text]);
        if (callback === 'change') updateOwner();
      },
      onCalendarChange(value: unknown, text: unknown) {
        events.push(['calendar', ownerRevision, fixedDate(value), text, null]);
      },
      onOk(value: unknown) {
        events.push(['ok', ownerRevision, fixedDate(value)]);
        if (callback === 'ok') updateOwner();
      },
      onOpenChange(open: boolean) {
        events.push(['open', ownerRevision, open]);
      }
    };
  }

  const handlers = $derived(callbacks(revision));
  const common = $derived({
    ...handlers,
    id: 'start',
    needConfirm: true,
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
