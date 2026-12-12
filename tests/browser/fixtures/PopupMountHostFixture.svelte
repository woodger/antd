<script lang="ts">
  import { untrack } from 'svelte';
  import {
    AutoComplete, Cascader, ColorPicker, ConfigProvider, Drawer, Dropdown, Image, ImagePreviewGroup,
    Mentions, Menu, MessageHolder, Modal, NotificationHolder, Popover, Select, Tabs, Tooltip, Tour,
    TreeSelect, createMessage, createNotification, TooltipUniqueProvider, type GetContainer,
    type TreeSelectRootContext
  } from '@woodger/antd';

  const query = new URLSearchParams(globalThis.location?.search);
  let { family = query.get('family'), start = query.get('start'), selection = query.get('selection') }: {
    family?: string | null;
    start?: string | null;
    selection?: string | null;
  } = $props();
  let open = $state(untrack(() =>
    start === 'open' || start === 'default' || start === 'inline' || start === 'bound-open'
    || start === 'browser-container-open'
  ));
  let active = $state(true);
  let destination = $state<HTMLDivElement>();
  let dialogOpenings = $state<string[]>([]);
  const forced = $derived(start === 'forced' || start === 'forced-zero');
  const hostPresent = $derived(forced || start === 'ready' || start === 'zero-ready'
    || open && start !== 'default' && start !== 'inline' && start !== 'body-fallback');
  const zeroArity = $derived(start === 'forced-zero' || start === 'zero' || start === 'zero-ready');
  const bound = $derived(start === 'bound-open' || start === 'bound-requested');
  const popupHostGetter = $derived(
    start === 'default' ? undefined : zeroArity ? lookupDocument : lookup
  );
  const notice = $derived(family === 'message' || family === 'notification');
  const inheritedNoticeHost = $derived(start === 'provider-requested' || start === 'fallback-requested');
  const noNoticeHost = $derived(start === 'provider-requested' || start === 'inline'
    || start === 'browser-container-open' && typeof document === 'undefined');
  const noticeHost = $derived(noNoticeHost ? undefined
    : start === 'fallback-requested' || start === 'body-fallback' ? emptyHost : lookupNotice);
  const dialog = $derived(family === 'modal' || family === 'drawer' || family === 'image'
    || family === 'image-group');
  const hostBefore = $derived(start === 'before-requested');
  const dialogHost = $derived.by<GetContainer | undefined>(() => {
    if (start === 'inline') return false;
    if (selection === 'provider' || start === 'default') return undefined;
    if (start === 'browser-container-open' && typeof document === 'undefined') return undefined;
    if (selection === 'selector') return '#mount-destination';
    return lookupDialog as () => HTMLElement;
  });
  const providerHost = $derived(family === 'popover' ? lookup
    : notice && inheritedNoticeHost ? lookupNoticeProvider
      : dialog && selection === 'provider' ? lookupDialogProvider : undefined);
  const image = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="40" height="40"/%3E';
  const preview = $derived({
    open, getContainer: dialogHost, imageRender: content, afterOpenChange: recordOpening
  });
  const tourHost = $derived(start === 'inline' ? false : popupHostGetter);
  const message = createMessage();
  const notification = createNotification();
  const options = [{ key: 'one', value: 'one', label: 'One' }];
  const menuItems = [{ key: 'branch', label: 'Branch', children: [{ key: 'one', label: 'One' }] }];
  const treeData = [{ value: 'one', title: 'One' }];
  const tabs = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: `Section ${index}`, children: `Pane ${index}`
  }));
  const theme = { token: { motion: false } };
  const components = $derived(family === 'select-root'
    ? { root: { element: 'div', props: { class: 'mount-select-root' } } } : undefined);

  /** Разрешает хост в документе триггера. У маски и placeholder Tour триггера нет. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor && family !== 'tour') throw new Error('Missing popup trigger');
    if (family === 'cascader-trigger' || family === 'tree-select-root') {
      if (anchor?.id !== 'mount-trigger') throw new Error('Expected the authored popup trigger');
    }

    const ownerDocument = anchor?.ownerDocument ?? document;
    if (bound) return destination ?? ownerDocument.body;
    return ownerDocument.getElementById('mount-destination') ?? ownerDocument.body;
  }

  /** Resolves the host from the document when the component calls the getter without a trigger. */
  function lookupDocument() {
    return document.getElementById('mount-destination') ?? document.body;
  }

  /** Checks the notice getter's arity and reads either a DOM node or the owner's binding. */
  function lookupNotice(...args: unknown[]) {
    if (args.length) throw new Error('Notice getters must receive no arguments');
    return bound ? destination : document.getElementById('mount-destination');
  }

  /** The provider's GetPopupContainer contract always returns a host. */
  function lookupNoticeProvider(...args: unknown[]) {
    return lookupNotice(...args) ?? document.body;
  }

  /** Invokes the holder's fallback from a local getter that has no host. */
  function emptyHost(...args: unknown[]) {
    if (args.length) throw new Error('Notice getters must receive no arguments');
    return null;
  }

  /** Simulates as-yet absent DOM and unset bound references, including nullish results at runtime. */
  function lookupDialog(...args: unknown[]) {
    const drawerProvider = family === 'drawer' && selection === 'provider';
    if (args.length !== Number(drawerProvider) || drawerProvider && args[0] !== document.body) {
      throw new Error('Unexpected dialog container argument');
    }

    if (selection === 'bound') return destination;
    const host = document.getElementById('mount-destination');
    return selection === 'nullable' ? host : host ?? document.body;
  }

  /** A provider supplies a container even before its owner creates the custom target. */
  function lookupDialogProvider(...args: unknown[]) {
    return lookupDialog(...args) ?? document.body;
  }

  /** Records where native presentation finishes, independently of descendant mounting. */
  function recordOpening(visible: boolean) {
    if (!visible) return;
    const field = document.getElementById('mount-draft');
    dialogOpenings.push(field ? readMountHost(field) : 'missing');
  }

  /** Reads the DOM owner, including a fallback that has not been attached to the document. */
  function readMountHost(node: HTMLElement) {
    const host = node.closest('[data-mount-host]')?.id;
    if (host) return host;
    if (node.closest('#mount-source-form')) return 'inline';
    return dialog && !node.isConnected ? 'detached' : 'body';
  }

  /** Возвращает цель Tour после того, как владелец добавит её в DOM. */
  function tourTarget() {
    return document.getElementById('mount-trigger');
  }

  /** Commits a new host with the open request or the first mention search. */
  function showPopup() {
    open = true;
    if (family === 'message') {
      message.open({ key: 'mount', content, duration: 0 });
    }
    else if (family === 'notification') {
      notification.open({ key: 'mount', title: 'Notice', description: content, duration: 0 });
    }
  }

  /** Reads the actual DOM and form owner during mount, before any later layout update. */
  function recordMount(node: HTMLInputElement) {
    const log = node.ownerDocument.getElementById('mount-log');
    if (!log) throw new Error('Missing popup mount log');

    const host = readMountHost(node);
    const form = node.form?.id ?? null;
    const previous: { host: string; form: string | null }[] = JSON.parse(log.textContent || '[]');
    log.textContent = JSON.stringify([...previous, { host, form }]);

    return () => { log.dataset.releases = String(Number(log.dataset.releases) + 1); };
  }

  if (untrack(() => notice && open)) untrack(showPopup);
</script>

<style>
  :global(.mount-select-root) {
    width: 180px;
    height: 32px;
  }
</style>

{#snippet content()}
  <input id="mount-draft" aria-label="Popup draft" value="Initial draft" {@attach recordMount} />
{/snippet}
{#snippet trigger()}<button id="mount-trigger" type="button">Popup trigger</button>{/snippet}
{#snippet treeRoot(context: TreeSelectRootContext<HTMLButtonElement>)}
  <button {...context.attributes} id="mount-trigger" type="button" {@attach context.register}>
    Popup trigger
  </button>
{/snippet}
{#snippet tooltip()}
  <Tooltip {open} getPopupContainer={lookup} trigger="click" forceRender={forced}
    destroyOnHidden={start === 'requested'} title={content} children={trigger} />
{/snippet}
{#snippet destinationHost()}
  <div id="mount-destination" data-mount-host bind:this={destination}></div>
{/snippet}

<section id="popup-mount-host-fixture" style="margin: 100px">
  <output id="mount-log" data-releases="0" data-dialog-openings={JSON.stringify(dialogOpenings)}>[]</output>
  <button id="mount-open" type="button" onclick={showPopup}>Open popup</button>
  <button id="mount-remove" type="button" onclick={() => active = false}>Remove popup</button>
  <ConfigProvider {theme} getPopupContainer={providerHost}>
    {#if hostPresent && hostBefore}{@render destinationHost()}{/if}
    <form id="mount-source-form">
      {#if active}
        {#if family === 'popover'}
          <Popover {open} trigger="click" forceRender={forced} destroyOnHidden={start === 'requested'}
            {content} children={trigger} />
        {:else if family === 'dropdown'}
          <Dropdown {open} getPopupContainer={lookup} trigger="click" forceRender={forced}
            mask={start === 'open'} menu={{ items: options }} popupRender={content} children={trigger} />
        {:else if family === 'auto-complete'}
          <AutoComplete {open} getPopupContainer={lookup} {options} popupRender={() => content} />
        {:else if family === 'tree-select' || family === 'tree-select-root'}
          <TreeSelect {open} getPopupContainer={lookup} {treeData} popupRender={content}
            components={family === 'tree-select-root' ? { root: treeRoot } : undefined} />
        {:else if family === 'cascader' || family === 'cascader-trigger'}
          <Cascader {open} getPopupContainer={lookup} {options} popupRender={content}
            children={family === 'cascader-trigger' ? trigger : undefined} />
        {:else if family === 'tooltip'}
          {@render tooltip()}
        {:else if family === 'tooltip-unique'}
          <TooltipUniqueProvider>{@render tooltip()}</TooltipUniqueProvider>
        {:else if family === 'menu'}
          <Menu mode="vertical" items={menuItems} openKeys={open ? ['branch'] : []}
            forceSubMenuRender={forced} getPopupContainer={popupHostGetter} popupRender={content} />
        {:else if family === 'mentions'}
          <Mentions {options} getPopupContainer={popupHostGetter} popupRender={content}
            onSearch={showPopup} />
        {:else if family === 'color-picker'}
          <ColorPicker {open} getPopupContainer={popupHostGetter} panelRender={content} />
        {:else if family === 'tour'}
          {@render trigger()}
          <Tour {open} mask={false} scrollIntoViewOptions={false} getPopupContainer={tourHost}
            steps={[{ target: tourTarget, title: 'Tour step', description: content }]} />
        {:else if family === 'tabs-more'}
          <div style="width:240px">
            <Tabs items={tabs} tabBarGutter={0} more={{ visible: open, forceRender: forced,
              getPopupContainer: popupHostGetter, popupRender: content }} />
          </div>
        {:else if family === 'message'}
          <MessageHolder {message} getContainer={noticeHost} />
        {:else if family === 'notification'}
          <NotificationHolder {notification} getContainer={noticeHost} />
        {:else if family === 'modal'}
          <Modal {open} title="Mount dialog" forceRender={forced} getContainer={dialogHost}
            afterOpenChange={recordOpening} children={content} />
        {:else if family === 'drawer'}
          <Drawer {open} title="Mount dialog" forceRender={forced} getContainer={dialogHost}
            afterOpenChange={recordOpening} children={content} />
        {:else if family === 'image'}
          <Image src={image} alt="Mount image" {preview} />
        {:else if family === 'image-group'}
          <ImagePreviewGroup items={[image]} {preview} />
        {:else}
          <Select {open} getPopupContainer={lookup} {options} {components} popupRender={() => content} />
        {/if}
      {/if}
    </form>
    {#if hostPresent && !hostBefore}{@render destinationHost()}{/if}
  </ConfigProvider>
</section>
