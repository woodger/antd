<script lang="ts">
  import {
    AvatarGroup, ConfigProvider, Popconfirm, Popover, Slider, Tooltip, TypographyText,
    TooltipUniqueProvider
  } from '@woodger/antd';
  import {
    backgroundSurface, createBackgroundPriorityMotion, type BackgroundPhase, type UniqueBackgroundProfile
  } from '../popup/unique-background-driver';

  let { profile }: { profile: UniqueBackgroundProfile; } = $props();
  let stage = $state(0);
  let frames = $state.raw<BackgroundPhase[]>([]);
  const motion = $derived(profile === 'priority' || profile === 'transfer');
  const surface = $derived(backgroundSurface(profile, stage));
  const firstSize = { width: 180, height: 68 };
  const secondSize = { width: 141, height: 44 };
  const priorityMotion = createBackgroundPriorityMotion(frame => { frames = [...frames, frame]; });
  const members = [
    { key: 'a', text: 'A', label: 'Alpha' }, { key: 'b', text: 'B', label: 'Beta' }
  ];
</script>

{#snippet trigger()}
  <button id="unique-background-trigger" type="button">Trigger</button>
{/snippet}

<ConfigProvider theme={{ token: { motion, motionDurationSlow: '0.6s' } }}>
  <main style:padding="100px">
    <TooltipUniqueProvider>
      {#if profile === 'popover'}
        <Popover {...surface} content="Details" children={trigger} />
      {:else if profile === 'popconfirm'}
        <Popconfirm {...surface} children={trigger} />
      {:else if profile === 'slider'}
        <Slider defaultValue={42} tooltip={surface} style={{ width: 280 }} />
      {:else if profile === 'typography'}
        <TypographyText id="unique-background-trigger" style={{ width: 100 }}
          ellipsis={{ tooltip: surface }}>
          Text that overflows the available width
        </TypographyText>
      {:else if profile === 'avatar'}
        <AvatarGroup items={members} max={{ count: 1, popover: surface }} />
      {:else if profile === 'priority'}
        <Tooltip {...surface} popupMotion={priorityMotion} children={trigger} />
      {:else if profile === 'transfer'}
        <div style:display="flex" style:gap="180px">
          <Tooltip {...surface} title="First payload" popupMotion={{ motionName: '' }}
            uniqueContainerStyle={firstSize} children={trigger} />
          <Tooltip {...surface} title="Second payload" popupMotion={{ motionName: '' }}
            uniqueContainerStyle={secondSize}>
            <button id="unique-background-next-owner" type="button">Next owner</button>
          </Tooltip>
        </div>
      {:else}
        <Tooltip {...surface} children={trigger} />
      {/if}
    </TooltipUniqueProvider>
    <button id="unique-background-next" type="button" onclick={() => { stage += 1; }}>Next</button>
    <output id="unique-background-stage" hidden>{stage}</output>
    <output id="unique-background-motion" hidden>{JSON.stringify(frames)}</output>
  </main>
</ConfigProvider>
