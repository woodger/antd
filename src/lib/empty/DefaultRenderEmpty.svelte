<script lang="ts">
  import type { RenderEmptyComponent } from '../types';
  import { useConfig } from '../config-provider/config-context';
  import Empty from './Empty.svelte';

  let { componentName }: { componentName?: RenderEmptyComponent; } = $props();
  const config = useConfig();
  const simple = $derived(componentName !== undefined);
  const compactClass = $derived(simple && componentName !== 'Table'
    ? `${config.getPrefixCls('empty')}-small` : undefined);
</script>

{#if componentName !== 'Table.filter'}<Empty
  image={simple ? 'simple' : 'default'} class={compactClass}
/>{/if}
