<script lang="ts">
  // Retains the ARIA target while the visit and leave phase govern content lifetime.
  import { untrack } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import { useCssMotion } from '../motion/css-motion.svelte';
  import type { CssMotionConfig } from '../motion/css-motion.types';
  import type { CollapseContent } from './collapse.types';

  let {
    id,
    labelledBy,
    itemKey,
    open,
    region,
    children,
    prefix = 'ant-collapse',
    bodyClass,
    bodyStyle,
    forceRender = false,
    destroyOnHidden = false,
    motionConfig,
    motionEnabled = false
  }: {
    id: string;
    labelledBy: string;
    itemKey: string;
    open: boolean;
    region: boolean;
    children?: CollapseContent;
    prefix?: string;
    bodyClass?: string;
    bodyStyle?: string;
    forceRender?: boolean;
    destroyOnHidden?: boolean;
    motionConfig?: CssMotionConfig;
    motionEnabled?: boolean;
  } = $props();
  const initialVisibility = untrack(() => open);
  let panel = $state<HTMLDivElement>();
  let mounted = $state(false);
  const animated = $derived(motionConfig !== undefined);
  const motion = useCssMotion(() => animated ? panel : undefined, () => panel, () => ({
    motion: motionConfig ?? {},
    enabled: motionEnabled,
    present: true,
    visible: open,
    initialVisibility,
    settleWithoutAnimation: true
  }));
  let leaving = $derived(motion.state.phase === 'leave');
  let hidden = $derived(!open && !leaving);
  let renderContent = $derived(open || forceRender || mounted && (leaving || !destroyOnHidden));

  // Tracks whether the panel has ever mounted, so it can be retained without copying open through an effect.
  function rememberContent() {
    mounted = true;
    return () => {
      mounted = false;
    };
  }
</script>

<style>
  [data-collapse-panel] {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  [data-collapse-panel][hidden] { display: none; }
  [data-collapse-motion] {
    overflow: hidden;
    transition:
      height var(--ant-motion-duration-mid) var(--ant-motion-ease-in-out),
      opacity var(--ant-motion-duration-mid) var(--ant-motion-ease-in-out) !important;
  }
</style>

<div bind:this={panel} {id} role={region ? 'region' : undefined}
  aria-labelledby={region ? labelledBy : undefined} {hidden} inert={leaving || undefined}
  aria-hidden={leaving || undefined} data-collapse-panel={itemKey}
  data-collapse-motion={motion.state.className ? '' : undefined}
  class={[`${prefix}-panel`, hidden && `${prefix}-panel-hidden`, motion.state.className]}
  style={motion.state.style} ontransitionend={motion.end}>
  {#if renderContent}<div class={[`${prefix}-body`, bodyClass]} data-ant-collapse-part="body" style={bodyStyle || undefined} {@attach rememberContent}><RenderContent value={children} /></div>{/if}
</div>
