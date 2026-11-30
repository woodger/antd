<script lang="ts">
  import {
    Cascader, CascaderPanel, ConfigProvider, enUS, type CascaderPath, type CascaderValue
  } from '@woodger/antd';

  type District = { code: number | null; caption: string };
  type Change = {
    value: CascaderValue<boolean, string | number | null> | undefined;
    labels: (string | undefined)[] | (string | undefined)[][] | undefined;
  };

  const query = new URLSearchParams(globalThis.location?.search);
  let {
    profile = query.get('profile') ?? 'canonical'
  }: { profile?: string } = $props();
  const regions = [
    { value: 17, code: 'west', label: 'West', children: [
      { value: 31, code: 'city', label: 'City' },
      { value: 34, code: 'village', label: 'Village' }
    ] },
    { value: 0, code: 'zero', label: 'Zero' }
  ];
  const districts: District[] = [
    { code: 17, caption: 'District' },
    { code: null, caption: 'Unassigned' }
  ];
  const unassigned = [
    { value: null, label: 'No assigned value' },
    { value: 4, label: 'Assigned value' }
  ];
  let numericPath = $state<CascaderPath<number>>([0]);
  let namedPaths = $state<CascaderValue<true, string>>([['zero']]);
  let nullablePath = $state<CascaderPath<number | null>>([null]);
  let changes = $state<Change[]>([]);
</script>

<ConfigProvider locale={enUS} theme={{ token: { motion: false } }}
  cascader={{ classNames: ({ props }) => ({
    root: props.value?.[0] === null ? 'field-value-unassigned' : undefined
  }) }}>
  <section id="cascader-field-values-fixture">
    {#if profile === 'canonical'}
      <Cascader options={regions} value={numericPath} aria-label="Choose number"
        onChange={(value, options) => {
          numericPath = value ?? [];
          changes.push({ value, labels: options?.map(option => option?.label) });
        }} />
    {:else if profile === 'nullable'}
      <Cascader options={districts} fieldNames={{ value: 'code', label: 'caption' }}
        value={nullablePath} aria-label="Choose nullable code"
        onChange={(value, options) => {
          nullablePath = value ?? [];
          changes.push({ value, labels: options?.map(option => option?.caption) });
        }} />
    {:else if profile === 'panel'}
      <Cascader.Panel multiple options={regions} fieldNames={{ value: 'code' }}
        value={namedPaths}
        onChange={(value, options) => {
          namedPaths = value;
          changes.push({ value, labels: options.map(path => path.map(option => option?.label)) });
        }} />
    {:else if profile === 'nullable-default'}
      <CascaderPanel options={unassigned} defaultValue={[null]}
        onChange={(value, options) => {
          nullablePath = value ?? [];
          changes.push({ value, labels: options?.map(option => option?.label) });
        }} />
    {/if}
    <output id="cascader-field-events">{JSON.stringify(changes)}</output>
  </section>
</ConfigProvider>
