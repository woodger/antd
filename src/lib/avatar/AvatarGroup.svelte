<script lang="ts">
  import '../style/base.css';
  import '../vendor/avatar-group.css';
  // Applies the same overflow boundary to data items and authored children.
  import Avatar from './Avatar.svelte';
  import AvatarGroupOverflow from './AvatarGroupOverflow.svelte';
  import RenderContent from '../RenderContent.svelte';
  import { getAvatarGroupChildren, getAvatarGroupItems } from './avatar-group.engine';
  import { provideAvatarGroup, useAvatarGroup } from './avatar-group-context';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import { connectFeedbackFocus } from '../feedback.dom';
  import { getAvatarPrefixCss } from './avatar-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { ruRU } from '../types';
  import type { AvatarGroupProps } from './avatar-group.types';

  let {
    items,
    children,
    size,
    shape,
    max,
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    class: className = '',
    rootClassName,
    prefixCls,
    style,
    nativeElement = $bindable()
  }: AvatarGroupProps = $props();
  const config = useConfig();
  const parentGroup = useAvatarGroup();
  let authored = $derived(items === undefined);
  provideAvatarGroup({
    get size() { return authored ? size || parentGroup?.size : undefined; },
    get shape() { return authored ? shape || parentGroup?.shape : undefined; }
  });
  const componentTheme = useComponentTheme('Avatar');
  let rootStyle = $derived(inlineStyleText(componentTheme.style, style) || undefined);
  let host = $derived(nativeElement);
  let prefix = $derived(config.getPrefixCls('avatar', prefixCls));
  const runtimeStyles = useRuntimeStyles();
  let prefixCss = $derived(runtimeStyles && getAvatarPrefixCss(prefix));
  let resolvedMax = $derived(max ?? {});
  let layout = $derived(getAvatarGroupItems(items ?? [], resolvedMax.count));
  let childEntries = $derived(getAvatarGroupChildren(children));
  let childLayout = $derived(getAvatarGroupItems(childEntries, resolvedMax.count));
  let hiddenChildren = $derived(authored ? childLayout.hidden : undefined);
  let hiddenCount = $derived(hiddenChildren?.length ?? layout.hidden.length);
  let strings = $derived({ ...ruRU.avatarGroup, ...config.locale.avatarGroup });
  $effect(() => {
    const node = host;
    if (!node) {
      return;
    }

    return connectFeedbackFocus(node, focused => {
      // getPopupContainer can place the popup outside the group.
      const surface = focused.closest<HTMLElement>('.ant-popover,[data-ant-popover]');
      const controls = node.querySelector('.ant-avatar-group-more')
        ?.getAttribute('aria-controls')?.split(/\s+/) ?? [];
      return Boolean(surface && controls.includes(surface.id));
    });
  });
</script>

<style>
  [data-ant-avatar-group] {
    align-items: center;
    flex-wrap: wrap;
    row-gap: 8px;
    max-width: 100%;
    padding-inline-start: calc(-1 * var(--ant-avatar-group-overlapping));
    vertical-align: middle;
  }
  [data-ant-avatar-group] > :global(*) { margin-inline-start: var(--ant-avatar-group-overlapping); }
  [data-ant-avatar-group] :global(.ant-avatar) { --ant-avatar-group-border-color: var(--ant-color-bg-container); }
  .ant-avatar-group-overflow {
    display: inline-flex;
    flex-shrink: 0;
  }
</style>

{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={`avatar-prefix:${prefix}`} />{/if}<div bind:this={nativeElement} data-ant-avatar-group="" {id} role="group" aria-label={ariaLabel ?? (ariaLabelledby ? undefined : strings.label)} aria-labelledby={ariaLabelledby} aria-describedby={ariaDescribedby} dir={config.direction} class={[
    `${prefix}-group`,
    'ant-avatar-css-var',
    componentTheme.className,
    config.direction === 'rtl' && `${prefix}-group-rtl`,
    className,
    rootClassName
  ]} style={rootStyle}>
  {#if authored}
    {#each childLayout.visible as child (child.key)}<RenderContent value={child.content} />{/each}
  {:else}
    {#each layout.visible as { key, label, text, ...item } (key)}
      {#snippet textContent()}{text}{/snippet}
      <Avatar {...item} alt={item.alt ?? label} size={item.size ?? size}
        shape={item.shape ?? shape} children={item.children ?? (text ? textContent : undefined)} />
    {/each}
  {/if}
  {#if hiddenCount}<span class="ant-avatar-group-overflow"><AvatarGroupOverflow
    items={layout.hidden} authoredChildren={hiddenChildren}
    {size} {shape} max={resolvedMax} {prefix} /></span>{/if}
</div>
