<script module lang="ts">
  import type { StepsIconNode, StepsIconProps } from './steps-expanded.types';

  /** Defers mounting the standard icon until its content is rendered inside the step. */
  function createStepIcon(props: StepsIconProps = {}): StepsIconNode {
    return { iconProps: props };
  }
</script>

<script lang="ts">
  import Tooltip from '../tooltip/Tooltip.svelte';
  import CloseOutlined from '../icon/CloseOutlined.svelte';
  import EllipsisIcon from '../icon/EllipsisIcon.svelte';
  import OutlinedIcon from '../icon/OutlinedIcon.svelte';
  import RenderContent from '../RenderContent.svelte';
  import StepIcon from './StepIcon.svelte';
  import { setStepsIcon } from './steps-icon-context';
  import { useWave } from '../wave/wave.svelte';
  import { stepsDataHasContent } from './steps-data.engine';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import { encodeDomIdKey } from '../dom-id';
  import type { StepItemViewProps, StepsIconContent } from './steps-expanded.types';
  let {
    prefixCls = 'ant-steps',
    item,
    index,
    status,
    active,
    blocked,
    nextStatus,
    rootId,
    statusText,
    composed,
    classes,
    slots,
    dot,
    panel,
    inline,
    percent,
    iconRender,
    ellipsis,
    sourceKey,
    onChoose,
    waveDisabled,
    waveColorSource
  }: StepItemViewProps = $props();
  const wave = useWave('Steps', () => blocked || !!waveDisabled, () => waveColorSource);
  let localClasses = $derived(item.classNames ?? {});
  let localStyles = $derived(item.styles ?? {});
  const itemStyle = $derived(inlineStyleText(slots.item, localStyles.root, item.style));
  let iconItem = $derived.by(() => {
    const { originalKey: _originalKey, ...data } = item;
    return {
      ...data, key: sourceKey, status,
      ...(ellipsis ? { icon: ellipsisGlyph, class: `${prefixCls}-item-ellipsis` } : {})
    };
  });
  const iconInfo = $derived({ index, active, item: iconItem });
  let progress = $derived(!dot && !item.icon && status === 'process' && percent !== undefined);
  setStepsIcon({
    get prefixCls() {
      return prefixCls;
    },
    get className() {
      return ['ant-wave-target', classes.itemIcon, localClasses.icon].filter(Boolean).join(' ');
    },
    get style() {
      return mergeInlineStyleLayers(slots.itemIcon, localStyles.icon);
    },
    get decorative() {
      return !progress;
    }
  });
  const encodedKey = $derived(encodeDomIdKey(item.key));
  let statusId = $derived(`${rootId}-status-${encodedKey}`);
  let contentId = $derived(`${rootId}-content-${encodedKey}`);
</script>

<style>
  [data-ant-step-part="item"] { min-width: 0; }
  [data-ant-step-part="wrapper"], [data-ant-step-part="header"], [data-ant-step-part="trigger"] { min-width: 0; }
  [data-ant-step-part="header"] { flex-wrap: wrap; }
  [data-ant-step-part="title"], [data-ant-step-part="subtitle"], [data-ant-step-part="content"] { overflow-wrap: anywhere; }
  [data-ant-step-part="subtitle"] { flex-shrink: 1; }
  [data-ant-step-part="trigger"] {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    min-height: var(--ant-cmp-steps-heading-height);
    max-width: 100%;
    border: 0;
    padding: 0;
    margin: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  [data-ant-step-part="trigger"]:disabled { cursor: default; }
  [data-ant-step-part="trigger"]:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: -2px;
    border-radius: var(--ant-border-radius-sm);
  }
  [data-ant-step-part="item"] :global([data-ant-step-part="icon"] svg) {
    max-width: 100%;
    max-height: 100%;
  }
  [data-ant-step-part="status"] {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>

{#snippet ellipsisGlyph()}<EllipsisIcon />{/snippet}
{#snippet originalIcon()}
  <StepIcon>
    {#if ellipsis}{@render ellipsisGlyph()}
    {:else if dot || item.icon}<RenderContent value={item.icon} />
    {:else if status === 'finish'}<OutlinedIcon name="check" class={`${prefixCls}-item-icon-finish`} />
    {:else if status === 'error'}<CloseOutlined class={`${prefixCls}-item-icon-error`} />
    {:else}
      {#if progress}
        <svg class={`${prefixCls}-item-progress-icon-svg`} viewBox="0 0 100 100" width="100%" height="100%" role="progressbar" aria-valuemax="100" aria-valuemin="0" aria-valuenow={percent}>
          <circle class={`${prefixCls}-item-progress-icon-circle ${prefixCls}-item-progress-icon-circle-rail`}></circle>
          <circle class={`${prefixCls}-item-progress-icon-circle ${prefixCls}-item-progress-icon-circle-ptg`} stroke-dasharray={`calc(var(--ant-cmp-steps-progress-radius) * 2 * ${Math
              .PI * percent! / 100}) 9999`} transform="rotate(-90 50 50)"></circle>
        </svg>
      {/if}
      <span class={`${prefixCls}-item-icon-number`}>{index + 1}</span>
    {/if}
  </StepIcon>
{/snippet}
{#snippet renderIconContent(content: StepsIconContent)}
  {#if Array.isArray(content)}
    {#each content as element}{@render renderIconContent(element)}{/each}
  {:else if content && typeof content === 'object' && 'iconProps' in content}
    {@const { children, ...props } = content.iconProps}
    <StepIcon {...props}>{@render renderIconContent(children)}</StepIcon>
  {:else if typeof content === 'function'}{@render content()}
  {:else if typeof content !== 'boolean'}{content}{/if}
{/snippet}
{#snippet title()}
  {#if stepsDataHasContent(item.title)}<svelte:element this={composed ? 'div' : 'span'}
    data-ant-step-part="title" class={[`${prefixCls}-item-title`, classes.itemTitle, localClasses.title]}
    style={inlineStyleText(slots.itemTitle, localStyles.title)}><RenderContent value={item.title} /></svelte:element>{/if}
  {#if stepsDataHasContent(item.subTitle)}<svelte:element this={composed ? 'div' : 'span'} data-ant-step-part="subtitle" class={[
      `${prefixCls}-item-subtitle`,
      classes.itemSubtitle,
      localClasses.subtitle
    ]} style={inlineStyleText(slots.itemSubtitle, localStyles.subtitle)}
      title={typeof item.subTitle === 'string' ? item.subTitle : undefined}><RenderContent value={item.subTitle} /></svelte:element>{/if}
{/snippet}
{#snippet tooltipContent()}<RenderContent value={item.content} />{/snippet}
{#snippet wrapper()}
  <div data-ant-step-part="wrapper" class={[`${prefixCls}-item-wrapper`, classes.itemWrapper, localClasses.wrapper]} style={inlineStyleText(slots.itemWrapper, localStyles.wrapper)}>
    {#if typeof iconRender === 'function'}
      {@render iconRender(originalIcon, { ...iconInfo, components: { Icon: StepIcon } })}
    {:else if iconRender}
      {@render renderIconContent(iconRender.render(originalIcon, {
        ...iconInfo, components: { Icon: createStepIcon }
      }))}
    {:else}{@render originalIcon()}{/if}
    <div data-ant-step-part="section" class={[
        `${prefixCls}-item-section`,
        classes.itemSection,
        localClasses.section
      ]} style={inlineStyleText(slots.itemSection, localStyles.section)}>
      <div data-ant-step-part="header" class={[
          `${prefixCls}-item-header`,
          classes.itemHeader,
          localClasses.header
        ]} style={inlineStyleText(slots.itemHeader, localStyles.header)}>
        {#if onChoose}<button type="button" data-ant-step-part="trigger" class={`${prefixCls}-item-trigger`} data-steps-key={item.key} disabled={blocked} aria-current={active ? 'step' : undefined} aria-describedby={[statusId, item.content
            ? contentId
            : undefined].filter(Boolean).join(
              ' '
            )} onclick={onChoose}>{@render title()}</button>{:else}{@render title()}{/if}
        {#if nextStatus}<span class={[
            `${prefixCls}-item-rail`,
            `${prefixCls}-item-rail-${nextStatus}`,
            classes.itemRail,
            localClasses.rail
          ]} style={inlineStyleText(slots.itemRail, localStyles.rail)} aria-hidden="true"></span>{/if}
      </div>
      {#if statusText}<span data-ant-step-part="status" class={`${prefixCls}-item-status`} id={statusId}>{statusText}</span>{/if}
      {#if stepsDataHasContent(item.content)}<div data-ant-step-part="content" class={[
          `${prefixCls}-item-content`,
          classes.itemContent,
          localClasses.content
        ]} id={composed ? undefined : contentId} style={inlineStyleText(slots.itemContent, localStyles.content)}><RenderContent value={item.content} /></div>{/if}
    </div>
  </div>
{/snippet}

<li data-ant-step-part="item" {@attach wave} class={[
    `${prefixCls}-item`,
    `${prefixCls}-item-${status}`,
    active && `${prefixCls}-item-active`,
    blocked && `${prefixCls}-item-disabled`,
    (item.icon || ellipsis) && `${prefixCls}-item-custom`,
    ellipsis && `${prefixCls}-item-ellipsis`,
    onChoose && !blocked && `${prefixCls}-item-clickable`,
    !stepsDataHasContent(item.title)
    && !stepsDataHasContent(item.subTitle)
    && `${prefixCls}-item-empty-header`,
    item.class,
    classes.item,
    localClasses.root
  ]}
  style={itemStyle} aria-current={!composed && !onChoose && active ? 'step' : undefined}
  data-steps-key={item.key}>
  {#if inline && item.content}<Tooltip destroyOnHidden title={tooltipContent}>{@render wrapper()}</Tooltip>{:else}{@render wrapper()}{/if}
  {#if panel}<svg aria-hidden="true" class={`${prefixCls}-panel-arrow`} viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M 0 0 L 100 50 L 0 100" /></svg>{/if}
</li>
