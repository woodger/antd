<script module lang="ts">
  import reference from '../../reference/ant-design-select-placeholder.json';

  export type SelectPlaceholderProfile = typeof reference.cases[number]['profile'];
</script>

<script lang="ts">
  import { ConfigProvider, Select, enUS, type RenderEmptyContent } from '@woodger/antd';

  let { profile }: { profile: SelectPlaceholderProfile; } = $props();
  const theme = { token: { motion: false } };
  const options = [{ value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }];
  const slot = { input: { element: 'input' } };
  let updated = $state(false);

  const contents: Record<string, RenderEmptyContent> = {
    element: marker,
    nodes: [0, ' ', [marker, false, '!']],
    zero: 0,
    text: 'Choose value'
  };

  let placeholder = $derived(updated ? 'Updated value' : contents[profile.content]);
  let mode = $derived<'multiple' | 'tags' | undefined>(
    profile.mode === 'multiple' || profile.mode === 'tags' ? profile.mode : undefined
  );
</script>

{#snippet marker()}<em data-placeholder-marker="">Choice</em>{/snippet}

<ConfigProvider {theme} locale={enUS}>
  <div id="placeholder-select">
    <Select {mode} {options} {placeholder} showSearch virtual={false}
      allowClear={{ label: 'Clear choice' }} components={profile.authored ? slot : undefined} />
  </div>
  <button type="button" onclick={() => { updated = true; }}>Update placeholder</button>
</ConfigProvider>
