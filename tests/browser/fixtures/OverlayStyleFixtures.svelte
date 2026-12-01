<script lang="ts">
  import { ConfigProvider, Popconfirm, Popover, Tooltip } from '@woodger/antd';
  import reference from './ant-design-overlay-style-reference.json' with { type: 'json' };

  type Kind = 'tooltip' | 'popover' | 'popconfirm';
  let { initialKind }: { initialKind?: Kind } = $props();
  const query = new URLSearchParams(globalThis.location?.search);
  const kind = $derived(initialKind ?? query.get('kind') ?? 'tooltip');
  const fresh = query.get('fresh') === 'true';
  const { settings, sequence } = reference;
  const theme = { token: { motion: false } };
  const provider = { style: settings.provider.style, styles: () => settings.provider.styles };
  const popoverConfig = $derived(kind === 'popover' ? provider
    : kind === 'popconfirm' ? settings.popconfirmPopover : undefined);
  const wrapperStyle = '--popup-local-style:' + settings.style['--popup-local-style'];
  let step = $state(0);
  const activeFrame = $derived(sequence[step]);
  const title = $derived(activeFrame.phase === 0 ? 'Before' : 'After');
  const popupProps = $derived({
    open: activeFrame.open,
    forceRender: true,
    fresh,
    trigger: [] as const,
    motion: { motionName: '' },
    color: settings.color,
    style: wrapperStyle
  });

  /** The semantic callback samples the current phase when the overlay resolves styles. */
  function slotStyles() {
    return settings.phases[activeFrame.phase];
  }
</script>

{#snippet trigger()}
  <button id="styled-trigger" type="button">Overlay trigger</button>
{/snippet}

<section id="overlay-style-fixture">
  <select aria-label="Overlay style phase" bind:value={step}>
    {#each sequence as stage, index (stage.id)}
      <option value={index}>{stage.id}</option>
    {/each}
  </select>
  <ConfigProvider {theme}
    tooltip={kind === 'tooltip' ? provider : undefined}
    popover={popoverConfig}
    popconfirm={kind === 'popconfirm' ? provider : undefined}>
    {#if kind === 'popconfirm'}
      <Popconfirm {...popupProps} {title} description="Content" styles={slotStyles} children={trigger} />
    {:else if kind === 'popover'}
      <Popover {...popupProps} {title} content="Content" styles={slotStyles} children={trigger} />
    {:else}
      <Tooltip {...popupProps} {title} styles={slotStyles} children={trigger} />
    {/if}
  </ConfigProvider>
</section>
