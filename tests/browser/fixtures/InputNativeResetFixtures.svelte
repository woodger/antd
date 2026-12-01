<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, enUS, Input, InputPassword, InputSearch, TextArea } from '@woodger/antd';
  import reference from './ant-design-input-native-reset-reference.json' with { type: 'json' };

  const query = new URLSearchParams(globalThis.location?.search);
  let {
    profile = query.get('profile') ?? 'input',
    controlled = query.get('controlled') === 'true'
  }: { profile?: string; controlled?: boolean } = $props();
  const sample = untrack(() => reference.cases.find(entry =>
    entry.profile === profile && entry.controlled === controlled
  ) ?? reference.cases[0]);
  const fields = {
    input: Input,
    number: Input,
    textarea: TextArea,
    password: InputPassword,
    search: InputSearch
  };
  const Field = fields[sample.profile as keyof typeof fields];
  const initial = sample.initial.value;
  const fieldType = sample.profile === 'number' ? 'number' : undefined;
  const nativeDefault = query.get('nativeDefault');
  let value = $state(initial);
  let events = $state<Array<[string, string]>>([]);

  function onChange(event: Event & { target: HTMLInputElement | HTMLTextAreaElement }) {
    events.push([event.type, event.target.value]);
  }

  function onClear() {
    events.push(['clear', '']);
  }

  const fieldProps = {
    name: 'query',
    'aria-label': 'Editor',
    type: fieldType,
    allowClear: true,
    ...(nativeDefault === null ? {} : { defaultvalue: nativeDefault }),
    onChange,
    onClear
  };
</script>

<ConfigProvider locale={enUS}>
  <section id="input-native-reset-fixture">
    <form id="editor-form">
      {#if sample.controlled}
        <Field {...fieldProps} bind:value />
        <output id="input-reset-model">{value}</output>
      {:else}
        <Field {...fieldProps} defaultValue={initial} />
      {/if}
      <button type="reset" onmousedown={event => event.preventDefault()}>Reset native</button>
    </form>
    <output id="input-reset-events">{JSON.stringify(events)}</output>
  </section>
</ConfigProvider>
