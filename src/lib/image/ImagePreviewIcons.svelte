<script module lang="ts">
  // Shares the standard artwork between Image semantic resolvers and the preview controls.
  import CloseOutlined from '../icon/CloseOutlined.svelte';
  import OutlinedIcon from '../icon/OutlinedIcon.svelte';
  import ImagePreviewIcon from './ImagePreviewIcon.svelte';

  export const defaultImagePreviewIcons = {
    rotateLeft, rotateRight, zoomIn, zoomOut, close, prev, next, flipX, flipY
  } as const;
</script>

{#snippet rotateLeft()}<ImagePreviewIcon name="rotate-left" />{/snippet}
{#snippet rotateRight()}<ImagePreviewIcon name="rotate-right" />{/snippet}
{#snippet zoomIn()}<ImagePreviewIcon name="zoom-in" />{/snippet}
{#snippet zoomOut()}<ImagePreviewIcon name="zoom-out" />{/snippet}
{#snippet close()}<CloseOutlined />{/snippet}
{#snippet prev()}<OutlinedIcon name="left" />{/snippet}
{#snippet next()}<OutlinedIcon name="right" />{/snippet}
{#snippet flipX()}<ImagePreviewIcon name="swap" />{/snippet}
{#snippet flipY()}<ImagePreviewIcon name="swap" vertical />{/snippet}
