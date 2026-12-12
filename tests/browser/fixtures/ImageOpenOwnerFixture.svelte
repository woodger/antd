<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Image, enUS, ImagePreviewGroup } from '@woodger/antd';
  import { imageOne, imageTwo } from './image-data';

  type PreviewEvent =
    | ['open', number, boolean, number | null]
    | ['click', number, string];

  const query = new URLSearchParams(globalThis.location?.search);
  const group = query.get('component') === 'group';
  const owner = query.get('owner');
  const theme = { token: { motion: false } };
  let open = $state(false);
  let mounted = $state(true);
  let revision = $state(0);
  let events = $state<PreviewEvent[]>([]);

  /** Binds both listeners to the same rendered revision of the thumbnail. */
  function createListeners(renderedRevision: number) {
    return {
      /** Updates the owner inside the open request, optionally before returning. */
      open(next: boolean, info?: { current: number }) {
        events.push(['open', renderedRevision, next, info?.current ?? null]);

        /** Models a controlled open update that can also remove the preview entirely. */
        function accept() {
          open = next;
          revision += 1;
          if (owner === 'remove') mounted = false;
        }

        if (owner === 'batched') accept();
        else flushSync(accept);
      },
      /** Records which callback handled the initiating pointer event. */
      click(event: MouseEvent) {
        events.push(['click', renderedRevision, event.type]);
      }
    };
  }
</script>

<section id="image-open-owner-fixture" data-revision={revision}>
  <ConfigProvider locale={enUS} {theme}>
    {#if mounted}
      {@const listeners = createListeners(revision)}
      {@const preview = { open, onOpenChange: listeners.open }}
      {#if group}
        <ImagePreviewGroup {preview}>
          <Image src={imageOne} alt="First photo" width={96} height={64} />
          <Image src={imageTwo} alt="Second photo" width={96} height={64}
            onClick={listeners.click} />
        </ImagePreviewGroup>
      {:else}
        <Image src={imageTwo} alt="Second photo" width={96} height={64}
          {preview} onClick={listeners.click} />
      {/if}
    {/if}
  </ConfigProvider>
  <output id="image-open-owner-events">{JSON.stringify(events)}</output>
  <button type="button" onclick={() => { open = true; }}>Open preview</button>
</section>
