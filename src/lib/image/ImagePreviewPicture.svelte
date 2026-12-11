<script lang="ts">
  // Загружает источник конкретного узла просмотра. Копии могут менять src и fallback
  // независимо друг от друга, а жесты использует владелец viewer.
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { ImagePreviewImageNodeProps } from './image.types';
  import { checkImageSource } from './image-status.dom';

  let { props, attachImage }: {
    props: ImagePreviewImageNodeProps;
    attachImage: (node: HTMLImageElement) => () => void;
  } = $props();
  const { src, fallback, style, onerror, ...attributes } = $derived(props);
  let nativeElement = $state<HTMLImageElement>();
  let ownerDocument = $state<Document>();
  let failed = $state(false);
  let source = $derived(failed && fallback ? fallback : src);

  $effect(() => {
    const original = src;
    if (!ownerDocument) {
      return;
    }

    failed = false;
    return checkImageSource(original ?? undefined, ownerDocument, () => {
      failed = true;
    });
  });

  function attach(node: HTMLImageElement) {
    ownerDocument = node.ownerDocument;
    return attachImage(node);
  }
</script>

{#key source}<img {...attributes} data-ant-image-preview-img bind:this={nativeElement}
  src={source || undefined} style={inlineStyleText(style) || undefined} {@attach attach}
  onerror={event => {
    if (event.currentTarget === nativeElement) {
      failed = true;
      onerror?.(event);
    }
  }} />{/key}

<style>
  [data-ant-image-preview-img] {
    touch-action: none;
  }
  [data-ant-image-preview-img].moving {
    transition-duration: 0s;
  }
</style>
