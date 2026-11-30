<script lang="ts">
  import { ConfigProvider, enUS, Tour, type TourPanelInfo, type TourStepProps } from '@woodger/antd';
  import reference from './ant-design-tour-css-object-reference.json';

  let { custom = false }: { custom?: boolean; } = $props();
  let phase = $state(0);
  let events = $state<string[]>([]);
  const { settings } = reference;

  const steps: TourStepProps[] = settings.steps.map((step, index) => ({
    ...step,
    title: 'Step ' + (index + 1),
    cover: 'Cover',
    description: editor,
    target: () => document.getElementById('anchor'),
    scrollIntoViewOptions: false,
    nextButtonProps: {
      ...step.nextButtonProps,
      onClick: () => events.push('next:' + index)
    },
    prevButtonProps: step.prevButtonProps && {
      ...step.prevButtonProps,
      onClick: () => events.push('prev:' + index)
    }
  }));
  const customSteps: TourStepProps[] = [{
    ...steps[1],
    mask: settings.mask,
    renderPanel: customPanel
  }];

  function getPortal() {
    const portal = document.getElementById('portal');
    if (!portal) {
      throw new Error('Missing Tour portal');
    }
    return portal;
  }
</script>

{#snippet editor()}
  <input id="editor" value="Initial" />
{/snippet}

{#snippet customPanel(info: TourPanelInfo, index: number)}
  <div id="custom-step" style={info.style} data-step={index}>
    <span id="custom-title" style={info.styles?.title}>Custom panel</span>
    {#if typeof info.mask === 'object'}
      <span id="custom-mask" style={info.mask.style}></span>
    {/if}
    <span id="custom-previous" style={info.prevButtonProps?.style}></span>
    <button type="button" id="custom-next" style={info.nextButtonProps?.style}
      onclick={info.onFinish}>Finish</button>
  </div>
{/snippet}

<div id="portal"></div>
<button type="button" id="anchor" style="margin:100px">Anchor</button>
<button type="button" id="probe-update" onclick={() => phase += 1}>Update styles</button>
<output id="probe-phase">{phase}</output>
<output id="probe-events">{JSON.stringify(events)}</output>
<ConfigProvider locale={enUS} tour={{ ...settings.provider, styles: () => settings.provider.styles }}>
  <Tour defaultOpen placement="bottom" steps={custom ? customSteps : steps}
    getPopupContainer={getPortal} mask={settings.mask} styles={() => settings.styles}
    style={settings.phases[phase]} onChange={index => events.push('change:' + index)} />
</ConfigProvider>
