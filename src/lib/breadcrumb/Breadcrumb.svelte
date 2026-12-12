<script lang="ts" generics="Params extends Record<string, unknown> = Record<string, unknown>">
  import '../style/base.css';
  import './breadcrumb.css';
  import { useConfig } from '../config-provider/config-context';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { getBreadcrumbIconPrefixCss, getBreadcrumbPrefixCss } from './breadcrumb-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { breadcrumbEntries, breadcrumbHasContent } from './breadcrumb.engine';
  import { breadcrumbSemantics } from './breadcrumb-semantic.engine';
  import BreadcrumbEntry from './BreadcrumbEntry.svelte';
  import type { BreadcrumbContent, BreadcrumbProps } from './breadcrumb.types';

  let {
    prefixCls,
    items,
    params = {} as Params,
    separator,
    dropdownIcon,
    itemRender,
    classNames,
    styles,
    class: className = '',
    rootClassName = '',
    style,
    nativeElement = $bindable(),
    ...rest
  }: BreadcrumbProps<
    Params
  > = $props();
  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls('breadcrumb', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  const hasCustomPrefix = $derived(componentPrefix !== 'ant-breadcrumb');
  let prefixCss = $derived(runtimeStyles && getBreadcrumbPrefixCss(componentPrefix));
  const iconPrefix = $derived(config.iconPrefixCls);
  const iconCss = $derived(runtimeStyles && getBreadcrumbIconPrefixCss(componentPrefix, iconPrefix));
  const componentTheme = useComponentTheme('Breadcrumb');
  let mergedSeparator = $derived(separator ?? config.breadcrumb?.separator ?? '/');
  let mergedDropdownIcon = $derived(dropdownIcon ?? config.breadcrumb?.dropdownIcon);
  let entries = $derived(breadcrumbEntries(items ?? [], params, !itemRender));
  let info = $derived(
    {
      props: {
        ...rest,
        prefixCls,
        items,
        params,
        separator: mergedSeparator,
        dropdownIcon,
        itemRender,
        classNames,
        styles,
        class: className,
        rootClassName,
        style
      }
    }
  );
  let semantic = $derived(breadcrumbSemantics(config.breadcrumb, info.props));
  let classes = $derived(semantic.classes);
  let slots = $derived(semantic.styles);

  function resolveItem(entry: ReturnType<typeof breadcrumbEntries>[number]) {
    const renderer = itemRender;
    if (renderer && typeof renderer !== 'function') {
      const value = renderer.render(entry.item, params, items ?? [], entry.paths);

      // A menu supplies its own wrapper even when the authored title is nullish.
      return { value, visible: Boolean(entry.item.menu) || value !== null && value !== undefined };
    }

    return { value: undefined, visible: Boolean(renderer || entry.item.menu) || entry.title !== null };
  }
</script>

<style>
  [data-ant-breadcrumb-root] :global(:where(a)) { text-decoration:var(--ant-link-decoration, none); }
  [data-ant-breadcrumb-root] :global(:where(a:hover, a:active)) { text-decoration:var(--ant-link-hover-decoration, none); }
  [data-ant-breadcrumb-root] :global(:where(a:focus)) { text-decoration:var(--ant-link-focus-decoration, none); }
</style>

{#snippet value(node: BreadcrumbContent | undefined)}
  {#if typeof node === 'function'}{@render node()}
  {:else if Array.isArray(node)}<RenderContent value={node} />
  {:else if typeof node !== 'boolean'}{node ?? ''}{/if}
{/snippet}
{#if prefixCss}<ThemeScopeStyle
  css={prefixCss} scope={`breadcrumb-prefix:${componentPrefix}`} />{/if}{#if iconCss}<ThemeScopeStyle
  css={iconCss} scope={`breadcrumb-icons:${componentPrefix}:${iconPrefix}`} />{/if}<nav {...rest} bind:this={nativeElement} dir={config.direction} class={[
    `${componentPrefix} ant-breadcrumb-css-var`,
    componentTheme.className,
    componentTheme.className && 'ant-breadcrumb-source-theme',
    config.direction === 'rtl' && `${componentPrefix}-rtl`,
    config.breadcrumb?.class,
    className,
    rootClassName,
    classes.root
  ]} data-ant-breadcrumb-root
  data-ant-breadcrumb-prefix={hasCustomPrefix ? componentPrefix : undefined}
  data-ant-breadcrumb-icon-prefix={iconPrefix === defaultIconPrefix ? undefined : iconPrefix}
  style={[componentTheme.style, slots.root].filter(Boolean).join(';')}>
  <ol>{#each entries as entry, index (entry.item.key ?? index)}
    {#if entry.item.type === 'separator'}
      <li class={[`${componentPrefix}-separator`, classes.separator]} style={slots.separator} aria-hidden="true">{@render value(entry.item.separator ?? '/')}</li>
    {:else}
      {@const content = resolveItem(entry)}
      {#if content.visible}
        <BreadcrumbEntry prefixCls={componentPrefix} {entry} {params} routes={items ?? []} {itemRender}
          renderedItem={content.value} dropdownIcon={mergedDropdownIcon} {classes} styles={slots} />
        {#if index < entries.length - 1 && breadcrumbHasContent(mergedSeparator)}<li class={[`${componentPrefix}-separator`, classes.separator]} style={slots.separator} aria-hidden="true">{@render value(mergedSeparator)}</li>{/if}
      {/if}
    {/if}
  {/each}</ol>
</nav>
