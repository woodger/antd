<script lang="ts">
  import '../style/base.css';
  import './skeleton.css';
  import SkeletonElement from './SkeletonElement.svelte';
  import type { SkeletonNodeProps } from './skeleton.types';

  let props: SkeletonNodeProps = $props();
</script>

<SkeletonElement kind="node" {...props} />
