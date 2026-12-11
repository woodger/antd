<script lang="ts" generics="Data">
  import { untrack } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import { createMasonryMotion, type createMasonryRuntime } from './masonry.dom';
  import type { MasonryEntry } from './masonry.engine';
  import type { MasonryProps } from './masonry.types';

  let {
    entry,
    prefixCls = 'ant-masonry',
    runtime,
    motionEnabled = true,
    class: className,
    style,
    itemRender,
    onRemove
  }: {
    entry: MasonryEntry<Data>;
    prefixCls?: string;
    runtime?: ReturnType<typeof createMasonryRuntime<Data>>;
    motionEnabled?: boolean;
    class?: string;
    style: string;
    itemRender?: MasonryProps<Data>['itemRender'];
    onRemove: (key: string) => void;
  } = $props();

  let element = $state<HTMLDivElement>();
  let motionClass = $state('');
  let renderedMotionClass = $derived(
    motionClass.split('ant-masonry-item-fade').join(`${prefixCls}-item-fade`)
  );
  let motion = $state.raw<ReturnType<typeof createMasonryMotion>>();
  let item = $derived(entry.item);
  let index = $derived(entry.index);
  let content = $derived(item.children);
  let column = $derived(entry.position?.column ?? 0);
  let rendered = $derived.by(() => {
    if (content != null || !itemRender || typeof itemRender === 'function') {
      return undefined;
    }

    // Изменение смещения в той же колонке не меняет входные данные рендера.
    return itemRender.render({ ...item, index, column });
  });

  $effect(() => {
    if (!element || !runtime) {
      return;
    }

    return runtime.register(entry.itemKey, element);
  });

  $effect(() => {
    if (!element) {
      return;
    }

    const controller = createMasonryMotion(
      element,
      value => { motionClass = value; },
      () => onRemove(entry.key)
    );
    motion = controller;

    return () => {
      controller.destroy();
      motion = undefined;
    };
  });

  $effect(() => {
    const controller = motion;
    const visible = entry.visible;
    const enabled = motionEnabled;

    untrack(() => controller?.sync(visible, enabled));
  });
</script>

<div
  bind:this={element}
  class={[`${prefixCls}-item`, className, renderedMotionClass]}
  {style}
>
  {#if content !== undefined && content !== null}
    <RenderContent value={content} />
  {:else if typeof itemRender === 'function'}
    {@render itemRender({ ...entry.item, index: entry.index, column })}
  {:else if itemRender}
    <RenderContent value={rendered} />
  {/if}
</div>
