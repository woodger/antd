<script lang="ts">
  import { ConfigProvider, QRCode, type QRCodeStatusRenderer, type QRStatus } from '@woodger/antd';
  import { qrStatuses, qrStatusLocale, type QRDrawingType } from '../qr-code/qrcode-computed-status-driver';

  let { type }: { type: QRDrawingType; } = $props();
  let status = $state<QRStatus>('expired');
  let revised = $state(false);
  let events = $state<string[]>([]);
  const labels = $derived(revised ? qrStatusLocale.updated : qrStatusLocale.initial);
  const onRefresh = $derived(revised ? revisedRefresh : initialRefresh);
  const statusRender: QRCodeStatusRenderer = {
    /** Produces a cover from the actual props available to the renderer. */
    render(info) {
      if (info.status === 'loading') return 0;
      if (info.status === 'scanned') return null;
      if (info.onRefresh !== onRefresh) throw new Error('Unexpected QRCode refresh callback');

      return [info.locale.expired, ' / ', [0, false, null, action]];
    }
  };

  /** Records use of the original owner callback. */
  function initialRefresh() {
    events.push('initial');
    status = 'active';
  }

  /** Records use of the updated owner callback. */
  function revisedRefresh() {
    events.push('renewed');
    status = 'active';
  }
</script>

{#snippet action()}
  <button type="button" onclick={onRefresh}>{labels.refresh}</button>
{/snippet}

<select aria-label="Computed QR status" bind:value={status}>
  {#each qrStatuses as status (status)}<option value={status}>{status}</option>{/each}
</select>
<button type="button" onclick={() => { revised = true; }}>Update QR copy and action</button>
<ConfigProvider locale={{ qrcode: labels }} theme={{ token: { motion: false } }}>
  <QRCode id="computed-qr" value="source-code" {type} {status} {statusRender} {onRefresh}
    onclick={() => events.push('root')} />
</ConfigProvider>
<output id="computed-qr-events">{JSON.stringify(events)}</output>
