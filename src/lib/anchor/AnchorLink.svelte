<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import { useAnchor } from './anchor-context';
  import { useConfig } from '../config-provider/config-context';
  import type { AnchorItem } from './anchor.types';
  let {
    prefixCls,
    href,
    title,
    target,
    class: className = '',
    replace,
    targetOffset,
    children
  }: Omit<AnchorItem, 'key' | 'children'> & { children?: Snippet; } = $props();
  const context = useAnchor();
  const config = useConfig();
  let componentPrefix = $derived(config.getPrefixCls(
    'anchor',
    prefixCls === undefined ? context?.prefixCls : prefixCls
  ));
  $effect(() => {
    const link = href;
    const offset = targetOffset;
    return untrack(() => context?.register(link, offset));
  });
  function handleClick(event: MouseEvent) {
    // Selection callbacks can synchronously retarget this link before the history write.
    const destination = href;
    const replaceEntry = replace;

    context?.click(event, destination, title, targetOffset);
    if (event.defaultPrevented) {
      return;
    }
    if (destination.startsWith('http://') || destination.startsWith('https://')) {
      if (replaceEntry) {
        event.preventDefault();
        window.location.replace(destination);
      }
      return;
    }
    event.preventDefault();
    window.history[replaceEntry ? 'replaceState' : 'pushState'](null, '', destination);
  }
</script>

<div class={[
    `${componentPrefix}-link`,
    className,
    context?.classNames.item,
    context?.activeLink === href && `${componentPrefix}-link-active`
  ]} style={context?.styles.item}>
  <a class={[
      `${componentPrefix}-link-title`,
      context?.classNames.itemTitle,
      context?.activeLink === href && `${componentPrefix}-link-title-active`
    ]} style={context?.styles.itemTitle}
    data-ant-anchor-link-title
    data-ant-anchor-title-active={context?.activeLink === href || undefined}
    {href} {target} title={typeof title === 'string' ? title : undefined} onclick={handleClick}>
    {#if typeof title === 'function'}{@render title()}
    {:else if Array.isArray(title)}<RenderContent value={title} />
    {:else if typeof title !== 'boolean'}{title ?? ''}{/if}
  </a>
  {#if context?.direction !== 'horizontal'}{@render children?.()}{/if}
</div>
