<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ContentRenderer, RenderEmptyComponent, RenderEmptyContent } from '../types';
  import { useConfig } from '../config-provider/config-context';
  import { isContentRenderer } from '../render-content.engine';
  import DefaultRenderEmpty from './DefaultRenderEmpty.svelte';
  import RenderContent from '../RenderContent.svelte';

  let { componentName, local, fallback, nullish = false }: {
    componentName: RenderEmptyComponent;
    local?: RenderEmptyContent | ContentRenderer;
    fallback: Snippet;
    nullish?: boolean;
  } = $props();
  const config = useConfig();
  const hasLocalContent = $derived(local !== undefined);
  const value = $derived.by(() => {
    if (local === undefined) {
      return config.renderEmpty?.(componentName);
    }
    return isContentRenderer(local) ? local.render() : local;
  });
  const provided = $derived(hasLocalContent || (nullish ? value != null : Boolean(value)));
</script>

{#if provided}<RenderContent {value} />
{:else if !nullish && config.renderEmpty}<DefaultRenderEmpty {componentName} />
{:else}{@render fallback()}{/if}
