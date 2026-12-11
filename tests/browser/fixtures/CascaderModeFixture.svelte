<script lang="ts">
  import { Cascader, ConfigProvider } from '@woodger/antd';
  import { cascaderModeDefault, cascaderModeOptions } from './cascader-mode-data';

  const ModeCascader = Cascader<(typeof cascaderModeOptions)[number], boolean>;
  const profile = new URLSearchParams(globalThis.location?.search).get('profile');
  const initial = profile === 'no-path' ? undefined : cascaderModeDefault;
  let multiple = $state(false);
  let changes = $state<unknown[]>([]);
  const defaultValue = $derived(multiple && initial ? [initial] : initial);

  /** Records the path that the keyboard or pointer committed. */
  function onChange(value: unknown) {
    changes = [...changes, value];
  }
</script>

<section id="cascader-mode-fixture">
  <button type="button" id="switch-cascader-mode" onclick={() => multiple = !multiple}>
    Change mode
  </button>
  <ConfigProvider theme={{ token: { motion: false } }}>
    <ModeCascader id="mode-path" {multiple} {defaultValue} options={cascaderModeOptions}
      {onChange} showSearch={{}} style="width: 240px" />
  </ConfigProvider>
  <output aria-label="Cascader mode changes">{JSON.stringify(changes)}</output>
</section>
