<script lang="ts">
  import { ConfigProvider, Dropdown, Popconfirm, Popover, Tooltip, enUS } from '@woodger/antd';
  import type { DropdownOpenChangeInfo } from '@woodger/antd';
  import { pointContainerProfiles } from '../popup-point-container';

  const params = new URLSearchParams(location.search);
  const profile = pointContainerProfiles.find(item => item.id === params.get('sample'));
  if (!profile) throw new Error('Missing point container profile');

  const { family, destination, provider, point, draft: editable, mountOn, enterDelay } = profile;
  const trigger: 'contextMenu' | 'hover' = profile.trigger ?? 'contextMenu';
  const theme = { token: { motion: false } };
  const events = $state<unknown[][]>([]);
  let targetMounted = $state(false);
  const menu = { items: [{ key: 'open', label: 'Open file' }] };
  const props = {
    trigger,
    placement: 'bottomLeft' as const,
    arrow: false,
    classNames: { root: 'point-container-panel' },
    ...(point === undefined ? {} : { alignPoint: point }),
    ...(trigger === 'hover' ? { hideAction: [], mouseEnterDelay: enterDelay ?? 0 } : {}),
    getPopupContainer: provider ? undefined : lookup
  };
  const overlayActions = { hideAction: [] };

  /** Находит цель в документе триггера, включая тестовый открытый ShadowRoot. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) throw new Error('Missing trigger for point container');
    const doc = anchor.ownerDocument;
    const shadow = doc.getElementById('point-shadow-owner')?.shadowRoot;
    return doc.querySelector<HTMLElement>('[data-point-target]')
      ?? shadow?.querySelector<HTMLElement>('[data-point-target]') ?? doc.body;
  }

  /** Записывает открытие и публичный источник события Dropdown. */
  function record(open: boolean, info?: DropdownOpenChangeInfo) {
    events.push(info ? [open, info.source] : [open]);
  }

  /** Монтирует новый контейнер из нативного обработчика уже открытого триггера. */
  function mountTarget() {
    const root = document.getElementById('popup-point-container-fixture');
    if (!root?.hasAttribute('data-mount-on-trigger')) return;
    root.removeAttribute('data-mount-on-trigger');
    targetMounted = true;
  }

  /** Оставляет фокус в черновике, когда правый клик только меняет точку меню. */
  function keepDraftFocus(event: MouseEvent) {
    if (editable && event.button === 2) event.preventDefault();
  }
</script>

{#snippet anchor()}
  <button type="button" id="point-container-trigger"
    style:display="block"
    style:width="240px"
    style:height="48px"
    oncontextmenu={trigger === 'contextMenu' ? mountTarget : undefined}
    onpointerenter={mountOn === 'pointerenter' ? mountTarget : undefined}
    onmouseenter={mountOn === 'mouseenter' ? mountTarget : undefined}
    onmousedown={keepDraftFocus}>File actions</button>
{/snippet}

{#snippet draft()}
  <input type="text" aria-label="Context draft" data-context-draft value="Initial draft" />
{/snippet}

{#snippet host(id: string, active: boolean)}
  <div {id} data-point-host data-point-target={active || undefined}
    style:height={destination === 'shadow' ? '74px' : undefined}
    style:overflow-y={destination === 'shadow' ? 'auto' : undefined}>
    {#if destination === 'shadow'}<div style:height="160px"></div>{/if}
  </div>
{/snippet}

<section id="popup-point-container-fixture"
  style:position="fixed" style:top="160px" style:left="100px" style:right="100px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={provider ? lookup : undefined}>
    {#if family === 'Dropdown'}
      <Dropdown {...props} {menu} popupRender={editable ? draft : undefined}
        children={anchor} onOpenChange={record} />
    {:else if family === 'Tooltip'}
      <Tooltip {...props} {...overlayActions} title="Available actions" children={anchor}
        onOpenChange={open => record(open)} />
    {:else if family === 'Popover'}
      <Popover {...props} {...overlayActions} title="Available actions" content={editable ? draft : 'Options'}
        children={anchor} onOpenChange={open => record(open)} />
    {:else}
      <Popconfirm {...props} {...overlayActions} title="Available actions" children={anchor}
        onOpenChange={open => record(open)} />
    {/if}
    {#if destination !== 'replaced' || !targetMounted}
      {@render host('point-host-one', !targetMounted)}
    {/if}
    {#if targetMounted || destination === 'shadow' || destination === undefined}
      {@render host('point-host-two', targetMounted)}
    {/if}
    {#if destination === 'shadow'}<div id="point-shadow-owner"></div>{/if}
    <output id="point-container-events">{JSON.stringify(events)}</output>
  </ConfigProvider>
</section>
