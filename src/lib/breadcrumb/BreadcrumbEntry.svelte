<script lang="ts" generics="Params extends Record<string, unknown> = Record<string, unknown>">
  import Dropdown from '../dropdown/Dropdown.svelte';
  import { useConfig } from '../config-provider/config-context';
  import OutlinedIcon from '../icon/OutlinedIcon.svelte';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import RenderContent from '../RenderContent.svelte';
  import { breadcrumbAttributes, breadcrumbDropdownMenu } from './breadcrumb.engine';
  import { focusPopover } from '../popover/popover.dom';
  import type { breadcrumbEntries } from './breadcrumb.engine';
  import type { BreadcrumbContent, BreadcrumbProps, BreadcrumbSlots } from './breadcrumb.types';

  let {
    prefixCls = 'ant-breadcrumb',
    entry,
    params,
    routes,
    itemRender,
    dropdownIcon,
    classes,
    styles
  }: {
    prefixCls?: string;
    entry: ReturnType<typeof breadcrumbEntries>[number];
    params: Params;
    routes: readonly import('./breadcrumb.types').BreadcrumbItem[];
    itemRender?: BreadcrumbProps<Params>['itemRender'];
    dropdownIcon?: BreadcrumbContent;
    classes: BreadcrumbSlots;
    styles: BreadcrumbSlots;
  } = $props();
  const config = useConfig();
  const usesDefaultIcons = $derived(config.iconPrefixCls === defaultIconPrefix);
  let attributes = $derived(breadcrumbAttributes(entry.item));
  let menu = $derived(breadcrumbDropdownMenu(entry.item.menu, entry.href));
</script>

<style>
  button {
    appearance: none;
    margin-block: 0;
    border: 0;
    color: inherit;
    background: transparent;
    font: inherit;
    cursor: pointer;
  }
  button:focus-visible {
    outline: var(--ant-line-width-focus) solid var(--ant-color-primary-border);
    outline-offset: 1px;
  }
  /* The Svelte Dropdown wrapper preserves the baseline of adjacent items. */
  [data-ant-breadcrumb-item] > :global(.breadcrumb-dropdown-trigger) { vertical-align: baseline; }
  /* Keep the stock size and baseline with prebuilt styles as well. */
  [data-ant-breadcrumb-item] :global(.breadcrumb-arrow) {
    margin-inline-start: var(--ant-margin-xxs);
    font-size: var(--ant-font-size-icon);
    vertical-align: baseline;
  }
  /* Upstream, the link text and arrow inherit their colors from different elements. */
  :global(.ant-breadcrumb-source-theme) a[data-ant-breadcrumb-overlay] { color: inherit; }
  :global(.ant-breadcrumb-source-theme) a[data-ant-breadcrumb-overlay] > .breadcrumb-overlay-title {
    color: var(--ant-breadcrumb-link-color);
    display: inline-block;
    box-sizing: border-box;
    height: var(--ant-font-height);
    padding: 0 var(--ant-padding-xxs);
    margin-inline: calc(var(--ant-margin-xxs) * -1);
  }
  :global(.ant-breadcrumb-source-theme) a[data-ant-breadcrumb-overlay]:hover, :global(.ant-breadcrumb-source-theme) a[data-ant-breadcrumb-overlay]:hover > .breadcrumb-overlay-title { color: var(--ant-breadcrumb-link-hover-color); }
  :global(.ant-breadcrumb-source-theme) [data-ant-breadcrumb-item] :global(.breadcrumb-arrow) {
    vertical-align: -0.125em;
  }
  .breadcrumb-overlay-title > :global(svg) {
    display: inline-block;
    vertical-align: middle;
    margin-block-end: 0.2em;
  }
  .breadcrumb-overlay-title:where(.breadcrumb-default-icons) > :global(.anticon + :is(span, a)),
  .breadcrumb-overlay-title > :global(svg + :is(span, a)) {
    margin-inline-start: var(--ant-margin-xxs);
  }
  :global(.ant-breadcrumb-source-theme) :is(a, button)[data-ant-breadcrumb-overlay] > :global(svg) {
    display: inline;
    vertical-align: baseline;
    margin-block-end: 0;
  }
</style>

{#snippet value(node: BreadcrumbContent | undefined)}
  {#if typeof node === 'function'}{@render node()}
  {:else if Array.isArray(node)}<RenderContent value={node} />
  {:else if typeof node !== 'boolean'}{node ?? ''}{/if}
{/snippet}
{#snippet arrow()}
  {#if dropdownIcon === undefined || dropdownIcon === null}<OutlinedIcon name="down" class="breadcrumb-arrow" />
  {:else}{@render value(dropdownIcon)}{/if}
{/snippet}
{#snippet overlayTitle()}
  <span class="breadcrumb-overlay-title" class:breadcrumb-default-icons={usesDefaultIcons}>{@render value(entry.title)}</span>
{/snippet}
{#snippet link(overlay: boolean)}
  {#if itemRender}
    {#if overlay}<span class={`${prefixCls}-overlay-link`} data-ant-breadcrumb-overlay tabindex="-1"
      onfocus={event => {
        // Dropdown returns focus to the overlay span. Tab should move directly into the native itemRender.
        focusPopover(event.currentTarget);
      }}>{@render itemRender(entry.item, params, routes, entry.paths)}{@render arrow()}</span>
    {:else}{@render itemRender(entry.item, params, routes, entry.paths)}{/if}
  {:else if entry.href !== undefined}
    <a {...attributes} href={entry.href} class={[
        `${prefixCls}-link`,
        overlay && `${prefixCls}-overlay-link`,
        entry.item.class
      ]} data-ant-breadcrumb-overlay={overlay || undefined} onclick={entry.item.onClick}>{#if overlay}{@render overlayTitle()}{@render arrow()}{:else}{@render value(entry.title)}{/if}</a>
  {:else if overlay || entry.item.onClick}
    <button {...attributes} type="button" class={[
        `${prefixCls}-link`,
        overlay && `${prefixCls}-overlay-link`,
        entry.item.class
      ]} data-ant-breadcrumb-overlay={overlay || undefined} onclick={entry.item.onClick}>{#if overlay}{@render overlayTitle()}{@render arrow()}{:else}{@render value(entry.title)}{/if}</button>
  {:else}<span {...attributes} class={[`${prefixCls}-link`, entry.item.class]}>{@render value(entry.title)}</span>{/if}
{/snippet}
<li class={[`${prefixCls}-item`, classes.item]} style={styles.item} data-ant-breadcrumb-item>
  {#if entry.item.menu}<Dropdown placement="bottom" {...entry.item.dropdownProps} {menu}
    class={['breadcrumb-dropdown-trigger', entry.item.dropdownProps?.class].filter(Boolean).join(' ')}>{@render link(true)}</Dropdown>{:else}{@render link(false)}{/if}
</li>
