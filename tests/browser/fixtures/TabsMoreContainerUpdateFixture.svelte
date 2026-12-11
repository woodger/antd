<script lang="ts">
  import { ConfigProvider, Tabs, type TabsMoreProps } from '@woodger/antd';
  import type { Snippet } from 'svelte';

  const query = new URLSearchParams(globalThis.location?.search);
  const mode = query.get('mode');
  const profile = query.get('profile') ?? 'same';
  const late = ['added', 'replaced', 'opening'].includes(profile);
  const controlled = ['closed', 'opening', 'force'].includes(profile);
  const theme = { token: { motion: false } };
  const initialDraft = 'Initial draft';
  const root = mode === 'root' ? { getPopupContainer: lookup } : {};
  let updated = $state(false);
  let visible = $state(profile !== 'opening');
  let lookedUp = $state(false);
  let selected = $state('0');
  let items = $state(makeItems('Initial hidden tab'));
  const more = $derived<TabsMoreProps>({
    icon: 'More tabs',
    trigger: 'click',
    mask: profile === 'existing',
    forceRender: profile === 'force',
    popupRender: wrapMenu,
    ...(controlled ? { visible, onVisibleChange: requestVisibility } : {}),
    ...(mode === 'more' ? { getPopupContainer: lookup } : {})
  });

  /** Reads either the newly mounted target or the existing DOM marker. */
  function lookup(trigger?: HTMLElement) {
    lookedUp = true;
    const doc = trigger?.ownerDocument ?? document;
    const mounted = doc.querySelector<HTMLElement>('[data-more-target="mounted"]');
    return mounted ?? doc.querySelector<HTMLElement>('[data-more-target]') ?? doc.body;
  }

  /** Keeps tab geometry constant while the owner edits the last hidden label. */
  function makeItems(hiddenLabel: string) {
    return Array.from({ length: 10 }, (_, index) => ({
      key: String(index),
      label: index === 9 ? hiddenLabel : `Visible tab ${index}`,
      children: `Pane ${index}`
    }));
  }

  /** Publishes the owner's visibility for cases where an update occurs while closed. */
  function requestVisibility(next: boolean) {
    visible = next;
  }

  /** Commits the hidden-tab label and any new host in one update. */
  function update() {
    const label = 'Updated hidden tab';
    if (profile === 'added') {
      const item = items.at(-1);
      if (item) item.label = label;
    }
    else {
      items = makeItems(label);
    }
    updated = true;
    if (profile === 'opening') visible = true;
  }

  /** Keeps the selected key observable after keyboard activation. */
  function select(key: string) {
    selected = key;
    if (controlled) visible = false;
  }
</script>

{#snippet wrapMenu(menu: Snippet)}
  <div>
    <input aria-label="More draft" value={initialDraft} />
    {@render menu()}
  </div>
{/snippet}

<section id="tabs-more-container-update-fixture">
  {#if profile !== 'replaced' || !updated}
    <div id="more-host-one" data-more-host data-more-target></div>
  {/if}
  <div style:margin="120px"
    style:width="275px">
    <button id="more-update" type="button" onclick={update}>Update tabs</button>
    {#if profile === 'closed' || profile === 'force'}
      <button id="more-close" type="button" onclick={() => requestVisibility(false)}>Close More</button>
      <button id="more-reopen" type="button" onclick={() => requestVisibility(true)}>Reopen More</button>
    {/if}
    <output id="more-lookup">{lookedUp}</output>
    <output id="more-selected">{selected}</output>
    <ConfigProvider {theme} getPopupContainer={mode === 'provider' ? lookup : undefined}>
      <Tabs {...root} {items} {more} onChange={select} />
    </ConfigProvider>
  </div>
  {#if !late || updated}
    <div id="more-host-two" data-more-host data-more-target={late ? 'mounted' : undefined}></div>
  {/if}
</section>
