<script lang="ts">
  import {
    ConfigProvider, Popconfirm, Popover, Slider, Tooltip, TypographyText
  } from '@woodger/antd';
  import type { OutsidePressProfile } from '../popup/overlay-outside-press-driver';

  let { profile }: { profile: OutsidePressProfile; } = $props();
  let open = $state(true);
  let requests = $state<boolean[]>([]);
  const theme = { token: { motion: false } };
  const config = $derived(profile.provider ? { trigger: profile.provider } : undefined);
  const options = $derived({
    title: 'Overlay',
    trigger: profile.trigger, hideAction: profile.hideAction,
    rootClassName: 'outside-press-surface',
    unique: Boolean(profile.shared),
    mask: profile.lockedMask, maskClosable: !profile.lockedMask,
    onOpenChange: (next: boolean) => { requests.push(next); }
  });

  function setOpen(next: boolean) {
    if (profile.accept) open = next;
  }
</script>

{#snippet trigger()}
  <button type="button" id="outside-press-trigger">Trigger</button>
{/snippet}

{#snippet body()}
  <button type="button" id="outside-press-inside" onmousedown={event => event.preventDefault()}>
    Inside
  </button>
{/snippet}

<ConfigProvider {theme}
  tooltip={profile.family === 'tooltip' || profile.family === 'typography' ? config : undefined}
  popover={profile.family === 'popover' ? config : undefined}
  popconfirm={profile.family === 'popconfirm' ? config : undefined}>
  <Tooltip.UniqueProvider>
    <div style:margin="130px 120px">
      {#if profile.family === 'tooltip'}
        <Tooltip {...options} title={body} bind:open={() => open, setOpen} children={trigger} />
      {:else if profile.family === 'popover'}
        <Popover {...options} content={body} bind:open={() => open, setOpen} children={trigger} />
      {:else if profile.family === 'popconfirm'}
        <Popconfirm {...options} description={body}
          bind:open={() => open, setOpen} children={trigger} />
      {:else}
        <TypographyText id="outside-press-trigger" tabindex={0}
          style="display: inline-block; width: 90px;"
          ellipsis={{ tooltip: { ...options, open, title: body } }}>
          The quick brown fox jumped over a lazy dog that was ready for bed
        </TypographyText>
      {/if}
    </div>
    {#if profile.range}
      <div id="outside-press-range" style:width="240px" style:margin="40px 120px">
        <Slider range defaultValue={[30, 65]}
          ariaLabelForHandle={['First', 'Last']} tooltip={false} />
      </div>
    {/if}
    {#if profile.peer}
      <div style:margin="80px 120px">
        <Tooltip defaultOpen trigger={[]} unique={false}>
          {#snippet title()}
            <button type="button" id="outside-press-peer">Peer panel</button>
          {/snippet}
          <span>Peer trigger</span>
        </Tooltip>
      </div>
    {/if}
    <button type="button" id="outside-press-control" onmousedown={event => event.preventDefault()}>
      Outside
    </button>
    <output id="outside-press-requests">{JSON.stringify(requests)}</output>
  </Tooltip.UniqueProvider>
</ConfigProvider>
