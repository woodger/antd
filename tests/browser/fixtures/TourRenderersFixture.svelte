<script lang="ts">
  import { createRawSnippet } from 'svelte';
  import { ConfigProvider, enUS, Tour, type TourPanelInfo, type TourProps,
    type TourStepProps } from '@woodger/antd';
  import { tourRendererModes, tourRendererTitles } from '../tour/tour-renderers-driver';

  let mode = $state<(typeof tourRendererModes)[number]>('Original');
  let current = $state(0);
  let open = $state(true);
  let single = $state(false);
  let anchor = $state<HTMLButtonElement>();
  let events = $state<unknown[][]>([]);
  type RenderArguments = { indicators?: [number, number]; actions?: [number, number]; };
  const observed: RenderArguments = {};
  let argumentsSnapshot = $state<RenderArguments | null>(null);
  const theme = { token: { motion: false } };

  /** Captures arguments independently of how often the framework evaluates renderers. */
  const indicatorsRender: TourProps['indicatorsRender'] = {
    render(step, total) {
      observed.indicators = [step, total];
      if (mode === 'Zero') return 0;
      if (mode === 'Bigint') return 0n;
      if (mode === 'Empty') return undefined;
      return ['Step ', [step + 1, '/', total], false];
    }
  };
  const actionsRender: TourProps['actionsRender'] = {
    /** Keeps the native action group alongside the same editable snippet across step changes. */
    render(original, { current: step, total }) {
      observed.actions = [step, total];
      if (mode === 'Zero' || mode === 'Bigint') return 0;
      if (mode === 'Empty') return null;
      return [editor, `${step + 1}/${total} `, [0, original, false]];
    }
  };

  /** Binds the step's current navigation and semantic style data to an authored button. */
  function panelAction(info: TourPanelInfo) {
    return createRawSnippet(() => ({
      render: () => '<button type="button" data-tour-step-action>Custom advance</button>',
      setup(element) {
        const style = info.styles?.actions;
        if (style !== undefined) element.setAttribute('style', style);
        element.className = info.classNames?.actions ?? '';

        const advance = () => info.onNext();
        element.addEventListener('click', advance);
        return () => element.removeEventListener('click', advance);
      }
    }));
  }

  const renderPanel: TourStepProps['renderPanel'] = {
    /** Replaces the whole panel while keeping the current step and its actions. */
    render(info, index) {
      if (mode === 'Zero') return 0;
      if (mode === 'Empty') return undefined;

      const title = typeof info.title === 'string' ? info.title : '';
      return [`${title} ${index}/${info.current}/${info.total}/${info.prefixCls} `,
        [0, panelAction(info)]];
    }
  };

  /** Defers the target lookup until Tour mounts and owns the portal. */
  const target = () => anchor;
  /** Includes first and last button metadata in the public callback sequence. */
  function nextButton(step: number): NonNullable<TourStepProps['nextButtonProps']> {
    return { onClick: event => events.push(['next', step, event.ctrlKey, event.currentTarget.tagName]) };
  }

  const steps: TourStepProps[] = [
    { title: tourRendererTitles[0], target, nextButtonProps: nextButton(0) },
    { title: tourRendererTitles[1], target, type: 'primary', nextButtonProps: nextButton(1) },
    { title: tourRendererTitles[2], target, renderPanel, classNames: { actions: 'step-actions' },
      styles: { actions: { outlineOffset: 6 } } },
    { title: tourRendererTitles[3], target, renderPanel: undefined }
  ];
  const singleStep: TourStepProps[] = [{ title: 'Single guide', target, nextButtonProps: nextButton(0) }];

  /** Applies each controlled request and records the callback before the next button's notification. */
  function change(step: number) {
    current = step;
    events.push(['change', step]);
  }

  /** Records the closed step even when a completion callback follows. */
  function close(step: number) {
    open = false;
    events.push(['close', step]);
  }

  /** Reopens a separate one-step configuration after the fallback panel finishes. */
  function openSingle() {
    single = true;
    current = 0;
    open = true;
  }
</script>

{#snippet editor()}
  <input aria-label="Tour action draft" data-tour-renderer-draft defaultValue="Initial draft" />
{/snippet}

<section id="tour-renderer-owner">
  <button type="button" id="tour-renderer-anchor" bind:this={anchor}>Guide target</button>
  {#each tourRendererModes as value (value)}
    <button type="button" onclick={() => { mode = value; }}>{value}</button>
  {/each}
  <button type="button" onclick={openSingle}>Open single step</button>
  <button type="button" onclick={() => { argumentsSnapshot = { ...observed }; }}>Read render arguments</button>
  <output id="tour-renderer-events">{JSON.stringify(events)}</output>
  <output id="tour-renderer-arguments">{JSON.stringify(argumentsSnapshot)}</output>
  <ConfigProvider locale={enUS} {theme}>
    <Tour rootClassName="renderer-tour" {open} {current} mask={false}
      steps={single ? singleStep : steps} {indicatorsRender} {actionsRender}
      onChange={change} onClose={close} onFinish={() => events.push(['finish'])} />
  </ConfigProvider>
</section>
