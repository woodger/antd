<script lang="ts">
  import PaginationIcon from './PaginationIcon.svelte';

  let { direction, prefix }: { direction: 'left' | 'right'; prefix: string } = $props();
</script>

<span class={`${prefix}-item-container`}>
  <PaginationIcon name={`double-${direction}`} class={`${prefix}-item-link-icon`} />
  <span class={`${prefix}-item-ellipsis`}><PaginationIcon name="ellipsis" /></span>
</span>
