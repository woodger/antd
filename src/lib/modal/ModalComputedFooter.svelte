<script module lang="ts">
  import type { ModalFooterRenderer, ModalProps } from './modal.types';

  /** Отличает вычисляемый футер от текста, массива и Snippet. */
  export function isModalFooterRenderer(footer: ModalProps['footer']): footer is ModalFooterRenderer {
    return footer != null && typeof footer === 'object' && 'render' in footer;
  }
</script>

<script lang="ts">
  // Вычисляет результат только внутри смонтированного футера и хранит его при ленивом закрытии.
  import type { Snippet } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import { captureRenderContent } from '../render-content.engine';
  import type { RenderEmptyContent } from '../types';
  import type { ModalFooterButtons } from './modal.types';

  let { renderer, original, buttons, retain }: {
    renderer: ModalFooterRenderer;
    original: Snippet;
    buttons: ModalFooterButtons;
    retain: boolean;
  } = $props();
  let retained = $state.raw<RenderEmptyContent>();
  const content = $derived(retain ? retained : renderer.render(original, buttons));

  $effect.pre(() => {
    if (!retain) {
      retained = captureRenderContent(content);
    }
  });
</script>

<RenderContent value={content} />
