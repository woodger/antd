<script lang="ts">
  import { createRawSnippet, untrack } from 'svelte';
  import {
    Image, ImagePreviewGroup, type ImagePreviewActionsRenderer, type ImagePreviewConfig,
    type ImagePreviewCountRenderer, type ImagePreviewGroupConfig, type ImagePreviewImageRenderer
  } from '@woodger/antd';
  import {
    previewRendererCopy, previewRendererFallback, previewRendererFirst, previewRendererInvalid,
    previewRendererOriginal, previewRendererSecond, previewRendererStyles
  } from '../image/image-preview-render-driver';

  let { group }: { group: boolean; } = $props();
  const modes = ['empty', 'copy', 'fallback', 'hidden'] as const;
  let mode = $state<typeof modes[number]>(untrack(() => group ? 'copy' : 'empty'));
  const items = [{ src: previewRendererFirst, alt: 'First' }, { src: previewRendererSecond, alt: 'Second' }];
  const order = new Set<string>();
  const events: (string | boolean | number)[][] = [];
  let trace = $state<HTMLOutputElement>();

  /** Выводит данные рендера текстом, без интерпретации HTML. */
  function recordInfo(slot: 'image' | 'action', info: object, current?: number, scale?: number) {
    return createRawSnippet(() => ({
      render: () => slot === 'image'
        ? '<output data-rendered-image-info hidden></output>'
        : '<output data-rendered-action-info hidden></output>',
      setup: node => {
        node.textContent = JSON.stringify(info);
        if (current !== undefined) node.setAttribute('data-current', String(current));
        if (scale !== undefined) node.setAttribute('data-scale', String(scale));
      }
    }));
  }

  const imageRender: ImagePreviewImageRenderer = {
    render(_original, info, props) {
      order.add('image');
      if (mode === 'hidden') return null;

      const view = recordInfo('image', {
        index: info.current ?? null, url: info.image.url?.split(/[/#]/).at(-1) ?? null,
        alt: info.image.alt, scale: info.transform.scale, rotate: info.transform.rotate
      });
      if (mode === 'empty') return [0, view];

      const source = group ? {} : {
        src: mode === 'fallback' ? previewRendererInvalid : previewRendererCopy,
        fallback: previewRendererFallback
      };
      const style = props.style && typeof props.style === 'object' ? props.style : {};
      const copy = { imageNode: {
        ...source,
        class: [props.class, 'authored-picture'],
        alt: 'Authored image',
        style: { ...style, outlineOffset: 4 },
        'data-viewer-copy': ''
      } };
      return [copy, [false, view]];
    }
  };

  const actionsRender: ImagePreviewActionsRenderer = {
    render(_original, info, props) {
      order.add('actions');
      if (mode === 'hidden') return null;

      const style = props.style && typeof props.style === 'object' ? props.style : {};
      const copy = { actionsNode: {
        class: [props.class, 'authored-toolbar'],
        style: { ...style, outlineOffset: 6 },
        'data-toolbar-copy': ''
      } };
      const view = recordInfo('action', {
        index: info.current, total: info.total, actions: Object.keys(info.actions),
        scale: info.transform.scale, imageAlt: info.image.alt
      }, info.current, info.transform.scale);

      return [copy, [info.icons.prevIcon, info.icons.nextIcon, view, editor]];
    }
  };

  const countRender: ImagePreviewCountRenderer = {
    render(current, total) {
      order.add('count');
      return mode === 'hidden' ? 0 : [`Photo ${current} of ${total} `, [false, 0]];
    }
  };

  const shared = $derived<ImagePreviewConfig>({
    alt: group ? 'Group viewer' : 'Single viewer', motionName: '', getContainer: false,
    scaleStep: 0.5, minScale: 1, maxScale: 1.5, imageRender, actionsRender,
    onTransform: ({ action, transform }) => events.push([action, transform.scale])
  });
  const singlePreview = $derived<ImagePreviewConfig>({
    ...shared,
    src: previewRendererOriginal,
    onOpenChange: open => events.push(['open', open, -1])
  });
  const groupPreview = $derived<ImagePreviewGroupConfig>({
    ...shared, countRender,
    onOpenChange: (open, info) => events.push(['open', open, info.current]),
    onChange: (next, previous) => events.push(['change', next, previous])
  });

  function publishTrace() {
    if (trace) {
      trace.textContent = JSON.stringify({ order: [...order], events: events.splice(0) });
      order.clear();
    }
  }
</script>

{#snippet editor()}<input data-viewer-editor aria-label="Viewer draft" defaultValue="" />{/snippet}

{#snippet thumbnail()}
  <div id="viewer-trigger">
    <Image src={previewRendererFirst} alt="Open viewer" width={96} height={64}
      styles={previewRendererStyles} preview={group ? true : singlePreview} />
  </div>
{/snippet}

<section id="viewer-render-fixture" data-mode={mode}>
  <select id="viewer-render-mode" aria-label="Viewer render mode" bind:value={mode}>
    {#each modes as value (value)}<option {value}>{value}</option>{/each}
  </select>
  <button type="button" data-read-viewer-trace onclick={publishTrace}>Read viewer trace</button>
  <output bind:this={trace} data-viewer-trace hidden></output>
  {#if group}
    <ImagePreviewGroup {items} preview={groupPreview} styles={previewRendererStyles}>
      {@render thumbnail()}
    </ImagePreviewGroup>
  {:else}
    {@render thumbnail()}
  {/if}
</section>
