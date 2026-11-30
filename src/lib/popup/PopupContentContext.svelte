<script lang="ts">
  // The popup owns its controls while retaining the enclosing Form model and provider defaults.
  import type { Snippet } from 'svelte';
  import { provideFormField } from '../form/form-context';
  import { isolateFormItemStyle } from '../form/form-item-status';
  import { provideCompact } from '../space/space-compact-context';

  let { children }: { children: Snippet; } = $props();
  provideCompact(null);
  provideFormField(undefined);
  isolateFormItemStyle();
</script>

{@render children()}
