<script lang="ts">
  import { Grid } from '@woodger/antd';

  let { label }: { label: string } = $props();
  const screens = Grid.useBreakpoint();
  const md = $derived(screens.md === undefined ? 'pending' : String(screens.md));
</script>

<output aria-label={label} data-md={md}>{JSON.stringify(screens)}</output>
