<script lang="ts">
  import { onMount } from 'svelte';
  import { ConfigProvider, Upload, enUS, type UploadFile, type UploadProps } from '@woodger/antd';

  const image = (color: string) => 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="${color}"/></svg>`);
  const fallback = image('gray'), explicit = image('gold');
  let ready = $state(false), mounted = $state(false), deferred = $state(false);
  let listType = $state<'picture' | 'text'>('picture');
  let callback = $state<'A' | 'B' | 'reject' | 'native'>('A');
  let calls = $state(0), resolutions = $state(0);
  let thumbMode = $state('generated');
  let file = $state<UploadFile>({ uid: 'preview', name: 'alpha.png', type: 'image/png',
    status: 'done', url: fallback });
  const files = $derived([file]);
  const options = { showRemoveIcon: false };
  let origins: NonNullable<UploadFile['originFileObj']>[] = [];
  const ids = new WeakMap<object, number>();
  let nextId = 0, actualCalls = 0;
  const identity = (value: object | undefined) => {
    if (!value) {
      return null;
    }

    const known = ids.get(value);
    if (known !== undefined) {
      return known;
    }

    nextId++;
    ids.set(value, nextId);
    return nextId;
  };
  const ledger: Array<{ callback: string; file: string; originalIdentity: number | null }> = [];
  const pending: Array<{
    resolve: (value: string) => void;
    reject: (error: Error) => void;
    result: string;
    resolved: boolean;
  }> = [];

  // A distinct color identifies the owner of each result after a file or callback change.
  function previewColor(name: 'A' | 'B', fileName: string) {
    if (name === 'B') return 'blue';
    if (fileName === 'beta.png') return 'green';
    return fileName === 'gamma.png' ? 'purple' : 'red';
  }

  // Keep each callback's identity stable across updates of the reactive counter.
  function generator(name: 'A' | 'B'): NonNullable<UploadProps['previewFile']> {
    // Bound the reactive writes so an accidental dependency cannot loop indefinitely.
    return function previewFile(original) {
      actualCalls++;
      if (calls < 4) calls++;
      const fileName = original instanceof File ? original.name : 'blob';
      ledger.push({ callback: name, file: fileName, originalIdentity: identity(original) });

      const result = image(previewColor(name, fileName));
      if (!deferred) {
        return Promise.resolve(result);
      }

      return new Promise<string>((resolve, reject) => {
        pending.push({ resolve, reject, result, resolved: false });
      });
    };
  }
  const callbacks = {
    A: generator('A'),
    B: generator('B'),
    reject: async () => {
      calls++;
      throw new Error('Preview unavailable');
    },
    native: undefined
  };
  const previewFile = $derived(callbacks[callback]);
  const pendingCount = $derived.by(() => {
    void calls;
    void resolutions;
    return pending.filter(entry => !entry.resolved).length;
  });

  // The queue outlives the row so a test can release an old request after remount.
  function finishPreview(action: 'oldest' | 'newest' | 'reject') {
    const entry = action === 'newest' ? pending.findLast(value => !value.resolved)
      : pending.find(value => !value.resolved);
    if (!entry) {
      return;
    }

    entry.resolved = true;
    if (action === 'reject') {
      const failure = new Error('Late preview failure');
      entry.reject(failure);
    }
    else {
      entry.resolve(entry.result);
    }

    resolutions++;
  }
  function replaceOrigin() { file.originFileObj = origins[1]; }
  function handleNativeFile(event: Event & { currentTarget: HTMLInputElement }) {
    const original = event.currentTarget.files?.[0];
    if (!original) {
      return;
    }

    file.originFileObj = Object.assign(original, { uid: original.name });
    callback = 'native';
  }
  function replaceFile() {
    file = { ...file, name: 'gamma.png', originFileObj: origins[2] };
  }
  function setThumb(mode: string) {
    thumbMode = mode;
    if (mode === 'generated') {
      delete file.thumbUrl;
    }
    else {
      file.thumbUrl = mode === 'empty' ? '' : explicit;
    }
  }
  onMount(() => {
    origins = ['alpha.png', 'beta.png', 'gamma.png'].map(name =>
      Object.assign(new File([name], name, { type: 'image/png' }), { uid: name }));
    file.originFileObj = origins[0];
    ready = true;
    const api = { read: () => ({ actualCalls, increments: calls,
      fileIdentity: identity(file), originalIdentity: identity(file.originFileObj),
      callbackIdentity: identity(previewFile), fileListIdentity: identity(files),
      ledger: ledger.map(entry => ({ ...entry })), pending: pendingCount }) };
    Object.assign(window, { uploadPreviewReactivity: api });
    return () => {
      if ((window as Window & { uploadPreviewReactivity?: unknown }).uploadPreviewReactivity === api)
        delete (window as Window & { uploadPreviewReactivity?: unknown }).uploadPreviewReactivity;
    };
  });
</script>

<section id="upload-preview-reactivity-fixture">
  <label><input type="checkbox" bind:checked={deferred} /> Delay preview results</label>
  <label>Preview list type<select bind:value={listType}>
    <option value="picture">picture</option><option value="text">text</option>
  </select></label>
  <label>Explicit thumbnail<select value={thumbMode}
    onchange={event => setThumb(event.currentTarget.value)}>
    <option value="generated">not supplied</option><option value="explicit">own thumbnail</option>
    <option value="empty">empty thumbnail</option>
  </select></label>
  <button type="button" disabled={!ready || mounted} onclick={() => { mounted = true; }}>Mount preview Upload</button>
  <button type="button" disabled={!mounted} onclick={() => { mounted = false; }}>Unmount preview Upload</button>
  <button type="button" onclick={() => { callback = callback === 'A' ? 'B' : 'A'; }}>Replace preview callback</button>
  <button type="button" onclick={() => { callback = 'reject'; }}>Reject preview</button>
  <input type="file" aria-label="Native preview file" onchange={handleNativeFile} />
  <button type="button" disabled={!ready} onclick={replaceOrigin}>Replace origin file</button>
  <button type="button" disabled={!ready} onclick={replaceFile}>Replace owner file</button>
  <button type="button" onclick={() => finishPreview('oldest')}>Resolve oldest preview</button>
  <button type="button" onclick={() => finishPreview('newest')}>Resolve newest preview</button>
  <button type="button" onclick={() => finishPreview('reject')}>Reject oldest preview</button>
  <output aria-label="Preview reactive counter">{calls}</output>
  <output aria-label="Pending preview results">{pendingCount}</output>
  <ConfigProvider locale={enUS}>
    {#if mounted}<Upload fileList={files} {listType} {previewFile} showUploadList={options}>
      <button type="button">Choose preview file</button>
    </Upload>{/if}
  </ConfigProvider>
</section>
