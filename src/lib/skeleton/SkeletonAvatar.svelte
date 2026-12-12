<script lang="ts">
  import '../vendor/skeleton.css';
  import SkeletonElement from './SkeletonElement.svelte';
  import type { SkeletonAvatarProps } from './skeleton.types';

  let { shape = 'circle', ...props }: SkeletonAvatarProps = $props();
</script>

<SkeletonElement kind="avatar" {shape} {...props} />
