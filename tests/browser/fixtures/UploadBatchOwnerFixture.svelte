<script lang="ts">
  import { flushSync } from 'svelte';
  import { Upload, UploadDragger, UPLOAD_LIST_IGNORE,
    type UploadFile, type UploadProps, type UploadRcFile, type UploadRef, type UploadRequestOptions
  } from '@woodger/antd';
  import type { UploadBatchOwnerCase } from '../upload/upload-batch-owner-driver';

  let { sample }: { sample: UploadBatchOwnerCase; } = $props();
  let revision = $state(0);
  let files = $state.raw<UploadFile[]>([]);
  let widget = $state<UploadRef>();
  const events = $state<unknown[][]>([]);
  const actionA = Promise.withResolvers<void>();
  const actionB = Promise.withResolvers<void>();
  const dataB = Promise.withResolvers<void>();
  const prepared = $derived(sample.id === 'function-data' || sample.id === 'object-data');
  const Widget = $derived(sample.drag ? UploadDragger : Upload);

  /** Records manual files with the same status representation as list items. */
  function fileRecord(file: UploadFile | UploadRcFile) {
    return [file.name, 'status' in file ? file.status ?? null : null];
  }

  /** Uses the public ref with an already prepared batch and one manual file. */
  function runPreparedBatch() {
    if (!widget) throw new Error('The upload ref must be mounted');
    const batch = ['a.txt', 'b.txt', 'manual.txt'].map(name => {
      const native = new File([name], name, { type: 'text/plain' });
      const file = Object.assign(native, { uid: name });
      return { file, parsedFile: name === 'manual.txt' ? null : file };
    });
    widget.onBatchStart(batch);
  }

  /** Changes props before making the indicated promise ready. */
  function release(next: number, resolve: () => void) {
    flushSync(() => { revision = next; });
    resolve();
  }

  const fieldProps = $derived.by((): UploadProps => {
    const current = revision;
    const limits = !prepared && current > 0 ? 1 : undefined;
    return {
      multiple: true, fileList: files, maxCount: limits,
      method: current ? 'put' : 'post', headers: { 'X-Upload-Owner': String(current) },
      /** Marks manual and ignored input and changes one payload without changing its origin. */
      beforeUpload(file, batch) {
        events.push(['before', current, file.name, batch.map(item => item.name)]);
        if (file.name === 'manual.txt') return false;
        if (file.name === 'skip.txt') return UPLOAD_LIST_IGNORE;
        if (file.name === 'b.txt') {
          const replacement = new File([file], 'ready-b.txt', { type: file.type });
          return replacement;
        }
        return true;
      },
      /** Holds independent signing promises while the owner changes its data. */
      async action(file) {
        events.push(['action', current, file.name]);
        if (prepared) {
          await (file.name === 'a.txt' ? actionA.promise : actionB.promise);
          events.push(['signed', current, file.name]);
        }
        return `/signed/${current}/${file.name}`;
      },
      /** Resolves with the owner that was current when the data phase started. */
      data: sample.id === 'object-data' ? { owner: current } : async file => {
        events.push(['data', current, file.name]);
        if (prepared && file.name === 'b.txt') await dataB.promise;
        events.push(['data-ready', current, file.name]);
        return { owner: current };
      },
      /** Accepts proposed lists and replaces the listener and limit on the first notification. */
      onChange(info) {
        events.push(['change', current, ...fileRecord(info.file), info.fileList.map(fileRecord)]);
        flushSync(() => {
          files = info.fileList;
          if (!prepared && current === 0 && info.file.name === 'a.txt') revision = 1;
        });
      },
      /** Records each transport's prepared payload and the settings live at dispatch. */
      customRequest(options: UploadRequestOptions) {
        events.push(['request', current, options.file.name, options.action, options.data?.owner,
          options.method, options.headers?.['X-Upload-Owner']]);
        if (!prepared && current === 1 && options.file.name === 'a.txt') {
          flushSync(() => { revision = 2; });
        }
      }
    };
  });
</script>

<main style="padding: 24px">
  <div id="upload-batch-host">
    <Widget {...fieldProps} bind:this={widget}><span>Choose files</span></Widget>
  </div>
  <button type="button" id="sign-b" onclick={() => release(1, actionB.resolve)}>Sign B</button>
  <button type="button" id="sign-a" onclick={() => release(2, actionA.resolve)}>Sign A</button>
  <button type="button" id="finish-b-data" onclick={() => release(3, dataB.resolve)}>Resolve B data</button>
  <button type="button" id="run-batch" onclick={runPreparedBatch}>Publish prepared batch</button>
  <output id="upload-batch-events" hidden>{JSON.stringify(events)}</output>
  <output id="upload-batch-list" hidden>{JSON.stringify(files.map(fileRecord))}</output>
</main>
