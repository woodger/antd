<script lang="ts">
  import {
    ConfigProvider, Popconfirm, Popover, Slider, Tooltip, TypographyText, TooltipUniqueProvider
  } from '@woodger/antd';
  import {
    describeDirectPlacement, directPlacementSurface, type DirectPlacementProfile
  } from '../popup/direct-placement-driver';

  let { profile }: { profile: DirectPlacementProfile; } = $props();
  let stage = $state(0);
  let open = $state(false);
  const sample = $derived(describeDirectPlacement(profile));
  const surface = $derived(directPlacementSurface(profile, stage, open));
  const first = $derived(directPlacementSurface(profile, 3, open && stage === 0));
  const second = $derived(directPlacementSurface(profile, 6, open && stage === 1));
  const triggerStyle = { width: 100, height: 28, boxSizing: 'border-box' };
  const sectionStyle = $derived(profile === 'edge'
    ? 'position:fixed;left:100px;bottom:12px' : 'margin-top:70px');
</script>

{#snippet trigger()}
  <button type="button" id="direct-placement-anchor"
    style:width="100px" style:height="28px" style:box-sizing="border-box">Anchor</button>
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <main style:padding="100px">
    <button type="button" id="direct-placement-open" onclick={() => { open = !open; }}>Open</button>
    <button type="button" id="direct-placement-next" onclick={() => { stage += 1; }}>Next</button>
    <section style={sectionStyle}>
      <TooltipUniqueProvider>
        {#if profile === 'handoff'}
          <div style:display="flex" style:gap="180px">
            <Tooltip {...first} title="First payload" children={trigger} />
            <Tooltip {...second} title="Second payload">
              <button type="button" id="direct-placement-second"
                style:width="100px" style:height="28px" style:box-sizing="border-box">Second anchor</button>
            </Tooltip>
          </div>
        {:else if sample.family === 'popover'}
          <Popover {...surface} content="Details" children={trigger} />
        {:else if sample.family === 'popconfirm'}
          <Popconfirm {...surface} children={trigger} />
        {:else if sample.family === 'slider'}
          <Slider defaultValue={40} tooltip={surface} style={{ width: 300 }} />
        {:else if sample.family === 'typography'}
          <TypographyText id="direct-placement-anchor" style={{ ...triggerStyle, display: 'inline-block' }}
            ellipsis={{ tooltip: surface }}>Text that overflows the available width</TypographyText>
        {:else}
          <Tooltip {...surface} children={trigger} />
        {/if}
      </TooltipUniqueProvider>
    </section>
  </main>
</ConfigProvider>
