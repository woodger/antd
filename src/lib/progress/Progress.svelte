<script lang="ts">
  import '../style/base.css';
  import './progress.css';
  import { onMount } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import ProgressCircle from './ProgressCircle.svelte';
  import { progressCircleIcons } from './progress-circle-icons';
  import { statusIcons } from '../icon/status-icons';
  import { defaultIconPrefix, prefixedIconClass } from '../icon/icon-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  import { getProgressPrefixCss } from './progress-prefix.engine';
  import {
    getProgressCircleGeometry,
    normalizeProgressPercent,
    resolveProgressCircleSize,
    resolveProgressLineSize,
    resolveProgressStatus
  } from './progress.engine';
  import {
    progressGradient,
    progressLineSteps,
    progressSuccessPercent,
    isProgressColorBright
  } from './progress-line.engine';
  import { ruRU } from '../types';
  import type {
    ProgressCircleSize, ProgressProps, ProgressSemanticInfo, ProgressSemanticSlots
  } from './progress.types';

  let {
    type = 'line',
    percent = 0,
    status,
    size: providedSize,
    strokeWidth,
    showInfo = true,
    format,
    strokeColor,
    railColor,
    gapDegree,
    gapPlacement,
    strokeLinecap = 'round',
    success,
    steps,
    rounding,
    percentPosition = {},
    prefixCls,
    classNames,
    styles,
    rootClassName,
    children,
    nativeElement = $bindable(),
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    'aria-valuetext': ariaValueText,
    class: className = '',
    style,
    ...rest
  }: ProgressProps = $props();
  const config = useConfig();
  const componentTheme = useComponentTheme('Progress');
  const icons = {
    line: { success: 'check-circle', exception: 'close-circle' },
    circle: { success: 'check', exception: 'close' }
  } as const;
  let host = $state<HTMLDivElement>();
  let prefix = $derived(config.getPrefixCls('progress', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(prefix !== 'ant-progress');
  const iconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix ? undefined : config.iconPrefixCls);
  let prefixCss = $derived(runtimeStyles && getProgressPrefixCss(prefix, iconPrefix));
  let size = $derived(providedSize ?? 'medium');
  let value = $derived(normalizeProgressPercent(percent));
  let successValue = $derived(progressSuccessPercent(success));
  let resolvedStatus = $derived(resolveProgressStatus(
    success?.percent === undefined ? value : Number.parseInt(String(success.percent), 10),
    status
  ));
  let lineSize = $derived(resolveProgressLineSize(size));
  let diameter = $derived(resolveProgressCircleSize(
    (providedSize ?? 'medium') as ProgressCircleSize
  ));
  let circle = $derived(getProgressCircleGeometry(value, diameter, strokeWidth));
  let stepCount = $derived(typeof steps === 'object' ? steps.count : steps ?? 0);
  let stepLayout = $derived(steps
    ? progressLineSteps(stepCount, percent, size, rounding) : undefined);
  let pureLine = $derived(type === 'line' && !steps);
  let infoAlign = $derived(percentPosition.align ?? 'end');
  let infoPosition = $derived(percentPosition.type ?? 'outer');
  let lineColor = $derived(Array.isArray(strokeColor) ? strokeColor[0] : strokeColor);
  let background = $derived(typeof lineColor === 'object'
    ? progressGradient(lineColor, config.direction === 'rtl') : lineColor);
  let squareCorners = $derived(strokeLinecap !== 'round' ? 'border-radius: 0px;' : '');
  let bright = $derived(isProgressColorBright(strokeColor));
  let strings = $derived({ ...ruRU.progress, ...config.locale.progress });
  // The legacy single-parameter callback keeps the same invocation count and arguments.
  let text = $derived(format
    ? format.length > 1 || success !== undefined ? format(value, successValue) : format(value)
    : `${value}%`);
  let plainText = $derived(typeof text === 'string' || typeof text === 'number'
    ? String(text) : `${value}%`);
  let valueText = $derived(
    ariaValueText ?? (format ? plainText
      : resolvedStatus === 'success' ? `${plainText}, ${strings.successText}`
        : resolvedStatus === 'exception' ? `${plainText}, ${strings.exceptionText}` : plainText)
  );
  let statusIcon = $derived(
    !format && infoPosition !== 'inner'
      && (resolvedStatus === 'success' || resolvedStatus === 'exception')
      ? icons[type === 'line' ? 'line' : 'circle'][resolvedStatus] : undefined
  );
  let semanticInfo = $derived<ProgressSemanticInfo>({ props: {
    ...rest,
    id,
    type,
    percent,
    status,
    size,
    strokeWidth,
    showInfo,
    format,
    strokeColor,
    railColor,
    gapDegree,
    gapPlacement,
    strokeLinecap,
    success,
    steps,
    rounding,
    percentPosition,
    prefixCls,
    classNames,
    styles,
    rootClassName,
    children,
    class: className,
    style
  } as ProgressSemanticInfo['props'] });
  let semantics = $derived.by(() => {
    const inheritedClasses = config.progress?.classNames;
    const inheritedStyles = config.progress?.styles;
    const contextClasses = typeof inheritedClasses === 'function'
      ? inheritedClasses(semanticInfo) : inheritedClasses;
    const contextStyles = typeof inheritedStyles === 'function'
      ? inheritedStyles(semanticInfo) : inheritedStyles;
    const localClasses = typeof classNames === 'function' ? classNames(semanticInfo) : classNames;
    const localStyles = typeof styles === 'function' ? styles(semanticInfo) : styles;
    const classes: ProgressSemanticSlots = {};
    const slots: ProgressSemanticSlots<CSSStyle> = {};

    for (const slot of ['root', 'body', 'rail', 'track', 'indicator'] as const) {
      classes[slot] = [contextClasses?.[slot], localClasses?.[slot]].filter(Boolean).join(' ');
      slots[slot] = mergeInlineStyleLayers(
        contextStyles?.[slot],
        slot === 'root' ? config.progress?.style : undefined,
        localStyles?.[slot],
        slot === 'root' ? style : undefined
      );
    }
    return { classes, styles: slots };
  });

  let lineRailStyle = $derived(inlineStyleText(
    `height: ${lineSize.height}px;`
      + (railColor ? `background: ${railColor};` : '')
      + squareCorners,
    semantics.styles.rail
  ));
  let lineTrackStyle = $derived(inlineStyleText(
    `width: ${value}%;`
      + `height: ${lineSize.height}px;`
      + (background
        ? `background: ${background};`
          + `--progress-line-stroke-color: ${background};`
        : '')
      + squareCorners,
    semantics.styles.track
  ));
  let lineSuccessStyle = $derived(inlineStyleText(
    `width: ${successValue}%;`
      + `height: ${lineSize.height}px;`
      + (success?.strokeColor ? `background-color: ${success.strokeColor};` : '')
      + squareCorners,
    semantics.styles.track
  ));

  function stepColor(active: boolean, index: number): string {
    if (!active) {
      return railColor ?? '';
    }
    if (Array.isArray(strokeColor)) {
      return strokeColor[index] ?? '';
    }

    return typeof strokeColor === 'string' ? strokeColor : '';
  }

  onMount(() => {
    nativeElement = host;
    return () => { nativeElement = undefined; };
  });
</script>

<style>
  [data-ant-progress-root]:not([data-ant-progress-steps]) {
    min-width: 0;
    max-width: 100%;
  }
  [data-ant-progress-type="line"]:not([data-ant-progress-steps]) [data-ant-progress-part="body"], [data-ant-progress-type="line"]:not([data-ant-progress-steps]) [data-ant-progress-part="rail"] { min-width: 0; }
  [data-ant-progress-type="line"] [data-ant-progress-part="indicator"][data-ant-progress-position="outer"]:not([data-ant-progress-icon]) {
    flex: none;
    max-width: 50%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  [data-ant-progress-glyph] {
    display: inline-flex;
    line-height: 0;
    vertical-align: -0.125em;
  }
  [data-ant-progress-direction="rtl"][data-ant-progress-active] [data-ant-progress-part="track"]::after { animation-name: ant-svelte-progress-rtl-active; }
  @keyframes ant-svelte-progress-rtl-active {
    0% {
      transform: translateX(100%) scaleX(0);
      opacity: 0.1;
    }
    20% {
      transform: translateX(100%) scaleX(0);
      opacity: 0.5;
    }
    to {
      transform: translateX(0) scaleX(1);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    [data-ant-progress-root] [data-ant-progress-part="track"], [data-ant-progress-root] [data-ant-progress-part="step"] { transition: none; }
    [data-ant-progress-root][data-ant-progress-active] [data-ant-progress-part="track"]::after { animation: none; }
    [data-ant-progress-root] [data-ant-progress-part="indicator"] :global(*) {
      animation: none !important;
      transition: none !important;
    }
  }
</style>

{#snippet indicator()}
  <span class={[
    `${prefix}-indicator`,
    pureLine && [`${prefix}-indicator-${infoPosition}`, `${prefix}-indicator-${infoAlign}`],
    type === 'line' && infoPosition === 'inner' && bright && `${prefix}-indicator-bright`,
    semantics.classes.indicator
  ]} data-ant-progress-part="indicator" data-ant-progress-position={pureLine ? infoPosition : undefined}
    data-ant-progress-icon={Boolean(statusIcon) || undefined}
    style={inlineStyleText(semantics.styles.indicator)}
    title={typeof text === 'function' || Array.isArray(text) ? undefined : valueText}
    dir={statusIcon || infoPosition === 'inner' || steps ? undefined : 'auto'}>{#if statusIcon}
      {@const result = resolvedStatus === 'success' ? 'success' : 'exception'}
      {@const filledIcon = result === 'success' ? 'check-circle-filled' : 'close-circle-filled'}
      {@const path = type === 'line' ? statusIcons[filledIcon] : progressCircleIcons[result]}
      <span class={iconPrefix ? prefixedIconClass(iconPrefix, statusIcon) : defaultIconPrefix}
        data-ant-progress-glyph role="img" aria-label={statusIcon}><svg
          viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor"
          fill-rule={type === 'line' && result === 'exception' ? 'evenodd' : undefined}
          aria-hidden="true" focusable="false"><path d={path} /></svg></span>{:else if typeof text === 'function'}{@render text()}
    {:else if Array.isArray(text)}<RenderContent value={text} />
    {:else if typeof text !== 'boolean'}{text}{/if}</span>
{/snippet}

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`progress-prefix:${prefix}`} />{/if}<div
  bind:this={host} {id} role="progressbar"
  aria-label={ariaLabel ?? (ariaLabelledby ? undefined : strings.label)}
  aria-labelledby={ariaLabelledby} aria-describedby={ariaDescribedby}
  aria-valuemin="0" aria-valuemax="100" aria-valuenow={value} aria-valuetext={valueText}
  dir={config.direction} data-ant-progress-root data-ant-progress-type={type}
  data-ant-progress-steps={Boolean(steps) || undefined}
  data-ant-progress-prefix={hasCustomPrefix ? prefix : undefined}
  data-ant-progress-icon-prefix={iconPrefix}
  data-ant-progress-direction={config.direction}
  data-ant-progress-active={resolvedStatus === 'active' || undefined}
  class={[
    prefix, 'ant-progress-css-var', componentTheme.className,
    `${prefix}-status-${resolvedStatus}`, type !== 'line' && `${prefix}-circle`,
    type === 'circle' && resolveProgressCircleSize(size as ProgressCircleSize) <= 20
      && `${prefix}-inline-circle`,
    pureLine && [`${prefix}-line`, `${prefix}-line-align-${infoAlign}`,
      `${prefix}-line-position-${infoPosition}`],
    steps && `${prefix}-steps`, showInfo && `${prefix}-show-info`,
    size === 'small' && `${prefix}-small`, config.direction === 'rtl' && `${prefix}-rtl`,
    config.progress?.class, className, rootClassName, semantics.classes.root
  ]} style={inlineStyleText(componentTheme.style, semantics.styles.root) || undefined}
  {...rest}>
  {#if type !== 'line'}
    <ProgressCircle {prefix} {type} percent={value} {diameter} strokeWidth={circle.strokeWidth}
      strokeColor={lineColor} railColor={railColor} {strokeLinecap} {success} {steps}
      {gapDegree} {gapPlacement} classes={semantics.classes}
      styles={semantics.styles} indicator={showInfo ? indicator : undefined} />
  {:else if steps && stepLayout}
    <div class={[`${prefix}-steps-body`, semantics.classes.body]}
      style={inlineStyleText(semantics.styles.body)}
      data-ant-progress-part="body">
      {#each stepLayout.items as active, index}
        <div class={[`${prefix}-steps-item`, active && `${prefix}-steps-item-active`,
          semantics.classes.track]} data-ant-progress-part="step"
          style={inlineStyleText(
            `background-color: ${stepColor(active, index)};`
              + `width: ${stepLayout.width}px;`
              + `height: ${stepLayout.height}px;`,
            semantics.styles.track
          )}></div>
      {/each}
      {#if showInfo}{@render indicator()}{/if}
    </div>
  {:else}
    <div class={[`${prefix}-body`, infoAlign === 'center' && infoPosition === 'outer'
      && `${prefix}-body-layout-bottom`, semantics.classes.body]} data-ant-progress-part="body"
      style={inlineStyleText(`width: ${lineSize.width};`, semantics.styles.body)}>
      <div class={[`${prefix}-rail`, semantics.classes.rail]} data-ant-progress-part="rail"
        style={lineRailStyle}>
        <div class={[`${prefix}-track`, semantics.classes.track]} data-ant-progress-part="track"
          style={lineTrackStyle}>
          {#if showInfo && infoPosition === 'inner'}{@render indicator()}{/if}
        </div>
        {#if success?.percent !== undefined}
          <div class={[`${prefix}-track ${prefix}-track-success`, semantics.classes.track]}
            data-ant-progress-part="track"
            style={lineSuccessStyle}></div>
        {/if}
      </div>
      {#if showInfo && infoPosition === 'outer'}{@render indicator()}{/if}
    </div>
  {/if}
</div>
