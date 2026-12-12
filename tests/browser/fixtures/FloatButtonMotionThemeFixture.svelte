<script lang="ts">
  import {
    ConfigProvider, FloatButton, FloatButtonGroup, FloatButtonBackTop, type ThemeConfig
  } from '@woodger/antd';
  import {
    floatMotionProfiles, type FloatMotionProfile
  } from '../float-button/float-button-motion-theme-driver';

  let { profile }: { profile: FloatMotionProfile } = $props();
  const settings = $derived<{
    prefixCls?: string;
    theme?: ThemeConfig;
    listStyle?: Record<string, string>;
  }>(floatMotionProfiles[profile]);
  let scroller = $state<HTMLDivElement>();
  let open = $state(false);
  let enabled = $state(false);
  const theme = $derived(enabled ? {
    ...settings.theme, token: { ...settings.theme?.token, motion: true }
  } : settings.theme);

  /** The groups and the BackTop threshold change together in the measured cycle. */
  function changeVisibility() {
    open = !open;
    if (scroller) scroller.scrollTop = open ? 200 : 0;
  }
</script>

<button id="motion-actions" type="button" onclick={changeVisibility}>Show or hide the actions</button>
<button id="motion-enable" type="button" onclick={() => { enabled = true; }}>Enable motion</button>
<div bind:this={scroller} style="
  height:100px;
  overflow:auto
">
  <div style="height:900px">Scroll target</div>
</div>
<ConfigProvider prefixCls={settings.prefixCls} {theme}>
  <FloatButtonGroup {open} trigger="hover" aria-label="Circle actions"
    classNames={{ list: 'motion-circle-list' }} styles={{ list: settings.listStyle }}>
    <FloatButton aria-label="Circle action" />
  </FloatButtonGroup>
  <FloatButtonGroup {open} shape="square" trigger="hover" aria-label="Square actions"
    classNames={{ list: 'motion-square-list' }}>
    <FloatButton aria-label="Square action" />
  </FloatButtonGroup>
  <FloatButtonBackTop aria-label="Back to top" class="motion-back-top"
    target={() => scroller ?? null} visibilityHeight={50} />
</ConfigProvider>
