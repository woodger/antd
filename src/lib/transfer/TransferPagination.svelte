<script lang="ts">
  // Transfer owns both page values. The shared editor keeps its draft until a page change.
  import Pagination from '../pagination/Pagination.svelte';
  import { provideEmbeddedPagination } from '../pagination/pagination-context';

  let { current, pageSize, ...options }: {
    current: number;
    pageSize: number;
    total: number;
    simple: boolean;
    showSizeChanger: boolean;
    showLessItems: boolean;
    disabled: boolean;
    onChange: (page: number, size: number) => void;
    class?: string;
  } = $props();

  provideEmbeddedPagination();

  // Only the section's onChange can accept a new page or size.
  function keepSectionValue() {}
</script>

<Pagination
  {...options}
  size="small"
  bind:current={() => current, keepSectionValue}
  bind:pageSize={() => pageSize, keepSectionValue}
/>
