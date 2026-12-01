<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync, untrack } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS }
    from '@woodger/antd';

  let { kind, reaction, authored }: {
    kind: string; reaction: string; authored: boolean;
  } = $props();
  const dates: [Dayjs, Dayjs] = [dayjs('2024-06-15T13:14:15'), dayjs('2024-06-23T19:24:25')];
  const theme = { token: { motion: false } };
  const rangeId = { start: 'owner-start', end: 'owner-end' };
  const width = $derived(kind.endsWith('range') ? 348 : 256);
  let revision = $state(0);
  let mounted = $state(true);
  let open = $state<boolean | undefined>(untrack(() => /^(accept|hold)-/.test(reaction)
    ? false : undefined));
  let updated = false;
  let events = $state<unknown[][]>([]);
  const callbacks = $derived(createCallbacks(revision));

  /** Names the editor or adornment without relying on wrapper classes. */
  function part(target: EventTarget | null) {
    if (!(target instanceof Element)) return 'shell';
    if (target.hasAttribute('data-picker-multiple-input')) return 'multiple';
    if (target.id === 'owner-start') return 'start';
    if (target.id === 'owner-end') return 'end';
    return target.closest('[data-owner-prefix]') ? 'prefix' : 'shell';
  }

  /** Commits the configured owner update during the callback itself. */
  function changeOwner(boundary: string) {
    if (updated || !reaction.endsWith('-on-' + boundary)) {
      return;
    }
    updated = true;
    flushSync(() => {
      revision++;
      if (reaction.startsWith('accept-')) open = true;
      if (reaction.startsWith('remove-')) mounted = false;
    });
  }

  type SelectorEvent = Parameters<NonNullable<HTMLAttributes<HTMLDivElement>['onclick']>>[0];

  /** Captures each callback's revision for the gesture ledger. */
  function createCallbacks(version: number) {
    return {
      // Focus can update the picker before the open request.
      onFocus(event: FocusEvent, info?: { range?: 'start' | 'end'; }) {
        events.push(['focus', version, part(event.target), info?.range ?? null]);
        changeOwner('focus');
      },
      // A native blur can be delivered synchronously while the field is removed.
      onBlur(event: FocusEvent, info?: { range?: 'start' | 'end'; }) {
        events.push(['blur', version, part(event.target), info?.range ?? null]);
      },
      // Controlled profiles may accept or reject this request before the click finishes.
      onOpenChange(next: boolean) {
        events.push(['open', version, next]);
        if (next) changeOwner('open');
      },
      // The press is a separate event and can install the handler for the next click.
      onMouseDown(event: SelectorEvent) {
        events.push(['down', version, part(event.target), event.defaultPrevented]);
        changeOwner('down');
      },
      // The click keeps the same selector currentTarget even when focus or opening removed it.
      onClick(event: SelectorEvent) {
        const { currentTarget, target, defaultPrevented } = event;
        events.push([
          'click', version, part(target), currentTarget.classList.contains('owner-picker'),
          currentTarget.isConnected, defaultPrevented
        ]);
        changeOwner('click');
      }
    };
  }

  const common = $derived({
    ...callbacks, open, class: 'owner-picker', style: { width, paddingInline: 14 },
    prefix: prefixContent, allowClear: false,
    components: authored ? { input: 'textarea' as const } : undefined
  });
</script>

{#snippet prefixContent()}<span data-owner-prefix>Trigger pad</span>{/snippet}

<ConfigProvider {theme} locale={enUS}>
  {#if mounted}
    {#if kind === 'range' || kind === 'clock-range'}
      {#if kind === 'clock-range'}
        <DatePicker.RangePicker {...common} id={rangeId} picker="time" value={dates} />
      {:else}
        <RangePicker {...common} id={rangeId} value={dates} />
      {/if}
    {:else if kind === 'time-range'}
      <TimeRangePicker {...common} id={rangeId} value={dates} />
    {:else if kind === 'time'}
      <TimePicker {...common} id="owner-start" value={dates[0]} />
    {:else if kind === 'time-multiple'}
      <TimePicker {...common} id="owner-start" multiple value={dates} />
    {:else if kind === 'date-multiple'}
      <DatePicker {...common} id="owner-start" multiple value={dates} />
    {:else}
      <DatePicker {...common} id="owner-start" picker={kind === 'clock' ? 'time' : 'date'}
        showTime={kind === 'datetime'} value={dates[0]} />
    {/if}
  {/if}
  <output id="owner-events">{JSON.stringify(events)}</output>
  <output id="owner-revision">{revision}</output>
</ConfigProvider>

<style>
  :global(body) {
    margin: 0;
    padding: 24px;
  }
  :global([data-owner-prefix]) {
    pointer-events: auto;
  }
</style>
