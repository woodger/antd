<script lang="ts" generics="T = unknown">
  import '../style/base.css';
  import './upload.css';
  // Connects file selection, drag, and paste to the Upload controller. The controller prepares
  // batches, invokes callbacks, and cancels transport.
  import { onDestroy, untrack } from 'svelte';
  import RenderContent from '../RenderContent.svelte';
  import { defaultIconPrefix } from '../icon/icon-prefix.engine';
  import { useRuntimeStyles } from '../theme/theme-context.svelte';
  import ThemeScopeStyle from '../theme/ThemeScopeStyle.svelte';
  import { getUploadPrefixCss } from './upload-prefix.engine';
  import type { UploadFile, UploadProps, UploadRef, UploadSemanticInfo } from './upload.types';
  import { createUploadController } from './upload-controller.engine';
  import { filterUploadFile } from './upload.engine';
  import { uploadRequest } from './upload-request.dom';
  import { collectUploadDirectoryFiles } from './upload-directory.dom';
  import { getInlineStyleDeclarations } from '../style/inline-style.engine';
  import { useConfig } from '../config-provider/config-context';
  import { useComponentTheme } from '../theme/theme-component.svelte';
  import { provideFormField, useForm, useFormField } from '../form/form-context';
  import UploadList from './UploadList.svelte';
  import UploadSelectTrigger from './UploadSelectTrigger.svelte';
  let {
    nativeElement: boundNativeElement = $bindable(),
    inputElement: boundInputElement = $bindable(),
    ...suppliedProps
  }: UploadProps<T> = $props();
  let {
    prefixCls: customizePrefixCls,
    fileList,
    defaultFileList = [],
    name = 'file',
    action = '',
    method = 'post',
    data = {},
    headers,
    withCredentials,
    accept: customAccept,
    multiple = false,
    directory = false,
    pastable = false,
    capture,
    disabled,
    beforeUpload,
    customRequest,
    onChange,
    onRemove,
    onDrop,
    onPreview,
    onDownload,
    maxCount,
    openFileDialogOnClick = true,
    hasControlInside = true,
    supportServerRender = true,
    showUploadList = true,
    listType = 'text',
    locale,
    type = 'select',
    previewFile,
    isImageUrl,
    iconRender,
    itemRender,
    progress,
    classNames,
    styles,
    children,
    id,
    class: className = '',
    rootClassName = '',
    style,
    ...attributes
  } = $derived(suppliedProps);
  const config = useConfig();
  let accept = $derived(customAccept ?? config.upload?.accept ?? '');
  // Shared config does not fix the response type of a particular Upload<T>.
  let request = $derived(
    customRequest || config.upload?.customRequest as UploadProps<T>['customRequest']
  );
  let mergedProgress = $derived(config.upload?.progress || progress
    ? { ...config.upload?.progress, ...progress } : undefined);
  let componentPrefix = $derived(config.getPrefixCls('upload', customizePrefixCls));
  let rootPrefix = $derived(config.getPrefixCls());
  const iconPrefix = $derived(config.iconPrefixCls === defaultIconPrefix
    ? undefined : config.iconPrefixCls);
  const runtimeStyles = useRuntimeStyles();
  const prefixCss = $derived(runtimeStyles && getUploadPrefixCss(componentPrefix, rootPrefix, iconPrefix));
  const prefixScope = $derived(`upload-prefix:${componentPrefix}`
    + (iconPrefix === undefined ? '' : `:${iconPrefix}`));
  // The browser retains upstream string attributes. SSR canonicalizes the boolean attribute.
  let directoryAttributes = $derived<Record<string, string>>(directory
    ? { directory: 'directory', webkitdirectory: 'webkitdirectory' } : {});
  const componentTheme = useComponentTheme('Upload');
  const form = useForm();
  const generatedId = $props.id();
  let nativeElement = $state<HTMLSpanElement>();
  let inputElement = $state<HTMLInputElement>();
  let counter = 0;
  const controlledList = $derived(fileList !== undefined);
  let internalList = $state.raw<UploadFile<T>[]>(
    untrack(() => controlledList ? [] : [...defaultFileList])
  );
  let files = $derived(fileList ?? internalList);

  $effect.pre(() => {
    // A later local upload starts from an empty list once the owner has taken control.
    if (controlledList) {
      internalList = [];
    }
  });

  let blocked = $derived(disabled ?? form?.disabled ?? config.componentDisabled);
  let dragState = $state(false);
  let strings = $derived(
    {
      uploading: 'Uploading...',
      removeFile: 'Remove file',
      downloadFile: 'Download file',
      previewFile: 'Preview file',
      uploadError: 'Upload error',
      ...config.locale.upload,
      ...locale
    }
  );
  let listOptions = $derived(typeof showUploadList === 'object' ? showUploadList : {});
  let card = $derived(listType === 'picture-card' || listType === 'picture-circle');
  // Visibility and the file input ID follow the value's truthiness. The content still renders zero.
  let hasTriggerChildren = $derived(Boolean(children));
  let semanticInfo = $derived({ props: {
    ...suppliedProps,
    listType,
    type,
    multiple,
    hasControlInside,
    supportServerRender,
    disabled: blocked,
    showUploadList
  } });
  let semanticClasses = $derived(
    (typeof classNames === 'function' ? classNames(semanticInfo) : classNames) ?? {}
  );
  let semanticStyles = $derived(
    (typeof styles === 'function' ? styles(semanticInfo) : styles) ?? {}
  );
  let sharedClasses = $derived(
    (typeof config.upload?.classNames === 'function'
      ? config.upload.classNames(semanticInfo as UploadSemanticInfo)
      : config.upload?.classNames) ?? {}
  );
  let sharedStyles = $derived(
    (typeof config.upload?.styles === 'function'
      ? config.upload.styles(semanticInfo as UploadSemanticInfo)
      : config.upload?.styles) ?? {}
  );
  let rootStyle = $derived(
    [componentTheme.style, sharedStyles.root, semanticStyles.root].filter(Boolean).join(';')
      || undefined
  );
  // Trigger resets vendor defaults and retains semantic-root variables and their scope.
  let inheritedRootVariables = $derived(
    [...getInlineStyleDeclarations([sharedStyles.root, semanticStyles.root])]
      .filter(({ property }) => property.startsWith('--'))
      .map(({ property }) => `${property}:inherit`).join(';')
  );
  // The trigger also needs the bridge so the local prefix can override the wrapper value.
  let triggerStyle = $derived(
    [
      componentTheme.style,
      inheritedRootVariables,
      sharedStyles.trigger,
      config.upload?.style,
      semanticStyles.trigger,
      style
    ]
      .filter(Boolean).join(';') || undefined
  );
  const controller = createUploadController({
    props: () => ({
      name,
      action,
      method,
      data,
      headers,
      withCredentials,
      beforeUpload,
      customRequest: request,
      onChange,
      onRemove,
      maxCount
    }),
    files: () => files,
    setFiles: next => {
      if (!controlledList) {
        internalList = next;
      }
    },
    defaultRequest: uploadRequest,
    uid: () => `rc-upload-${generatedId}-${++counter}`
  });
  onDestroy(controller.dispose);
  $effect(() => {
    if (!pastable || blocked || !nativeElement) {
      return;
    }

    const owner = nativeElement.ownerDocument;
    owner.addEventListener('paste', handlePaste);
    return () => owner.removeEventListener('paste', handlePaste);
  });
  export function abort(file?: UploadFile<T> | string) {
    controller.abort(file);
  }
  export const onBatchStart = controller.onBatchStart;
  export const onProgress = controller.onProgress;
  export const onSuccess = controller.onSuccess;
  export const onError = controller.onError;
  const uploader = { abort };
  let uploaderRef = $derived(nativeElement ? uploader : null);
  export { files as fileList, uploaderRef as upload, nativeElement, inputElement };

  const fieldRef: UploadRef<T> = {
    onBatchStart, onProgress, onSuccess, onError, abort,
    get fileList() { return files; },
    get upload() { return uploaderRef; },
    get nativeElement() { return nativeElement; },
    get inputElement() { return inputElement; }
  };
  const field = useFormField(() => nativeElement ? fieldRef : undefined);
  // Trigger and list snippets can contain editors that do not own this file field.
  provideFormField(undefined);
  const describedBy = $derived.by(() => {
    const local = attributes['aria-describedby'];
    const fieldDescription = field?.describedBy;
    if (local && fieldDescription) {
      return `${local} ${fieldDescription}`;
    }

    return fieldDescription ?? local;
  });

  // Own the mounted nodes across prop spreads and notify consumers through their bindings.
  function setNativeElement(node: HTMLSpanElement | undefined) {
    nativeElement = node;
    boundNativeElement = node;
  }

  function setInputElement(node: HTMLInputElement | undefined) {
    inputElement = node;
    boundInputElement = node;
  }

  function handleOpenDialog(event: MouseEvent | KeyboardEvent) {
    if (blocked || !openFileDialogOnClick || event.defaultPrevented) {
      return;
    }
    if (event instanceof KeyboardEvent) {
      if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) {
        return;
      }
      event.preventDefault();
    }
    inputElement?.click();
  }
  function handleFileChange(event: Event & { currentTarget: EventTarget & HTMLInputElement; }) {
    const selected = [...event.currentTarget.files ?? []].filter(
      file => filterUploadFile(file, accept, directory)
    );
    event.currentTarget.value = '';
    void controller.upload(selected);
  }
  function transferFiles(transfer: DataTransfer | null) {
    const all = [...transfer?.files ?? []];
    // For single paste or drop, rc-upload takes the first original file before accept filtering.
    return multiple ? all.filter(file => filterUploadFile(file, accept, true)) : all.slice(0, 1);
  }
  async function uploadTransfer(transfer: DataTransfer | null) {
    const selected = directory
      ? await collectUploadDirectoryFiles(
        transfer?.items ?? [],
        file => filterUploadFile(file, accept, directory)
      )
      : transferFiles(transfer);
    if (blocked || !nativeElement) {
      return;
    }

    await controller.upload(selected);
  }
  function handlePaste(event: ClipboardEvent) {
    if (!pastable || blocked) {
      return;
    }

    const transfer = event.clipboardData;
    const hasFiles = Boolean(transfer?.files.length)
      || [...transfer?.items ?? []].some(item => item.kind === 'file');
    if (!hasFiles) {
      return;
    }

    event.preventDefault();
    void uploadTransfer(transfer);
  }
  function handleDrag(event: DragEvent) {
    event.preventDefault();
    dragState = !blocked && event.type === 'dragover';
    if (event.type !== 'drop') {
      return;
    }
    onDrop?.(event);
    if (blocked) {
      return;
    }
    void uploadTransfer(event.dataTransfer);
  }
</script>
<style>
  [data-ant-upload-control]:focus-visible {
    outline:2px solid var(--ant-color-primary);
    outline-offset:2px;
  }
</style>
{#snippet trigger()}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_no_noninteractive_tabindex — tabindex is present only with role=button. -->
  <span data-ant-upload-control class={[
      componentPrefix,
      type === 'drag' && `${componentPrefix}-btn`,
      blocked && `${componentPrefix}-disabled`
    ]} role={hasControlInside ? undefined : 'button'} tabindex={!blocked && !hasControlInside ? 0 : undefined} aria-disabled={blocked || undefined}
    onclick={handleOpenDialog} onkeydown={handleOpenDialog} ondrop={event => {
        if (type === 'select')
          handleDrag(event);
      }} ondragover={event => event.preventDefault()}>
    <input
      {...attributes}
      {...directoryAttributes}
      bind:this={() => inputElement, setInputElement}
      id={hasTriggerChildren && !blocked ? id ?? field?.id : undefined}
      type="file"
      {name}
      accept={typeof accept === 'string' ? accept : accept.format}
      {multiple}
      {capture}
      disabled={blocked}
      aria-required={field?.required || attributes['aria-required']}
      aria-invalid={field?.invalid || attributes['aria-invalid']}
      aria-describedby={describedBy}
      style="display:none"
      onchange={handleFileChange}
      onclick={event => event.stopPropagation()}
    />{#if type === 'drag'}
      <div class={`${componentPrefix}-drag-container`}><RenderContent value={children} /></div>
    {:else}<RenderContent value={children} />{/if}
  </span>
{/snippet}
{#snippet list()}
  {#if showUploadList}<UploadList prefixCls={componentPrefix} {files} {listType}
    options={listOptions} locale={strings} disabled={blocked} onRemove={file => {
        void controller.remove(file);
      }} {onPreview} {onDownload} {previewFile} {isImageUrl} {iconRender} {itemRender}
    progress={mergedProgress}
    class={[sharedClasses.list, semanticClasses.list].filter(Boolean).join(' ') || undefined}
    style={[sharedStyles.list, semanticStyles.list].filter(Boolean).join(';') || undefined}
    itemClass={[sharedClasses.item, semanticClasses.item].filter(Boolean).join(' ') || undefined}
    itemStyle={[sharedStyles.item, semanticStyles.item].filter(Boolean).join(';') || undefined}
    appendAction={type !== 'drag' && card ? listTrigger : undefined} />{/if}
{/snippet}
{#snippet listTrigger(appear: boolean)}{@render selectTrigger(true, appear)}{/snippet}
{#snippet selectTrigger(animated = false, appear = false)}
  <UploadSelectTrigger prefixCls={componentPrefix} disabled={blocked} visible={hasTriggerChildren}
    {animated} motionAppear={appear}
    class={[sharedClasses.trigger, semanticClasses.trigger].filter(Boolean).join(' ') || undefined}
    style={triggerStyle} children={trigger} />
{/snippet}
{#if prefixCss}<ThemeScopeStyle css={prefixCss} scope={prefixScope} />{/if}<span data-ant-upload-root
  data-ant-upload-prefix={componentPrefix} data-ant-upload-icon-prefix={iconPrefix}
  bind:this={() => nativeElement, setNativeElement} dir={config.direction} style={rootStyle} class={[
    `${componentPrefix}-wrapper ant-upload-css-var`,
    componentTheme.className,
    config.direction === 'rtl' && `${componentPrefix}-rtl`,
    card && `${componentPrefix}-${listType}-wrapper`,
    className,
    rootClassName,
    config.upload?.class,
    sharedClasses.root,
    semanticClasses.root
  ]}>
  {#if type === 'drag'}
    <!-- svelte-ignore a11y_no_static_element_interactions (Drop target only. The inner trigger handles keyboard input.) -->
    <div data-ant-upload-control data-ant-upload-prefix={componentPrefix} class={[
        `${componentPrefix} ${componentPrefix}-drag`,
        files.some(file => file.status === 'uploading') && `${componentPrefix}-drag-uploading`,
        dragState && `${componentPrefix}-drag-hover`,
        blocked && `${componentPrefix}-disabled`,
        config.direction === 'rtl' && `${componentPrefix}-rtl`,
        sharedClasses.trigger,
        semanticClasses.trigger
      ]} style={triggerStyle} ondrop={handleDrag} ondragover={handleDrag} ondragleave={handleDrag}>{@render trigger()}</div>
    {@render list()}
  {:else}
    {#if !card || !showUploadList}{@render selectTrigger()}{/if}{@render list()}
  {/if}
</span>
