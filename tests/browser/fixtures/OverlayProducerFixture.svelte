<script lang="ts">
  import {
    AvatarGroup, ConfigProvider, Popover, Tooltip, TypographyParagraph, type RenderEmptyContent
  } from '@woodger/antd';
  import {
    overlayDraftLabel, type OverlayProducerProfile, type OverlayProducerSlot
  } from '../popup/overlay-producer-driver';

  let { profile, onProduce, onSnippet }: {
    profile: OverlayProducerProfile | 'avatar' | 'typography' | 'tooltip-zero';
    onProduce?: (phase: number, slot: OverlayProducerSlot) => void;
    onSnippet?: () => void;
  } = $props();
  let phase = $state(0);
  let open = $state(false);
  let requests = $state<boolean[]>([]);
  const labels = ['Initial', 'Changed', 'Hidden'];
  const theme = { token: { motion: false } };
  const avatars = [
    { key: 'first', label: 'First', text: 'A' },
    { key: 'second', label: 'Second', text: 'B' }
  ];

  /** Produces a different value while keeping the descriptor and the authored nodes stable. */
  function producer(slot: OverlayProducerSlot) {
    return {
      /** Records the data read and returns the current payload without mounting its Snippets. */
      render(): RenderEmptyContent {
        onProduce?.(phase, slot);
        if (phase === 4) return slot === 'content' ? false : undefined;
        if (phase === 3) return slot === 'content' ? true : 0;
        const label = labels[phase];
        return slot === 'content' ? [label, ' body ', [detail, 0, editor]]
          : [label, ' heading ', [heading, 0]];
      }
    };
  }

  const title = producer('title');
  const overlay = producer('overlay');
  const content = producer('content');
  const avatarContent = {
    /** Exercises the overflow popup's deferred Snippet outside the data production phase. */
    render() {
      onProduce?.(phase, 'content');
      return avatarBody;
    }
  };

  /** Applies the same controlled open request to either widget. */
  function request(next: boolean) {
    open = next;
    requests.push(next);
  }
</script>

{#snippet heading()}<b data-produced="heading">*</b>{/snippet}
{#snippet detail()}<em data-produced="detail">+</em>{/snippet}
{#snippet editor()}<input aria-label={overlayDraftLabel} value="Initial draft" />{/snippet}
{#snippet trigger()}<button type="button">Open renderer panel</button>{/snippet}
{#snippet avatarBody()}{onSnippet?.()}<span data-produced="avatar">Avatar renderer</span>{/snippet}

<section id="overlay-producer-fixture" style:padding="210px">
  <div data-producer-phase={phase}></div>
  <button onclick={() => phase++} type="button">Next renderer value</button>
  <ConfigProvider {theme}>
    {#if profile === 'avatar'}
      <AvatarGroup items={avatars} max={{ count: 1, popover: { content: avatarContent } }} />
    {:else if profile === 'typography'}
      <TypographyParagraph id="renderer-paragraph" style="width: 120px" tabindex={0} ellipsis={{ tooltip: {
        title, trigger: 'click'
      } }}>
        This paragraph needs a computed tooltip when its text is truncated.
      </TypographyParagraph>
    {:else if profile === 'tooltip-zero'}
      <Tooltip title={0} {overlay} children={trigger} />
    {:else if profile.family === 'popover'}
      <Popover {title} {content} {open} onOpenChange={request} trigger="click" fresh={profile.fresh}
        children={trigger} />
    {:else}
      <Tooltip title={profile.source === 'title' ? title : 'Fallback'}
        overlay={profile.source === 'overlay' ? overlay : undefined} {open} onOpenChange={request}
        trigger="click" fresh={profile.fresh} children={trigger} />
    {/if}
  </ConfigProvider>
  <output id="overlay-producer-events" hidden>{JSON.stringify(requests)}</output>
</section>
