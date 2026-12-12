<script lang="ts">
  import {
    ConfigProvider,
    Upload,
    UploadDragger,
    type UploadChangeParam,
    type UploadFile,
    type UploadRcFile,
    type UploadRef,
    type UploadRequestOptions
  } from '@woodger/antd';
  import reference from '../../reference/ant-design-upload-file-list-release-reference.json'
    with { type: 'json' };

  const id = new URLSearchParams(location.search).get('profile');
  const { scenario } = reference.profiles.find(profile => profile.scenario.id === id)
    ?? reference.profiles[0];
  const Widget = scenario.drag ? UploadDragger : Upload;
  const theme = { token: { motion: false } };
  const defaultFileList = [{ uid: 'default', name: 'default.txt', status: 'done' }] satisfies UploadFile[];
  const ownerList = [{ uid: 'owner', name: 'owner.txt', status: 'done' }] satisfies UploadFile[];
  const requests = new Map<string, UploadRequestOptions>();
  let upload = $state<UploadRef>();
  let host = $state<HTMLDivElement>();
  let files = $state.raw<UploadFile[] | undefined>(scenario.controlled ? ownerList : undefined);
  let current = $state.raw<ReturnType<typeof fileRecord>[]>([]);
  let refsMatch = $state(false);
  const events = $state<unknown[][]>([]);
  const ownerProps = $derived(files === undefined ? {} : { fileList: files });

  /** Records the same file properties from native Files and published list items. */
  function fileRecord(file: UploadFile | UploadRcFile) {
    const status = 'status' in file ? file.status : undefined;
    const percent = 'percent' in file ? file.percent : undefined;
    return [file.name, status ?? null, percent ?? null];
  }

  /** Accepts controlled changes until the owner releases the list. */
  function change(info: UploadChangeParam) {
    events.push(['change', fileRecord(info.file), info.fileList.map(fileRecord)]);
    if (scenario.releaseInChange && info.file.name === 'pending.txt') {
      files = undefined;
    }
    else if (files !== undefined) {
      files = info.fileList;
    }
  }

  /** Leaves the request pending so progress, completion, and abort can be observed independently. */
  function request(options: UploadRequestOptions) {
    const name = options.file.name;
    requests.set(name, options);
    events.push(['request', name]);
    return { abort: () => events.push(['abort', name]) };
  }

  /** Reads the current imperative list and verifies that the refs still reach their mounted nodes. */
  function inspect() {
    if (!upload || !host) {
      throw new Error('Missing Upload release fixture');
    }
    const root = host.querySelector('[data-ant-upload-root]');
    const input = host.querySelector('input[type=file]');
    current = upload.fileList.map(fileRecord);
    refsMatch = root !== null && input !== null && upload.nativeElement === root
      && upload.inputElement === input && typeof upload.upload?.abort === 'function';
  }

  /** Applies owner changes and simulated transport events from the shared browser trace. */
  function command(event: MouseEvent & { currentTarget: HTMLButtonElement; }) {
    const [action, name] = event.currentTarget.value.split(':', 2);
    switch (action) {
      case 'control':
        files = ownerList;
        return;
      case 'release':
        files = undefined;
        return;
      case 'abort':
        upload?.upload?.abort();
        return;
    }

    const transport = requests.get(name);
    if (!transport?.onProgress || !transport.onSuccess) {
      throw new Error('Missing upload request callbacks for ' + name);
    }
    switch (action) {
      case 'progress':
        transport.onProgress({ percent: 35 });
        break;
      case 'success':
        transport.onSuccess({ ok: true });
        break;
      default: throw new Error('Unknown upload release command ' + action);
    }
  }
</script>

<section id="upload-file-list-release-fixture">
  <ConfigProvider {theme}>
    <div id="upload-release-host" bind:this={host}>
      <Widget {...ownerProps} {defaultFileList} onChange={change} customRequest={request}
        bind:this={upload}>Choose files</Widget>
    </div>
  </ConfigProvider>
  <input id="upload-release-editor" aria-label="Upload editor" />
  <button id="upload-release-command" type="button" onclick={command}>Command</button>
  <button id="upload-release-inspect" type="button" onclick={inspect}>Inspect</button>
  <output id="upload-release-files" hidden>{JSON.stringify(current)}</output>
  <output id="upload-release-events" hidden>{JSON.stringify(events)}</output>
  <output id="upload-release-refs" hidden>{refsMatch}</output>
</section>
