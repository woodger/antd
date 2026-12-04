<script lang="ts">
  import { untrack } from 'svelte';
  import Avatar from './Avatar.svelte';
  import RenderContent from '../RenderContent.svelte';
  import Popover from '../popover/Popover.svelte';
  import { captureRenderContent, isContentRenderer } from '../render-content.engine';
  import type { PopoverProps } from '../popover/popover.types';
  import { useConfig } from '../config-provider/config-context';
  import { ruRU, type RenderEmptyContent } from '../types';
  import type { AvatarGroupItem, AvatarGroupMax } from './avatar-group.types';
  import type { AvatarGroupChild } from './avatar-group.engine';
  import type { AvatarShape, AvatarSize } from './avatar.types';

  let { items, authoredChildren, size, shape, max, prefix }: {
    items: readonly AvatarGroupItem[];
    authoredChildren?: readonly AvatarGroupChild[];
    size?: AvatarSize;
    shape?: AvatarShape;
    max?: AvatarGroupMax;
    prefix: string;
  } = $props();
  const config = useConfig();
  let popover = $derived(max?.popover ?? {});
  let innerOpen = $state<boolean | undefined>(untrack(() => popover.defaultOpen ?? false));
  let previousOpen = untrack(() => popover.open);
  let open = $derived(Boolean(popover.open !== undefined ? popover.open : innerOpen));
  let visited = $state(false);
  let strings = $derived({ ...ruRU.avatarGroup, ...config.locale.avatarGroup });
  let count = $derived(authoredChildren?.length ?? items.length);
  let title = $derived('title' in popover ? popover.title
    : authoredChildren === undefined ? strings.hiddenLabel : undefined);
  let content = $derived('content' in popover ? popover.content : hiddenItems);
  let renderedTitle = $derived(prepareContent(title));
  let renderedContent = $derived(prepareContent(content));

  $effect.pre(() => {
    const next = popover.open;

    // As in useControlledState, removing controlled open does not restore defaultOpen.
    if (!Object.is(next, previousOpen)) innerOpen = next;
    previousOpen = next;

    if (open || popover.forceRender) visited = true;
  });

  /** Prepares callback data without mounting its authored Snippets before the first browser visit. */
  function prepareContent(value: PopoverProps['title']) {
    if (isContentRenderer(value)) {
      return {
        /** Keeps the section available so the overflow trigger can open it on its first visit. */
        render() {
          const content = value.render();
          return !visited && typeof content === 'function' ? [] : prepareArray(content);
        }
      };
    }

    return prepareArray(value);
  }

  /** The overflow popup waits for a browser visit before invoking Snippets inside arrays. */
  function prepareArray(value: RenderEmptyContent) {
    return !visited && Array.isArray(value)
      ? captureRenderContent(value, { omitSnippets: true })
      : value;
  }
</script>

<style>
  .ant-avatar-group-more {
    display: inline-flex;
    padding: 0;
    margin: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    font: inherit;
    vertical-align: middle;
    cursor: pointer;
  }
  .ant-avatar-group-more:focus-visible {
    position: relative;
    z-index: 1;
    outline: 2px solid var(--ant-color-primary);
    outline-offset: 2px;
  }
  .ant-avatar-group-list {
    display: grid;
    gap: var(--ant-avatar-group-space);
    padding: 0;
    margin: 0;
    list-style: none;
    max-width: 100%;
  }
  .ant-avatar-group-list li {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .ant-avatar-group-name {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  @media (prefers-reduced-motion: reduce) {
    .ant-avatar-group-more {
      transition: none;
      animation: none;
    }
  }
</style>

{#snippet hiddenItems()}
  {#if authoredChildren}
    {#each authoredChildren as child (child.key)}<RenderContent value={child.content} />{/each}
  {:else}<ul class="ant-avatar-group-list" aria-label={strings.hiddenLabel}>{#each items as { key, label, text, ...item } (key)}
{#snippet textContent()}{text}{/snippet}
<li><Avatar {...item} size={item.size ?? size} shape={item.shape ?? shape}
  aria-hidden={typeof item.src === 'function' ? item['aria-hidden'] : true}
  children={item.children ?? (text ? textContent : undefined)} /><span class="ant-avatar-group-name">{label}</span></li>{/each}</ul>{/if}
{/snippet}
{#snippet popupTitle()}{#if visited && typeof title === 'function'}{@render title()}{/if}{/snippet}
{#snippet popupContent()}{#if visited && typeof content === 'function'}{@render content()}{/if}{/snippet}
<Popover
  {...popover}
  bind:open={() => open, next => innerOpen = next}
  title={typeof renderedTitle === 'function' ? popupTitle : renderedTitle}
  content={typeof renderedContent === 'function' ? popupContent : renderedContent}
  destroyOnHidden={'destroyOnHidden' in popover ? popover.destroyOnHidden : true}
  trigger={popover.trigger ?? ['hover', 'click']}
  placement={popover.placement ?? 'top'}
  aria-label={'aria-label' in popover ? popover['aria-label']
    : 'title' in popover || popover['aria-labelledby'] ? undefined : strings.hiddenLabel}
  popupClass={[`${prefix}-group-popover`, popover.popupClass].filter(Boolean).join(' ')}
>
  <button type="button" class="ant-avatar-group-more" aria-label={`${strings.overflow}: ${count}`}><Avatar {size} {shape} style={max?.style} aria-hidden>+{count}</Avatar></button>
</Popover>
