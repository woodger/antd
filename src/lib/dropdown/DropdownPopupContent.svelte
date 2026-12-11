<script lang="ts">
  // Content gets the menu context and Form.Item styling. The panel fields keep their values and
  // registration independently of the parent field.
  import { untrack, type Snippet } from 'svelte';
  import { provideDropdownMenu, type DropdownMenuContext } from './dropdown-menu-context';
  import type { DropdownProps } from './dropdown.types';
  import { provideFormField } from '../form/form-context';
  import { usePopupContentCache } from '../popup/popup-content.model.svelte';
  import { captureRenderContent } from '../render-content.engine';
  import RenderContent from '../RenderContent.svelte';

  let { renderer, origin, context, refresh }: {
    renderer: NonNullable<DropdownProps['popupRender']>;
    origin?: Snippet;
    context: DropdownMenuContext;
    refresh: boolean;
  } = $props();

  provideDropdownMenu(untrack(() => context));
  provideFormField(undefined);

  const readOutput = usePopupContentCache(
    () => ({ value: typeof renderer === 'function' ? undefined : renderer.render(origin) }),
    () => typeof renderer !== 'function',
    () => refresh,
    ({ value }) => ({ value: captureRenderContent(value) })
  );
</script>

{#if typeof renderer === 'function'}{@render renderer(origin)}
{:else}<RenderContent value={readOutput().value} />{/if}
