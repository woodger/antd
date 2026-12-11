<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ColorPicker, ConfigProvider, DatePicker, Popover, Slider, Tooltip } from '@woodger/antd';
  import type { ColorPickerOutsideProfile } from '../color-picker/color-picker-outside-press-driver';

  let { profile }: { profile: ColorPickerOutsideProfile } = $props();
  let open = $state(true);
  let requests = $state<boolean[]>([]);
  let actions = $state<string[]>([]);
  const theme = { token: { motion: false } };
  const delays = { mouseEnterDelay: 0.12, mouseLeaveDelay: 0.12 };

  /** Records a request before an accepting owner commits the new visibility. */
  function request(next: boolean) {
    requests.push(next);
    if (profile.accept) open = next;
  }
</script>

{#snippet trigger()}
  <button id="color-press-trigger" type="button">Pick a color</button>
{/snippet}

{#snippet panel(content: Snippet)}
  {@render content()}
  <div
    style:display="flex"
    style:justify-content="space-between"
  >
    <button id="color-press-inside" type="button" onclick={() => actions.push('inside')}>
      Inside
    </button>
    {#if profile.peer === 'owned'}
      <Popover open trigger={[]} unique={false} placement="right"
        getPopupContainer={node => node.ownerDocument.body}
      >
        {#snippet content()}
          <button id="color-press-peer" type="button" onclick={() => actions.push('peer')}>
            Owned popover
          </button>
        {/snippet}
        <button type="button">Owned trigger</button>
      </Popover>
    {/if}
  </div>
{/snippet}

<ConfigProvider {theme} popover={delays}>
  <div style:margin="85px 70px">
    <ColorPicker {open} trigger={profile.trigger} children={trigger} panelRender={panel}
      classNames={{ popup: { root: 'color-press-primary' } }} defaultValue="#1677ff"
      onOpenChange={request} />
  </div>
  {#if profile.peer === 'neighbors'}
    <div
      style:position="absolute"
      style:top="365px"
      style:left="665px"
    >
      <Tooltip open trigger={[]} unique={false} getPopupContainer={node => node.ownerDocument.body}>
        {#snippet title()}
          <button id="color-press-peer" type="button" onclick={() => actions.push('peer')}>
            Neighboring Tooltip
          </button>
        {/snippet}
        <span>Tooltip trigger</span>
      </Tooltip>
    </div>
    <div id="color-press-range"
      style:position="absolute"
      style:top="513px"
      style:left="665px"
      style:width="255px"
    >
      <Slider range defaultValue={[30, 65]} tooltip={false}
        ariaLabelForHandle={['First', 'Last']} />
    </div>
  {:else if profile.peer === 'calendar'}
    <div
      style:position="absolute"
      style:top="70px"
      style:left="655px"
    >
      <DatePicker open classNames={{ popup: { root: 'color-press-calendar' } }} />
    </div>
  {/if}
  <button id="color-press-outside" type="button"
    style:position="absolute"
    style:top="635px"
    style:left="760px"
  >Outside</button>
  <output id="color-press-requests" hidden>{JSON.stringify(requests)}</output>
  <output id="color-press-actions" hidden>{JSON.stringify(actions)}</output>
</ConfigProvider>
