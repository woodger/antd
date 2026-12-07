<script lang="ts">
  import {
    ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS
  } from '@woodger/antd';
  import type { PickerPlaceholderCase } from './picker-placeholder-cases';

  let { sample }: { sample: PickerPlaceholderCase; } = $props();
  let updated = $state(false);
  let locale = $derived(updated ? sample.updatedLocale : sample.locale);
  const theme = { token: { motion: false } };
</script>

<ConfigProvider locale={enUS} {theme}>
  <div id="placeholder-fields">
    {#if sample.component === 'date'}
      <DatePicker picker={sample.picker} placeholder={sample.placeholder} {locale} />
    {:else if sample.component === 'range'}
      <RangePicker picker={sample.picker} placeholder={sample.rangePlaceholder} {locale} />
    {:else if sample.component === 'time'}
      <TimePicker placeholder={sample.placeholder} {locale} />
    {:else}
      <TimeRangePicker placeholder={sample.rangePlaceholder} {locale} />
    {/if}
  </div>
  {#if sample.updatedLocale}
    <button type="button" onclick={() => { updated = true; }}>Update locale</button>
  {/if}
</ConfigProvider>
