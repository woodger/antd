<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Form } from '@woodger/antd';

  let { scope, children }: { scope: string; children?: Snippet } = $props();
  const state = Form.Item.useStatus();
</script>

<div>
  {@render children?.()}
  <output data-form-status-read={scope} data-form-rich-errors={state.errorMessages?.length}
    data-form-rich-warnings={state.warningMessages?.length}>{JSON.stringify({
    status: state.status ?? null, errors: state.errors, warnings: state.warnings
  })}</output>
</div>
