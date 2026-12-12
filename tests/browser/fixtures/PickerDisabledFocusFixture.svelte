<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync, untrack } from 'svelte';
  import {
    ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, Form, createForm, enUS,
    FormItem
  } from '@woodger/antd';
  import {
    pickerDisabledFocusSettings, type PickerDisabledFocusProfile
  } from '../picker/picker-disabled-focus-driver';

  type PickerPair = [Dayjs | null, Dayjs | null];

  let { profile }: { profile: PickerDisabledFocusProfile } = $props();
  const settings = untrack(() => pickerDisabledFocusSettings(profile));
  const { range, standalone, clock, datetime, start, end, open, format, disabledEndpoint } = settings;
  const initialValue = dayjs(start);
  const initialRange: PickerPair = [initialValue, dayjs(end)];
  const form = createForm<{ single: Dayjs | null; pair: PickerPair }>({
    initialValues: { single: initialValue, pair: initialRange }
  });
  const rangeId = { start: 'disable-start', end: 'disable-end' };
  const theme = { token: { motion: false } };
  const events: unknown[][] = [];
  let single = $state.raw<Dayjs | null>(initialValue);
  let pair = $state.raw<PickerPair>(initialRange);
  let disabled = $state(false);
  const providerDisabled = $derived(profile.provider ? disabled : undefined);
  const singleDisabled = $derived(profile.provider ? undefined : disabled);
  const rangeDisabled = $derived.by(() => {
    if (profile.provider) return undefined;
    if (disabledEndpoint === null) return disabled;
    const endpoints: [boolean, boolean] = [
      disabled && disabledEndpoint === 0, disabled && disabledEndpoint === 1
    ];
    return endpoints;
  });

  window.setPickerEditorDisabled = next => flushSync(() => { disabled = next; });
  window.readPickerDisabledValue = () => encode(range ? pair : single);
  window.takePickerDisabledEvents = () => events.splice(0);

  /** Includes the date and milliseconds hidden by the editor format. */
  function encode(value: unknown) {
    const pattern = 'YYYY-MM-DDTHH:mm:ss.SSS';
    return Array.isArray(value)
      ? value.map(item => dayjs.isDayjs(item) ? item.format(pattern) : null)
      : dayjs.isDayjs(value) ? value.format(pattern) : null;
  }

  /** Keeps rejected picker proposals out of the owner model. */
  function changeSingle(next: Dayjs | null, text: string | null) {
    events.push(['change', encode(next), text]);
    if (profile.reject) return;

    single = next;
    if (profile.form) form.setFieldValue('single', next);
  }

  /** Commits the tuple and its Form field before the next callback reads it. */
  function changeRange(next: PickerPair | null, text: [string, string] | null) {
    events.push(['change', encode(next), text]);
    if (profile.reject) return;

    pair = next ?? [null, null];
    if (profile.form) form.setFieldValue('pair', pair);
  }

  /** Records the exact Form value visible at the blur validation trigger. */
  function validateBlur(value: unknown) {
    events.push(['validate', encode(value)]);
    return Promise.resolve();
  }

  const editorProps = $derived({
    class: 'disable-picker', open, defaultOpen: open === undefined, format,
    needConfirm: profile.confirm ?? false,
    preserveInvalidOnBlur: profile.preserve,
    components: profile.textarea ? { input: 'textarea' as const } : undefined,
    disabledDate: profile.forbidden ? (date: Dayjs) => date.date() === 16 : undefined,
    onFocus: (_event: FocusEvent, info?: { range?: string }) => events.push(['focus', info?.range ?? null]),
    onBlur: (_event: FocusEvent, info?: { range?: string }) => events.push(['blur', info?.range ?? null]),
    onOpenChange: (next: boolean) => events.push(['open', next]),
    onCalendarChange: (next: unknown, text: string | string[], info?: { range?: string; source?: 'date' | 'time' }) =>
      events.push(['calendar', encode(next), text, info?.range ?? null])
  });
</script>

{#snippet control()}
  {#if range && standalone}
    <TimeRangePicker {...editorProps} id={rangeId} disabled={rangeDisabled} value={pair} onChange={changeRange} />
  {:else if range}
    <RangePicker {...editorProps} id={rangeId} disabled={rangeDisabled} value={pair} onChange={changeRange} />
  {:else if standalone}
    <TimePicker {...editorProps} id="disable-start" disabled={singleDisabled} value={single} onChange={changeSingle} />
  {:else}
    <DatePicker {...editorProps} id="disable-start" disabled={singleDisabled} picker={clock ? 'time' : 'date'}
      showTime={datetime} value={single} onChange={changeSingle} />
  {/if}
{/snippet}

<ConfigProvider {theme} locale={enUS} componentDisabled={providerDisabled}>
  {#if profile.form}
    <Form {form}>
      <FormItem name={range ? 'pair' : 'single'} validateTrigger="onBlur" rules={[{ validator: validateBlur }]}>
        {@render control()}
      </FormItem>
    </Form>
  {:else}
    {@render control()}
  {/if}
  <button id="disable-outside" type="button">Outside picker</button>
</ConfigProvider>
