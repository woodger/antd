<script lang="ts">
  import { useApp } from '@woodger/antd';
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet; } = $props();
  const { message } = useApp();

  function openNotice() {
    message.open({ content: 'Active notice', key: 'probe', duration: 0 });
  }
</script>

<button type="button" onclick={openNotice}>Open notice</button>
{@render children()}
