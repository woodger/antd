<script lang="ts">
  // The new owner mounts its own Snippet with its logical context. The surface stays shared.
  import { setContext, untrack } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import PopupContentContext from '../popup/PopupContentContext.svelte';
  import { isolateTooltipUnique } from './tooltip-unique.model.svelte';
  import type { TooltipContent } from './tooltip.types';

  let { context, content }: {
    context?: Map<unknown, unknown>;
    content: TooltipContent;
  } = $props();

  const ownerContext = untrack(() => context);
  if (ownerContext) {
    for (const [key, value] of ownerContext) setContext(key, value);
  }
  isolateTooltipUnique();
</script>

<PopupContentContext><RenderContent value={content} /></PopupContentContext>
