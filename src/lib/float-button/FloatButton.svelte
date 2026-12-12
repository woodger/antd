<script lang="ts">
  import '../style/base.css';
  import './float-button.css';
  import Button from '../button/Button.svelte';
  import ButtonLabel from '../button/ButtonLabel.svelte';
  import Badge from '../badge/Badge.svelte';
  import Tooltip from '../tooltip/Tooltip.svelte';
  import FloatButtonIcon from './FloatButtonIcon.svelte';
  import { buttonHasContent, buttonText } from '../button/button.engine';
  import { useConfig } from '../config-provider/config-context';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { useZIndex } from '../popup/z-index-context.svelte';
  import { useFloatButton } from './float-button-context';
  import { getFloatButtonPrefixCss } from './float-button-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { connectFeedbackFocus } from '../feedback.dom';
  import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
  import type { BadgeProps } from '../badge/badge.types';
  import type { TooltipProps } from '../tooltip/tooltip.types';
  import type { FloatButtonProps } from './float-button.types';
  let {
    type = 'default',
    shape = 'circle',
    icon,
    content,
    tooltip,
    badge,
    classNames,
    styles,
    class: className = '',
    rootClassName = '',
    style,
    prefixCls: customizePrefixCls,
    nativeElement = $bindable(),
    ...rest
  }: FloatButtonProps = $props();
  const config = useConfig();
  const componentTheme = useComponentTheme('FloatButton');
  const layer = useZIndex('container');
  const buttonThemeStyle = $derived(
    [componentTheme.style, layer.style].filter(Boolean).join(';') || undefined
  );
  const group = useFloatButton();
  let prefixCls = $derived(customizePrefixCls === undefined && group?.prefixCls
    ? group.prefixCls : config.getPrefixCls('float-btn', customizePrefixCls));
  let rootPrefixCls = $derived(config.getPrefixCls());
  const runtimeStyles = useRuntimeStyles();
  const iconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix
    ? undefined : config.iconPrefixCls);
  const hasCustomPrefix = $derived(
    prefixCls !== 'ant-float-btn' || rootPrefixCls !== 'ant' || iconPrefix !== undefined
  );
  const prefixCss = $derived(
    runtimeStyles && getFloatButtonPrefixCss(prefixCls, rootPrefixCls, iconPrefix)
  );
  const prefixScope = $derived(`float-button-prefix:${prefixCls}:${rootPrefixCls}`
    + (iconPrefix === undefined ? '' : `:${iconPrefix}`));
  let actualShape = $derived(group?.shape || shape);
  let individual = $derived(group?.individual ?? true);
  let actualIcon = $derived(!buttonHasContent(content) && !icon ? defaultIcon : icon);
  let info = $derived(
    {
      props: {
        ...rest,
        type,
        shape: actualShape,
        icon,
        content,
        tooltip,
        badge,
        classNames,
        styles,
        class: className,
        rootClassName,
        style,
        prefixCls: customizePrefixCls
      }
    }
  );
  let classes = $derived(
    typeof classNames === 'function' ? classNames(info) ?? {} : classNames ?? {}
  );
  let slots = $derived(typeof styles === 'function' ? styles(info) ?? {} : styles ?? {});
  let combinedClasses = $derived(
    {
      root: [group?.classNames.root, classes.root].filter(Boolean).join(' '),
      icon: [`${prefixCls}-icon`, group?.classNames.icon, classes.icon].filter(Boolean).join(
        ' '
      ),
      content: [`${prefixCls}-content`, group?.classNames.content, classes.content].filter(
        Boolean
      )
        .join(
          ' '
        )
    }
  );
  let combinedStyles = $derived(
    {
      root: mergeInlineStyleLayers(group?.styles.root, slots.root),
      icon: mergeInlineStyleLayers(group?.styles.icon, slots.icon),
      content: mergeInlineStyleLayers(group?.styles.content, slots.content)
    }
  );
  let contentStyle = $derived(inlineStyleText(combinedStyles.content));
  let cleanBadge = $derived.by(() => {
    const source: Partial<BadgeProps> = badge ?? {};
    const {
      status: _status,
      text: _text,
      title: _title,
      children: _children,
      ...remaining
    } = source;
    return remaining;
  });
  let tooltipProps = $derived<Omit<TooltipProps, 'children'> | undefined>(
    tooltip === undefined || tooltip === null || tooltip === false || tooltip === ''
      ? undefined
      : isTooltipOptions(tooltip) ? tooltip : {
        title: tooltip === true ? emptyTooltip : tooltip
      }
  );
  let insert = $derived(
    !actualIcon && config.button?.autoInsertSpace !== false && badge === undefined
  );
  $effect(() => {
    if (nativeElement) {
      return connectFeedbackFocus(nativeElement);
    }
  });

  /** A FloatButton tooltip array is content. An options record supplies Tooltip props. */
  function isTooltipOptions(value: FloatButtonProps['tooltip']): value is Omit<TooltipProps, 'children'> {
    return value != null && typeof value === 'object' && !Array.isArray(value);
  }
</script>

{#snippet defaultIcon()}<FloatButtonIcon name="file-text" />{/snippet}
{#snippet emptyTooltip()}{/snippet}
{#snippet contentNode()}
  {#if Array.isArray(content)}<ButtonLabel value={content} {insert}
    class={combinedClasses.content} style={contentStyle} />
  {:else if typeof content === 'number'}{content}
  {:else if typeof content === 'function' || typeof content === 'string' && content !== ''}
    <span class={combinedClasses.content} style={contentStyle}>{#if typeof content === 'function'}{@render content()}{:else}{buttonText(content, insert)}{/if}</span>
  {/if}
  {#if badge !== undefined}<Badge {...cleanBadge} class={[
      `${prefixCls}-badge`,
      cleanBadge.dot && `${prefixCls}-badge-dot`,
      cleanBadge.class,
      combinedClasses.content
    ].filter(
      Boolean
    ).join(
      ' '
    )} style={mergeInlineStyleLayers(cleanBadge.style, combinedStyles.content)} />{/if}
{/snippet}
{#snippet node()}
  <Button {...rest} {type} shape={actualShape} size="large" icon={actualIcon} children={contentNode} _skipSemantic _skipContentWrapper
    data-ant-float-root
    data-ant-float-prefix={hasCustomPrefix ? prefixCls : undefined}
    data-ant-float-global={hasCustomPrefix ? rootPrefixCls : undefined}
    data-ant-float-icon-prefix={iconPrefix}
    _themeStyle={buttonThemeStyle}
    class={[
        `${prefixCls} ant-float-btn-css-var`,
        componentTheme.className,
        `${prefixCls}-${type}`,
        `${prefixCls}-${actualShape}`,
        config.direction === 'rtl' && `${prefixCls}-rtl`,
        individual && `${prefixCls}-individual`,
        !buttonHasContent(content) && `${prefixCls}-icon-only`,
        className,
        rootClassName
      ].filter(
        Boolean
      ).join(
        ' '
      )}
    classNames={combinedClasses} styles={combinedStyles} {style} bind:nativeElement />
{/snippet}
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={prefixScope} />{/if}{#if tooltipProps}<Tooltip {...tooltipProps} style={[group
    && 'display:contents', tooltipProps.style].filter(Boolean).join(';')}>{@render node()}</Tooltip>{:else}{@render node()}{/if}
