<script lang="ts">
  // Content gets the menu context and Form.Item styling. The panel fields keep their values and
  // registration independently of the parent field.
  import { untrack, type Snippet } from 'svelte';
  import { provideDropdownMenu, type DropdownMenuContext } from './dropdown-menu-context';
  import type { DropdownProps } from './dropdown.types';
  import { provideFormField } from '../form/form-context';
  import RenderContent from '../RenderContent.svelte';

  let { renderer, origin, context }: {
    renderer: NonNullable<DropdownProps['popupRender']>;
    origin?: Snippet;
    context: DropdownMenuContext;
  } = $props();

  provideDropdownMenu(untrack(() => context));
  provideFormField(undefined);
</script>

{#if typeof renderer === 'function'}{@render renderer(origin)}
{:else}<RenderContent value={renderer.render(origin)} />{/if}
