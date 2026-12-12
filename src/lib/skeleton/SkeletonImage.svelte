<script lang="ts">
  import '../style/base.css';
  import './skeleton.css';
  import SkeletonElement from './SkeletonElement.svelte';
  import type { SkeletonImageProps } from './skeleton.types';

  let props: SkeletonImageProps = $props();
</script>

<SkeletonElement kind="image" {...props} />
