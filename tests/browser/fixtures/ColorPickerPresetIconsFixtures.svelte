<script lang="ts">
  import { ColorPicker, ConfigProvider } from '@woodger/antd';
  import {
    colorPresetIconGroups, colorPresetIconProfiles, colorPresetIconTheme
  } from '../color-picker/color-picker-preset-icons-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = colorPresetIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? colorPresetIconProfiles[0];
  const prefixCls = profile.id === 'canonical' ? undefined : profile.picker;
  const theme = {
    token: params?.has('motion-enabled') ? { motion: true } : colorPresetIconTheme.token,
    zeroRuntime: params?.has('zero-runtime')
  };
  let namespace = $state('glyph');
  let selection = $state<string[]>([]);
</script>

<main id="preset-icon-fixture" data-preset-icon-namespace={namespace}>
  <input id="preset-icon-namespace" aria-label="Preset icon namespace" bind:value={namespace} />
  <output id="preset-icon-selection">{JSON.stringify(selection)}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'preset-icon-nonce' }}>
    <ColorPicker {prefixCls} open={true} defaultValue="#1677ff" presets={colorPresetIconGroups}
      classNames={{ popup: { root: 'preset-icon-popup' } }}
      onChange={color => { selection = [...selection, color.toHexString()]; }} />
  </ConfigProvider>
</main>
