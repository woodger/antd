<script lang="ts" generics="T = unknown">
  // Displays one Upload file's state and actions. Preview and download use the current row's data.
  import { onMount, untrack, type Snippet } from 'svelte';
  import { createUploadMotion, type UploadItemMotionState } from './upload-motion.dom';
  import RenderContent from '../RenderContent.svelte';
  import { hasContentSlot } from '../render-content.engine';
  import type { RenderEmptyContent } from '../types';
  import { useToken } from '../theme/theme-context.svelte';
  import type {
    UploadFile,
    UploadLocale,
    UploadProps,
    UploadActionIcon,
    UploadActionIconContent,
    UploadListOptions,
    UploadItemRenderActions
  } from './upload.types';
  import {
    getUploadErrorMessage, resolveUploadImageSource, resolveUploadLinkProps, resolveUploadLinkRel,
    resolveUploadNavigationUrl, uploadIsImage
  } from './upload.engine';
  import { previewImage } from './upload-preview.dom';
  import Button from '../button/Button.svelte';
  import UploadIcon from './UploadIcon.svelte';
  import UploadProgress from './UploadProgress.svelte';
  import Tooltip from '../tooltip/Tooltip.svelte';
  let {
    prefixCls,
    file,
    listType = 'text',
    options,
    locale,
    disabled,
    onRemove,
    onPreview,
    onDownload,
    previewFile = previewImage,
    isImageUrl = uploadIsImage,
    iconRender,
    itemRender,
    progress = { size: [-1, 2], showInfo: false },
    itemClass,
    itemStyle,
    fileList,
    visible = true,
    motionAppear = false,
    onMotionEnd
  }: {
    prefixCls: string;
    file: UploadFile<T>;
    listType: UploadProps<T>['listType'];
    options: UploadListOptions<T>;
    locale: Required<UploadLocale>;
    disabled: boolean;
    onRemove: (file: UploadFile<T>) => void;
    onPreview?: UploadProps<T>['onPreview'];
    onDownload?: UploadProps<T>['onDownload'];
    previewFile?: UploadProps<T>['previewFile'];
    isImageUrl?: UploadProps<T>['isImageUrl'];
    iconRender?: UploadProps<T>['iconRender'];
    itemRender?: UploadProps<T>['itemRender'];
    progress?: UploadProps<T>['progress'];
    itemClass?: string;
    itemStyle?: string;
    fileList: readonly UploadFile<T>[];
    visible?: boolean;
    motionAppear?: boolean;
    onMotionEnd?: () => void;
  } = $props();
  const tokens = useToken();
  // Initial list UIDs skip appear. New instances can animate after the list mounts.
  const appear = untrack(() => motionAppear);
  let root = $state<HTMLDivElement>();
  let motion = $state<ReturnType<typeof createUploadMotion>>();
  let motionState = $state<UploadItemMotionState>({});
  let status = $state(untrack(() => file.status));
  let thumbnail = $state('');
  let showProgress = $state(false);
  let picture = $derived(listType !== 'text');
  let card = $derived(listType === 'picture-card' || listType === 'picture-circle');
  let source = $derived(file.thumbUrl || thumbnail || file.url);
  let fileHref = $derived(resolveUploadNavigationUrl(file.url));
  let previewHref = $derived(fileHref ?? resolveUploadNavigationUrl(source));
  let imageSource = $derived(resolveUploadImageSource(source));
  let image = $derived(isImageUrl({ ...file, thumbUrl: file.thumbUrl ?? thumbnail }));
  let linkAttributes = $derived(resolveUploadLinkProps(file.linkProps));
  let linkRel = $derived(resolveUploadLinkRel(linkAttributes.target, linkAttributes.rel));
  let thumbnailClass = $derived([
    `${prefixCls}-list-item-thumbnail`,
    !image && `${prefixCls}-list-item-file`
  ]);
  let message = $derived(getUploadErrorMessage(file.response, file.error, locale.uploadError));
  $effect.pre(() => {
    if (file.status !== 'removed') status = file.status;
  });
  $effect(() => {
    if (!root) {
      return;
    }
    const controller = createUploadMotion(root, next => { motionState = next; },
      () => onMotionEnd?.());
    motion = controller;
    return () => {
      controller.destroy();
      motion = undefined;
    };
  });
  $effect.pre(() => {
    const controller = motion;
    const next = visible;
    const prefix = prefixCls;
    const inline = card;
    const enabled = tokens.token.motion !== false;
    untrack(() => controller?.sync({
      visible: next,
      motionName: `${prefix}-animate${inline ? '-inline' : ''}`,
      collapse: !inline,
      enabled,
      appear
    }));
  });

  /** Keeps the popup beside the item, outside the native Tooltip trigger wrapper. */
  function getErrorPopupContainer(item: HTMLElement) {
    const trigger = item.parentElement;
    return trigger?.parentElement ?? item.ownerDocument.body;
  }

  function show(flag: boolean | ((file: UploadFile<T>) => boolean) | undefined, fallback: boolean) {
    return typeof flag === 'function' ? flag(file) : flag ?? fallback;
  }
  /** Keeps file Snippets opaque while resolving callbacks that return data. */
  function resolveListContent<Content extends RenderEmptyContent | UploadActionIcon>(
    content: Content | Snippet<[UploadFile<T>]> | { render: (file: UploadFile<T>) => Content; }
  ): Content | Snippet<[UploadFile<T>]> {
    if (typeof content === 'object' && content !== null && 'render' in content) {
      return content.render(file);
    }
    return content;
  }

  /** Separates a forwarded click handler from ordinary graphic or label content. */
  function resolveActionIcon(option: UploadActionIconContent<T>) {
    const graphic = resolveListContent(option);
    if (typeof graphic === 'object' && graphic !== null && 'content' in graphic) {
      return { content: undefined, custom: graphic };
    }

    return { content: graphic, custom: undefined };
  }

  function handlePreview(event?: MouseEvent, currentFile = file) {
    if (onPreview) {
      event?.preventDefault();
      onPreview(currentFile);
    }
  }
  function download(currentFile: UploadFile<T>) {
    if (onDownload) {
      onDownload(currentFile);
      return;
    }

    const href = resolveUploadNavigationUrl(currentFile.url);
    if (href) {
      window.open(href, '_blank', 'noopener');
    }
  }
  function handleNameClick(event: MouseEvent & { currentTarget: EventTarget & HTMLAnchorElement; }) {
    const handler = linkAttributes.onclick;
    if (handler) {
      handler.call(file.linkProps, event);
    }

    if (!event.defaultPrevented) handlePreview(event);
  }
  let renderActions = $derived.by<UploadItemRenderActions>(() => {
    const currentFile = file;

    return {
      download: () => download(currentFile),
      preview: event => handlePreview(event, currentFile),
      remove: () => onRemove(currentFile)
    };
  });

  const row = $derived.by(() => {
    // Source constructs the origin before itemRender, including slots that stay hidden in the DOM.
    const icon = iconRender && typeof iconRender === 'object'
      ? iconRender.render(file, listType)
      : undefined;
    const link = linkAttributes;
    const remove = show(options.showRemoveIcon, !disabled)
      ? resolveActionIcon(options.removeIcon)
      : undefined;
    const download = show(options.showDownloadIcon, false) && status === 'done'
      ? resolveActionIcon(options.downloadIcon)
      : undefined;
    const extra = resolveListContent(options.extra);
    const previewOption = options.previewIcon;
    const preview = show(options.showPreviewIcon, true) && source
      ? { content: resolveListContent(previewOption), custom: Boolean(previewOption) }
      : undefined;

    const renderer = itemRender;
    const content = renderer && typeof renderer === 'object'
      ? renderer.render(originNode, file, fileList, renderActions)
      : undefined;

    return { icon, link, remove, download, extra, preview, renderer, content };
  });

  onMount(() => {
    const timer = setTimeout(() => {
      showProgress = true;
    }, 300);
    return () => clearTimeout(timer);
  });
  $effect(() => {
    thumbnail = '';
    const original = file.originFileObj;
    if (!picture || file.thumbUrl !== undefined || !original) {
      return;
    }
    const preview = previewFile;
    let active = true;

    // Callback state must not become a dependency of the row's preview effect.
    async function loadThumbnail(source: File | Blob) {
      let value: string;
      try {
        value = await untrack(() => preview(source));
      }
      catch {
        // Keep the URL fallback. A preview failure does not change the upload status.
        return;
      }

      if (active) {
        thumbnail = value || '';
      }
    }

    void loadThumbnail(original);
    return () => {
      active = false;
    };
  });
</script>
<style>
  [data-ant-upload-item-container] :global(.ant-tooltip-trigger) { display:block; }
  :global([data-ant-upload-list-type="picture-card"]) [data-ant-upload-item-container] :global(.ant-tooltip-trigger),
  :global([data-ant-upload-list-type="picture-circle"]) [data-ant-upload-item-container] :global(.ant-tooltip-trigger) { height:100%; }
  button[data-ant-upload-item-name],
  button[data-ant-upload-preview-button] {
    padding:0;
    border:0;
    background:transparent;
    color:inherit;
    font:inherit;
    text-align:inherit;
    cursor:pointer;
  }
  [data-ant-upload-item-name]:focus-visible { outline:2px solid var(--ant-color-primary); }
</style>
{#snippet fileIcon()}
  {#if typeof iconRender === 'function'}
    {@render iconRender(file, listType)}
  {:else if iconRender}
    <RenderContent value={row.icon} />
  {:else if file.status === 'uploading'}
    {#if card}{locale.uploading}{:else}<UploadIcon name="loading" />{/if}
  {:else}
    <UploadIcon name={picture ? image ? 'picture' : 'file' : 'paper-clip'} />
  {/if}
{/snippet}
{#snippet listContent(content: RenderEmptyContent | Snippet<[UploadFile<T>]>)}
  {#if typeof content === 'function'}{@render content(file)}
  {:else}<RenderContent value={content} />{/if}
{/snippet}
{#snippet fileExtra()}
  {@const content = row.extra}
  {#if typeof content === 'function' || hasContentSlot(content)}<span
    class={`${prefixCls}-list-item-extra`}>{@render listContent(content)}</span>{/if}
{/snippet}
{#snippet previewIcon()}
  {#if row.preview?.custom}{@render listContent(row.preview.content)}
  {:else}<UploadIcon name="eye" />{/if}
{/snippet}
{#snippet actionButton(
  graphic: ReturnType<typeof resolveActionIcon>,
  defaultIcon: 'download' | 'delete',
  label: string,
  disabled: boolean,
  activate: () => void
)}
  {@const { content, custom } = graphic}
  {@const bodyContent = content && typeof content !== 'function' ? content : undefined}
  {#snippet actionContent()}<RenderContent value={bodyContent} />{/snippet}
  {#snippet icon()}
    {#if custom}<RenderContent value={custom.content} />
    {:else if typeof content === 'function'}{@render content(file)}
    {:else}<UploadIcon name={defaultIcon} />{/if}
  {/snippet}
  <Button type="text" size="small" class={`${prefixCls}-list-item-action`} {disabled}
    aria-label={label} title={label} onclick={event => {
      const authored = custom;
      activate();
      authored?.onClick?.(event);
    }}
    icon={bodyContent === undefined ? icon : undefined}
    children={bodyContent === undefined ? undefined : actionContent} />
{/snippet}
{#snippet thumbnailContent()}
  {#if image && imageSource}
    <img class={`${prefixCls}-list-item-image`} src={imageSource} alt={file.name}
      crossorigin={file.crossOrigin} />
  {:else}
    {@render fileIcon()}
  {/if}
{/snippet}
{#snippet actions()}
  {#if card && row.preview}
    {#if previewHref}
      <a href={previewHref} target="_blank" rel="noopener noreferrer" aria-label={locale.previewFile}
        title={locale.previewFile} onclick={handlePreview}>{@render previewIcon()}</a>
    {:else if onPreview}
      <button type="button" data-ant-upload-preview-button aria-label={locale.previewFile}
        title={locale.previewFile} onclick={() => handlePreview()}>{@render previewIcon()}</button>
    {/if}
  {/if}
  {#if row.download}
    {@render actionButton(
      row.download,
      'download',
      locale.downloadFile,
      false,
      () => download(file)
    )}
  {/if}
  {#if row.remove}
    {@render actionButton(
      row.remove,
      'delete',
      locale.removeFile,
      disabled,
      () => onRemove(file)
    )}
  {/if}
{/snippet}
{#snippet item()}
<div class={[
    `${prefixCls}-list-item`,
    `${prefixCls}-list-item-${status ?? 'undefined'}`,
    itemClass
  ]} style={itemStyle}>
  {#if picture}
    {#if status === 'uploading' || !source}<div class={[
        `${prefixCls}-list-item-thumbnail`,
        status !== 'uploading' && `${prefixCls}-list-item-file`
      ]}>{@render fileIcon()}</div>
    {:else if previewHref}
      <a class={thumbnailClass} href={previewHref} target="_blank" rel="noopener noreferrer"
        onclick={handlePreview}>{@render thumbnailContent()}</a>
    {:else if onPreview}
      <button type="button" class={thumbnailClass} data-ant-upload-preview-button
        aria-label={file.name} onclick={() => handlePreview()}>{@render thumbnailContent()}</button>
    {:else}
      <div class={thumbnailClass}>{@render thumbnailContent()}</div>
    {/if}
  {:else}<div class={`${prefixCls}-icon`}>{@render fileIcon()}</div>{/if}
  {#if fileHref}<a data-ant-upload-item-name class={`${prefixCls}-list-item-name`}
    title={file.name} target="_blank" {...row.link} rel={linkRel} href={fileHref}
    onclick={handleNameClick}>{file.name}{@render fileExtra()}</a>
  {:else if onPreview}<button type="button" data-ant-upload-item-name class={`${prefixCls}-list-item-name`}
    title={file.name} onclick={() => onPreview?.(file)}>{file.name}{@render fileExtra()}</button>
  {:else}<span data-ant-upload-item-name class={`${prefixCls}-list-item-name`}
    title={file.name}>{file.name}{@render fileExtra()}</span>{/if}
  {#if !card || status !== 'uploading'}<span class={[`${prefixCls}-list-item-actions`, listType === 'picture' && 'picture']}>{@render actions()}</span>{/if}
  {#if showProgress}<UploadProgress {file} {prefixCls} visible={status === 'uploading'}
    {progress} uploading={locale.uploading} />{/if}
</div>
{/snippet}
{#snippet originNode()}{#if status === 'error'}<Tooltip title={message}
  getPopupContainer={getErrorPopupContainer}>{@render item()}</Tooltip>{:else}{@render item()}{/if}{/snippet}<div data-ant-upload-item-container
  bind:this={root} class={[`${prefixCls}-list-item-container`, motionState.className]}
  style={motionState.style}>{#if typeof row.renderer === 'function'}
    {@render row.renderer(originNode, file, fileList, renderActions)}
  {:else if row.renderer}<RenderContent value={row.content} />
  {:else}{@render originNode()}{/if}</div>
