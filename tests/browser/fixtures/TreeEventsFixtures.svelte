<script lang="ts">
  import { ConfigProvider, Tree, DirectoryTree } from '@woodger/antd';

  const treeData = [
    { key: 'alpha', title: 'Alpha' },
    { key: 'beta', title: 'Beta' }
  ];
  const theme = { token: { motion: false } };
  let kind = $state<'Tree' | 'DirectoryTree'>('Tree');
  let sample = $state('positive');
  let useNativeIndex = $state(false);
  let useNativeEvents = $state(false);
  let events = $state<unknown[][]>([]);
  const Subject = $derived(kind === 'Tree' ? Tree : DirectoryTree);
  const tabIndex = $derived(sample === 'negative' ? -1 : sample === 'canceled' ? undefined : 4);

  /** Keeps the callback ledger in native dispatch order. */
  function record(...entry: unknown[]) {
    events.push(entry);
  }

  /** Records the callback's current owner while the native event is in dispatch. */
  function report(name: string, event: FocusEvent | MouseEvent | KeyboardEvent) {
    const target = event.currentTarget;
    const detail = 'key' in event ? event.key : 'button' in event ? event.button : null;
    record(name, target instanceof Element ? target.getAttribute('role') : null,
      event.defaultPrevented, detail);
  }
</script>

<section id="tree-events-fixture" aria-label="Tree events fixture">
  <button type="button">Outside</button>
  <label>Tree variant
    <select bind:value={kind} onchange={() => { events = []; }}>
      <option value="Tree">Tree</option>
      <option value="DirectoryTree">DirectoryTree</option>
    </select>
  </label>
  <label>Tree event sample
    <select bind:value={sample} onchange={() => { events = []; }}>
      <option value="positive">Positive tab index</option>
      <option value="negative">Negative tab index</option>
      <option value="unfocusable">Unfocusable</option>
      <option value="disabled">Disabled</option>
      <option value="canceled">Prevent mouse focus</option>
    </select>
  </label>
  <label><input type="checkbox" bind:checked={useNativeIndex} /> Use native tab index</label>
  <label><input type="checkbox" bind:checked={useNativeEvents} /> Report native selector events</label>
  <ConfigProvider {theme}>
    {#key kind + sample}
      <Subject
        {treeData}
        {tabIndex}
        tabindex={useNativeIndex ? -2 : undefined}
        aria-label="Subject"
        disabled={sample === 'disabled'}
        focusable={sample !== 'unfocusable'}
        onActiveChange={key => record('active', key)}
        onSelect={(_keys, { node }) => record('select', node.key)}
        onFocus={event => report('focus', event)}
        onBlur={event => report('blur', event)}
        onKeyDown={event => report('key', event)}
        onkeydown={useNativeEvents ? event => report('native-key', event) : undefined}
        onMouseDown={event => {
          report('down', event);
          if (sample === 'canceled') event.preventDefault();
        }}
        onmousedown={useNativeEvents ? function (this: HTMLDivElement, event) {
          record('native-down', this === event.currentTarget, event.defaultPrevented, event.button);
        } : undefined}
        onRightClick={({ event, node }) => record('right', node.key, event.defaultPrevented)}
        onContextMenu={event => report('context', event)}
        oncontextmenu={useNativeEvents ? function (this: HTMLDivElement, event) {
          record('native-context', this === event.currentTarget, event.defaultPrevented);
        } : undefined}
      />
    {/key}
  </ConfigProvider>
  <output id="tree-events-log">{JSON.stringify(events)}</output>
</section>
