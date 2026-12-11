<script lang="ts">
  import { ConfigProvider, Tour } from '@woodger/antd';

  const profile = new URLSearchParams(globalThis.location?.search).get('profile');
  const theme = { token: { motion: false } };
  // Set the value property on mount, matching the published JSX editor's initial caret.
  const initialDraft = 'Initial draft';
  let revision = $state(0);
  let current = $state(0);
  let open = $state(true);
  let mountedHost = $state(false);
  const getPopupContainer = $derived.by(() => {
    void revision;
    return lookup.bind(null);
  });

  /** Resolves the mask and placeholder together, and the panel by its placeholder argument. */
  function lookup(placeholder?: HTMLElement) {
    const doc = placeholder?.ownerDocument ?? document;
    const marker = placeholder ? 'data-tour-panel-host' : 'data-tour-layer-host';

    return doc.querySelector<HTMLElement>(`[${marker}]`) ?? doc.body;
  }

  /** Keeps the highlighted element stable when the current step changes. */
  function target() {
    return document.getElementById('tour-update-target');
  }

  /** Adds a host and changes the current step in the same update for the late-host case. */
  function nextStep() {
    mountedHost = true;
    current = 1;
  }
</script>

{#snippet draft()}
  <input aria-label="Tour draft" value={initialDraft} />
{/snippet}

<section id="tour-container-update-fixture">
  {#if profile !== 'late-host'}
    <div id="tour-host-two" data-tour-host></div>
  {:else if mountedHost}
    <div id="tour-host-two" data-tour-host data-tour-layer-host data-tour-panel-host></div>
  {/if}
  <div id="tour-host-one" data-tour-host data-tour-layer-host data-tour-panel-host></div>
  <div style="margin:120px">
    <button id="tour-update-target" type="button">Target</button>
    <button id="tour-update-getter" type="button" onclick={() => revision++}>Renew getter</button>
    <button id="tour-update-step" type="button" onclick={nextStep}>Next step</button>
    <button id="tour-update-close" type="button" onclick={() => open = false}>Close Tour</button>

    <ConfigProvider {theme}>
      <Tour {open} {current} {getPopupContainer} steps={[
        { title: 'First step', description: draft, target },
        { title: 'Second step', description: draft, target }
      ]} />
    </ConfigProvider>
  </div>
</section>
