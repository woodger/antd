<script lang="ts">
  import { ConfigProvider, Transfer, type TransferProps } from '@woodger/antd';
  import type { transferSectionRecords } from '../transfer/transfer-section-renderers-driver';

  let { transfer }: { transfer: TransferProps<typeof transferSectionRecords[number]>; } = $props();
</script>

<ConfigProvider direction="rtl"><Transfer {...transfer} /></ConfigProvider>
