<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, type ThemeConfig } from '@woodger/antd';
  import GridBreakpointProbe from './GridBreakpointProbe.svelte';
  import reference from './ant-design-grid-breakpoint-hook-reference.json';

  let {
    shifted = false,
    initialTheme
  }: { shifted?: boolean; initialTheme?: ThemeConfig } = $props();
  const shiftedTheme = { token: reference.shiftedToken };
  let theme = $state.raw<ThemeConfig | undefined>(
    untrack(() => shifted ? shiftedTheme : initialTheme)
  );
  let mounted = $state(true);
</script>

<label><input type="checkbox" bind:checked={mounted} /> Mount breakpoint probes</label>
<button type="button" onclick={() => { theme = shiftedTheme; }}>Shift Grid thresholds</button>
<button type="button" onclick={() => { theme = undefined; }}>Restore Grid thresholds</button>

{#if mounted}
  <GridBreakpointProbe label="Default breakpoints" />
  <ConfigProvider {theme}>
    <GridBreakpointProbe label="Theme breakpoints" />
    <ConfigProvider theme={{ components: { Grid: { fontSize: 16 } } }}>
      <GridBreakpointProbe label="Inherited breakpoints" />
    </ConfigProvider>
    <ConfigProvider theme={{ inherit: false }}>
      <GridBreakpointProbe label="Reset breakpoints" />
    </ConfigProvider>
  </ConfigProvider>
{/if}
