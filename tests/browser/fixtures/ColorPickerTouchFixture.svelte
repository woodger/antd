<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ColorPicker, ConfigProvider } from '@woodger/antd';
  import type { ColorPickerTouchProfile } from '../color-picker/color-picker-touch-driver';

  let { profile }: { profile: ColorPickerTouchProfile; } = $props();
  let requests = $state<boolean[]>([]);
  const delays = { mouseEnterDelay: 0, mouseLeaveDelay: 0 };

  /** Records proposals without accepting them on behalf of a controlled owner. */
  function record(open: boolean) {
    requests.push(open);
  }
</script>

{#snippet trigger()}
  <button id="touch-trigger" type="button" disabled={profile.disabled}>Pick a color</button>
{/snippet}

{#snippet content(panel: Snippet)}
  {@render panel()}
  <button id="touch-inside" type="button">Inside</button>
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }} popover={profile.zeroDelay ? delays : undefined}>
  <div style:margin="120px 100px">
    <ColorPicker trigger={profile.trigger} open={profile.open} disabled={profile.disabled}
      defaultValue="#1677ff" classNames={{ popup: { root: 'touch-palette' } }}
      children={profile.customTrigger ? trigger : undefined} panelRender={content}
      onOpenChange={record} />
  </div>
  <button id="touch-outside" type="button">Outside</button>
  <output id="touch-events">{JSON.stringify(requests)}</output>
</ConfigProvider>
