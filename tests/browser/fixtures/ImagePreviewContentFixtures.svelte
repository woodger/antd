<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Image, enUS, ImagePreviewGroup, type ImagePreviewConfig
  } from '@woodger/antd';

  let { initialCover = 'default' }: { initialCover?: keyof typeof covers; } = $props();
  const src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="48"/%3E';
  let open = $state(false);
  let group = $state(false);
  const events = $state<boolean[]>([]);
  let coverMode = $state(untrack(() => initialCover));
  let closeMode = $state<keyof typeof closeIcons>('default');
  const coverLabel = ['Open ', [accent, false, 0]] as const;
  const closeLabel = ['Close ', [dismiss, false, 0]] as const;
  const covers = {
    default: undefined,
    text: 'View',
    zero: 0,
    nested: coverLabel,
    empty: '',
    emptyList: [],
    hide: false,
    configured: { coverNode: coverLabel, placement: 'top' }
  } satisfies Record<string, ImagePreviewConfig['cover']>;
  const closeIcons = {
    default: undefined,
    text: 'Dismiss',
    nested: closeLabel,
    empty: '',
    zero: 0,
    true: true,
    emptyList: [],
    false: false,
    inherited: undefined,
    override: 'Local close',
    null: null,
    nullWithProvider: null
  } satisfies Record<string, ImagePreviewConfig['closeIcon']>;
  const image = $derived(['inherited', 'override', 'nullWithProvider'].includes(closeMode)
    ? { preview: { closeIcon: closeLabel } } : undefined);
  const preview = $derived({ open, closeIcon: closeIcons[closeMode], onOpenChange: changeOpen });
  const cover = $derived(covers[coverMode]);

  /** Accepts preview visibility changes and records them in delivery order. */
  function changeOpen(next: boolean) {
    open = next;
    events.push(next);
  }
</script>

{#snippet accent()}<strong data-cover="label">photo</strong>{/snippet}
{#snippet dismiss()}<strong data-close="label">photo</strong>{/snippet}

<section id="image-preview-content-fixture">
  <label>Image cover content<select bind:value={coverMode}>
    {#each Object.keys(covers) as value}<option {value}>{value}</option>{/each}
  </select></label>
  <label>Image close content<select id="image-close-content" bind:value={closeMode}>
    {#each Object.keys(closeIcons) as value}<option {value}>{value}</option>{/each}
  </select></label>
  <label><input type="checkbox" bind:checked={group} /> Grouped image</label>
  <output data-image-content-events hidden>{events.join(',')}</output>
  <ConfigProvider {image} locale={enUS} theme={{ token: { motion: false } }}>
    {#if group}
      <ImagePreviewGroup {preview}>
        <Image {src} alt="Photo" width={96} height={64} preview={{ cover }} />
      </ImagePreviewGroup>
    {:else}
      <Image {src} alt="Photo" width={96} height={64} preview={{ ...preview, cover }} />
    {/if}
  </ConfigProvider>
</section>
