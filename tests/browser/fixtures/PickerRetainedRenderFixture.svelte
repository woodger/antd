<script lang="ts">
  import dayjs from 'dayjs';
  import { flushSync } from 'svelte';
  import {
    ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS,
    type DatePickerButtonContext, type DatePickerPanelContext
  } from '@woodger/antd';
  import {
    pickerRetainedPresentation, pickerRetainedValue, pickerRetainedView,
    type PickerRetainedRenderCase
  } from '../picker-retained-render-driver';

  let { profile }: { profile: PickerRetainedRenderCase } = $props();
  const initial = dayjs(pickerRetainedValue);
  const revised = dayjs(pickerRetainedView);
  const theme = { token: { motion: false } };
  let open = $state(false);
  let changed = $state(false);

  const value = $derived(changed && profile.change === 'selection' ? null : initial);
  const view = $derived(changed && profile.change === 'selection' ? revised : initial);
  const rangeValue: [typeof initial | null, typeof initial | null] =
    $derived(value ? [value, value.add(1, 'day')] : [null, null]);
  const rangeView: [typeof view, typeof view] = $derived([view, view.add(1, 'day')]);
  const revision = $derived(changed && ['semantics', 'context'].includes(profile.change) ? 1 : 0);
  const rules = $derived(changed && profile.change === 'rules');
  const panelRules = $derived.by(() => {
    const restricted = rules;
    return {
      disabledDate: (date: typeof initial) => restricted && date.date() % 2 === 0,
      disabledTime: () => ({ disabledHours: () => restricted ? [4, 5, 6, 10] : [] })
    };
  });
  const locale = $derived(profile.change === 'context' ? {
    lang: {
      ok: 'Apply ' + revision,
      today: 'Today ' + revision,
      now: 'Now ' + revision,
      monthBeforeYear: revision === 0
    }
  } : undefined);
  const parts = $derived({
    button: revision ? confirmSecond : confirmFirst,
    ...(profile.replacement ? { date: replacement, time: replacement, datetime: replacement } : {})
  });
  const pickerProps = $derived({
    ...pickerRetainedPresentation(revision),
    ...panelRules,
    components: parts,
    prefixCls: profile.change === 'context' ? (revision ? 'probe-new' : 'probe-old') : undefined,
    renderExtraFooter: revision ? footerSecond : footerFirst,
    needConfirm: true,
    showNow: true
  });
</script>

{#snippet confirmFirst(context: DatePickerButtonContext)}
  <button data-retained-confirm {...context.attributes}>Confirm 0 | {context.children}</button>
{/snippet}
{#snippet confirmSecond(context: DatePickerButtonContext)}
  <button data-retained-confirm {...context.attributes}>Confirm 1 | {context.children}</button>
{/snippet}
{#snippet footerFirst(mode: string)}
  <div data-retained-footer>Footer 0 | {mode}</div>
{/snippet}
{#snippet footerSecond(mode: string)}
  <div data-retained-footer>Footer 1 | {mode}</div>
{/snippet}
{#snippet replacement(context: DatePickerPanelContext)}
  <div data-retained-replacement data-prefix={context.prefixCls} data-label={context.locale.ok}
    data-value={context.value?.format('YYYY-MM-DDTHH:mm:ss') ?? '-'}
    data-view={context.pickerValue.format('YYYY-MM-DDTHH:mm:ss')}>
    {changed ? 'ambient 1' : 'ambient 0'}
  </div>
{/snippet}

<button type="button" id="retained-open" onclick={() => flushSync(() => { open = true; })}>Open</button>
<button type="button" id="retained-close" onclick={() => flushSync(() => { open = false; })}>Close</button>
<button type="button" id="retained-update" onclick={() => flushSync(() => { changed = true; })}>Update</button>
<ConfigProvider locale={enUS} {theme}
  direction={changed && profile.change === 'direction' ? 'rtl' : 'ltr'}>
  {#if profile.kind === 'range' || profile.kind === 'datetime-range'}
    <RangePicker {...pickerProps} {open} {locale} value={rangeValue} pickerValue={rangeView}
      picker={changed && profile.change === 'picker' ? 'month' : 'date'}
      showTime={profile.kind === 'datetime-range' ? { disabledTime: panelRules.disabledTime } : undefined} />
  {:else if profile.kind === 'time-range'}
    <TimeRangePicker {...pickerProps} {open} value={rangeValue} pickerValue={rangeView} />
  {:else if profile.kind === 'time'}
    <TimePicker {...pickerProps} {open} {value} pickerValue={view} />
  {:else}
    <DatePicker {...pickerProps} {open} {locale} {value} pickerValue={view}
      showTime={profile.kind === 'datetime' ? { disabledTime: panelRules.disabledTime } : undefined} />
  {/if}
</ConfigProvider>
