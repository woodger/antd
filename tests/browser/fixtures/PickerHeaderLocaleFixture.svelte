<script lang="ts">
  import dayjs from 'dayjs';
  import 'dayjs/locale/ja';
  import 'dayjs/locale/ko';
  import {
    ConfigProvider, DatePicker, RangePicker, type DatePickerLocale, type DatePickerPicker,
    type RangePickerProps
  } from '@woodger/antd';
  import enUS from '@woodger/antd/locale/en_US';
  import jaJP from '@woodger/antd/locale/ja_JP';
  import koKR from '@woodger/antd/locale/ko_KR';

  interface Profile {
    picker: DatePickerPicker;
    provider?: 'ja_JP' | 'ko_KR';
    range?: boolean;
    live?: boolean;
    config?: 'datetime' | 'period';
  }

  const query = new URLSearchParams(globalThis.location?.search);
  const profile: Profile = JSON.parse(query.get('profile') ?? '{"picker":"date"}');
  const locales = { en_US: enUS, ja_JP: jaJP, ko_KR: koKR };
  const provider = locales[profile.provider ?? 'en_US'];
  const base = dayjs('2024-02-29T14:35:56');
  const finish = base.add(1, 'day');
  const startTime = dayjs('2000-01-01T07:25:00');
  const endTime = dayjs('2000-01-01T18:45:00');
  const rangeTime: RangePickerProps['showTime'] = profile.config === 'datetime'
    ? { defaultOpenValue: [startTime, endTime] } : undefined;
  const singleTime = profile.config === 'datetime' ? { defaultOpenValue: startTime } : undefined;
  const theme = { token: { motion: false } };

  let step = $state(0);
  let changes = $state<(string | [string, string] | null)[]>([]);
  const locale = $derived(getLocale(step));

  /** Applies a local override over the provider, updating only header options during the action. */
  function getLocale(revision: number): DatePickerLocale | undefined {
    if (profile.live) {
      return { lang: {
        monthBeforeYear: revision === 1,
        monthFormat: revision === 1 ? '[Month] MM' : '[M] MM',
        yearFormat: revision === 1 ? '[Year] YYYY' : '[Y] YYYY'
      } };
    }
    if (profile.config === 'datetime') {
      return { lang: { monthBeforeYear: false, monthFormat: '[M] MM HH:mm',
        yearFormat: '[Y] YYYY HH:mm' } };
    }
    if (profile.config === 'period') {
      return { lang: { monthBeforeYear: false, monthFormat: '[M] MM',
        yearFormat: '[Y] YYYY-MM-DD HH:mm' } };
    }
    return undefined;
  }

  /** Detects any value publication while changing the locale or navigating the header. */
  function noteChange(_value: unknown, text: string | [string, string] | null) {
    changes.push(text);
  }
</script>

<section id="picker-header-fixture" aria-label="Picker header locale fixture">
  <ConfigProvider locale={provider} {theme}>
    {#if profile.range}
      <RangePicker picker={profile.picker} {locale} defaultOpen defaultPickerValue={base}
        defaultValue={[base, finish]} showTime={rangeTime} onChange={noteChange} />
    {:else}
      <DatePicker picker={profile.picker} {locale} defaultOpen defaultPickerValue={base}
        defaultValue={base} showTime={singleTime} onChange={noteChange} />
    {/if}
  </ConfigProvider>
  <button type="button" id="update" onclick={() => { step = (step + 1) % 2; }}>
    Change header locale
  </button>
  <output id="picker-header-changes">{JSON.stringify(changes)}</output>
</section>
