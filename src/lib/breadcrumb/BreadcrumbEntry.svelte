<script lang="ts" generics="Params extends Record<string, unknown> = Record<string, unknown>">
  import Dropdown from '../dropdown/Dropdown.svelte';
  import { useConfig } from '../config-provider/config-context';
  import OutlinedIcon from '../icon/OutlinedIcon.svelte';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import RenderContent from '../RenderContent.svelte';
  import { breadcrumbAttributes, breadcrumbDropdownMenu, breadcrumbPlainText } from './breadcrumb.engine';
  import { focusPopover } from '../popover/popover.dom';
  import type { breadcrumbEntries } from './breadcrumb.engine';
  import type { BreadcrumbContent, BreadcrumbProps, BreadcrumbSlots } from './breadcrumb.types';

  let {
    prefixCls = 'ant-breadcrumb',
    entry,
    params,
    routes,
    itemRender,
    renderedItem,
    dropdownIcon,
    classes,
    styles
  }: {
    prefixCls?: string;
    entry: ReturnType<typeof breadcrumbEntries>[number];
    params: Params;
    routes: readonly import('./breadcrumb.types').BreadcrumbItem[];
    itemRender?: BreadcrumbProps<Params>['itemRender'];
    renderedItem?: BreadcrumbContent;
    dropdownIcon?: BreadcrumbContent;
    classes: BreadcrumbSlots;
    styles: BreadcrumbSlots;
  } = $props();
  const config = useConfig();
  const usesDefaultIcons = $derived(config.iconPrefixCls === defaultIconPrefix);
  let attributes = $derived(breadcrumbAttributes(entry.item));
  let menu = $derived(breadcrumbDropdownMenu(entry.item.menu, entry.href));
  const renderedText = $derived(entry.item.menu && itemRender && typeof itemRender !== 'function'
    ? breadcrumbPlainText(renderedItem) : undefined);
  const separateArrow = $derived(Boolean(entry.item.menu && !itemRender
    && (entry.href !== undefined || entry.item.onClick)));
  const triggerClass = $derived([
    'breadcrumb-dropdown-trigger',
    separateArrow && `${prefixCls}-overlay-link`,
    entry.item.dropdownProps?.class
  ].filter(Boolean).join(' '));

  function passiveMenuLabel() {
    const ownLabel = entry.item['aria-label'];
    if (ownLabel !== undefined || renderedText?.trim()) return ownLabel;

    const menuLabel = menu['aria-label'] ?? entry.item.dropdownProps?.['aria-label'];
    if (menuLabel) return menuLabel;

    const title = breadcrumbPlainText(entry.item.title)?.trim();
    return title || (config.locale.global?.show ?? 'Показать');
  }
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
  /* The enclosing trigger supplies the padding when the title and arrow are siblings. */
  button[data-ant-dropdown-align-to-wrapper] { padding: 0; }
  /* The Svelte Dropdown wrapper preserves the baseline of adjacent items. */
  [data-ant-breadcrumb-item] > :global(.breadcrumb-dropdown-trigger) { vertical-align: baseline; }
  /* The overlay's negative margins must leave room for the title and arrow on one line. */
  [data-ant-breadcrumb-item]
    > :global(.breadcrumb-dropdown-trigger:has(> [data-ant-dropdown-align-to-wrapper])) {
    max-width: none;
  }
  /* Keep the stock size and baseline with prebuilt styles as well. */
  [data-ant-breadcrumb-item] :global(.breadcrumb-arrow) {
    margin-inline-start: var(--ant-margin-xxs);
    font-size: var(--ant-font-size-icon);
    vertical-align: baseline;
  }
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
  :global(.ant-breadcrumb-source-theme) button[data-ant-breadcrumb-overlay] > :global(svg) {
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
{#snippet renderedTitle()}
  {#if typeof itemRender === 'function'}{@render itemRender(entry.item, params, routes, entry.paths)}
  {:else}{@render value(renderedItem)}{/if}
{/snippet}
{#snippet link(overlay: boolean)}
  {@const linkClasses = [
    `${prefixCls}-link`,
    overlay && `${prefixCls}-overlay-link`,
    entry.item.class
  ]}
  {#if itemRender}
    {#if overlay && renderedText !== undefined}
      <button type="button" class={`${prefixCls}-overlay-link`} data-ant-breadcrumb-overlay
        aria-label={passiveMenuLabel()} aria-labelledby={entry.item['aria-labelledby']}>{@render renderedTitle()}{@render arrow()}</button>
    {:else if overlay}<span class={`${prefixCls}-overlay-link`} data-ant-breadcrumb-overlay tabindex="-1"
      onfocus={event => {
        // Dropdown returns focus to the overlay span. Tab should move directly into the native itemRender.
        focusPopover(event.currentTarget);
      }}>{@render renderedTitle()}{@render arrow()}</span>
    {:else}{@render renderedTitle()}{/if}
  {:else if entry.href !== undefined}
    <a {...attributes} href={entry.href} class={linkClasses}
      data-ant-breadcrumb-overlay={overlay || undefined}
      data-ant-dropdown-align-to-wrapper={separateArrow || undefined}
      onclick={entry.item.onClick}>{#if overlay}{@render overlayTitle()}{@render arrow()}{:else}{@render value(entry.title)}{/if}</a>
  {:else if overlay || entry.item.onClick}
    <button {...attributes} type="button" class={linkClasses}
      data-ant-breadcrumb-overlay={overlay || undefined}
      data-ant-dropdown-align-to-wrapper={separateArrow || undefined}
      onclick={entry.item.onClick}>{#if overlay}{@render overlayTitle()}{@render arrow()}{:else}{@render value(entry.title)}{/if}</button>
  {:else}<span {...attributes} class={linkClasses}>{@render value(entry.title)}</span>{/if}
{/snippet}
<li class={[`${prefixCls}-item`, classes.item]} style={styles.item} data-ant-breadcrumb-item>
  {#if entry.item.menu}<Dropdown placement="bottom" {...entry.item.dropdownProps} {menu}
    class={triggerClass}>{@render link(!separateArrow)}{#if separateArrow}{@render arrow()}{/if}</Dropdown>{:else}{@render link(false)}{/if}
</li>
