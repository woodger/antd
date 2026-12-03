<script lang="ts">
  import { ConfigProvider, Steps } from '@woodger/antd';
  const theme = { token: { motion: false } };
</script>

{#snippet draft()}<input data-step-tooltip-draft aria-label="Inline draft" value="initial draft" />{/snippet}

<ConfigProvider {theme}>
  <Steps type="inline" responsive={false} items={[{ title: 'Inline stage', content: draft }]} />
  <button type="button" style="margin-top: 160px">Outside step</button>
</ConfigProvider>
