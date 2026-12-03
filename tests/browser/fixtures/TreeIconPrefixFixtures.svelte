<script lang="ts">
  import { ConfigProvider, DirectoryTree, Tree, TreeSelect } from '@woodger/antd';
  import { treeIconNodes, treeIconProfiles, treeIconTheme } from '../tree/tree-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = treeIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? treeIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.tree : undefined;
  const choicePrefix = params?.has('local-select') ? 'choices' : undefined;
  const theme = { ...treeIconTheme, ...(params?.has('zero-runtime') && { zeroRuntime: true }) };
  const pendingTree = { key: 'pending', title: 'Pending tree branch', isLeaf: false };
  const pendingChoice = { value: 'pending', title: 'Pending choice branch', isLeaf: false };
  let namespace = $state('glyph');
  let portal = $state<HTMLDivElement>();
  let requests = $state<string[]>([]);
  let choice = $state('');
  let loaded = $state(false);
  const waiting = new Map<string, () => void>();
  const treeData = $derived([loaded ? { ...pendingTree, children: [
    { key: 'loaded', title: 'Loaded tree file' }
  ] } : pendingTree]);
  const choices = $derived([...treeIconNodes, loaded ? { ...pendingChoice, children: [
    { value: 'loaded', title: 'Loaded choice file' }
  ] } : pendingChoice]);

  /** Places the popup in a sibling of the provider's content. */
  function getPopupContainer() {
    return portal ?? document.body;
  }

  /** Keeps each request pending until both icon scopes have been observed. */
  function load(widget: string) {
    requests = [...requests, widget];
    return new Promise<void>(resolve => waiting.set(widget, resolve));
  }

  /** Supplies loaded children before settling the requests. */
  function finish() {
    loaded = true;
    for (const resolve of waiting.values()) resolve();
    waiting.clear();
  }
</script>

<main id="tree-icon-prefix-fixture" data-tree-icon-namespace={namespace}>
  <input aria-label="Tree icon prefix" value={namespace}
    oninput={event => { namespace = event.currentTarget.value; }} />
  <button id="tree-icon-finish" type="button" onclick={finish}>Finish icon loads</button>
  <output id="tree-icon-requests">{JSON.stringify(requests)}</output>
  <output id="tree-icon-choice">{choice}</output>
  <div id="tree-icon-portal" bind:this={portal}></div>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} {getPopupContainer} csp={{ nonce: 'tree-icon-nonce' }}>
    <ConfigProvider iconPrefixCls="">
      <section id="tree-icon-base">
        <Tree {prefixCls} treeData={treeIconNodes} defaultExpandedKeys={['open']} draggable />
      </section>
      <section id="tree-icon-lines">
        <Tree {prefixCls} treeData={treeIconNodes} defaultExpandedKeys={['open']}
          showLine={{ showLeafIcon: true }} />
      </section>
      <section id="tree-icon-directory">
        <DirectoryTree {prefixCls} treeData={treeIconNodes} defaultExpandedKeys={['open']} />
      </section>
      <section id="tree-icon-inferred">
        <DirectoryTree {prefixCls} treeData={[{ key: 'inferred', title: 'Inferred file' }]} />
      </section>
      <section id="tree-icon-loading">
        <Tree {prefixCls} {treeData} loadData={() => load('tree')} />
      </section>
      <TreeSelect aria-label="Icon choices" prefixCls={choicePrefix} treeData={choices}
        treeDefaultExpandedKeys={['open']} loadData={() => load('choice')}
        onChange={value => { choice = String(value); }} style="width:240px" />
    </ConfigProvider>
    <ConfigProvider iconPrefixCls="anticon">
      <section id="tree-icon-reset"><Tree {prefixCls} treeData={treeIconNodes} /></section>
    </ConfigProvider>
  </ConfigProvider>
</main>
