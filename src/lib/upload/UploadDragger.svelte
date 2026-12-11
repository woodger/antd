<script lang="ts" generics="T = unknown">
  import Upload from './Upload.svelte';
  import type { UploadDraggerProps, UploadFile, UploadRef } from './upload.types';
  let {
    height,
    style,
    hasControlInside = false,
    nativeElement: boundNativeElement = $bindable(),
    inputElement: boundInputElement = $bindable(),
    ...props
  }: UploadDraggerProps<
    T
  > = $props();
  let innerUpload = $state<Upload<T>>();
  let nativeElement = $state<HTMLSpanElement>();
  let inputElement = $state<HTMLInputElement>();
  let files = $derived(innerUpload?.fileList ?? props.fileList ?? props.defaultFileList ?? []);
  let uploader = $derived(innerUpload?.upload ?? null);
  export { files as fileList, uploader as upload, nativeElement, inputElement };

  // Child teardown clears held refs without reading the destroyed child's derived values.
  function setNativeElement(node: HTMLSpanElement | undefined) {
    nativeElement = node;
    boundNativeElement = node;
  }

  function setInputElement(node: HTMLInputElement | undefined) {
    inputElement = node;
    boundInputElement = node;
  }

  export function abort(file?: UploadFile<T> | string) {
    innerUpload?.abort(file);
  }
  // Batch and progress share one signature across response types.
  export const onBatchStart: UploadRef['onBatchStart'] = batch =>
    innerUpload?.onBatchStart(batch);
  export const onProgress: UploadRef['onProgress'] = (event, file) =>
    innerUpload?.onProgress(event, file);
  export const onSuccess: UploadRef<T>['onSuccess'] = (response, file, xhr) =>
    innerUpload?.onSuccess(response, file, xhr);
  export const onError: UploadRef<T>['onError'] = (error, response, file) =>
    innerUpload?.onError(error, response, file);
</script>
<Upload {...props} type="drag" {hasControlInside} style={[style, height !== undefined
    && `height:${height}px`].filter(Boolean).join(
      ';'
    )} bind:nativeElement={() => nativeElement, setNativeElement}
  bind:inputElement={() => inputElement, setInputElement}
  bind:this={innerUpload} />
