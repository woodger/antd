<script lang="ts">
  import { ConfigProvider, enUS, QRCode, type QRStatus, type StatusRenderInfo } from '@woodger/antd';
  import { qrcodeIconProfiles, qrcodeIconSize, qrcodeIconTheme, qrcodeIconValue }
    from '../qr-code/qrcode-icon-prefix-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = qrcodeIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? qrcodeIconProfiles[0];
  const prefixCls = profile.id === 'local' ? profile.component : undefined;
  const type = params?.get('type') === 'svg' ? 'svg' : 'canvas';
  const theme = params?.has('zero-runtime') ? { ...qrcodeIconTheme, zeroRuntime: true } : qrcodeIconTheme;
  let namespace = $state('glyph');
  let status = $state<QRStatus>('expired');
  let mode = $state<'main' | 'authored' | 'reset'>('main');
  let events = $state<string[]>([]);

  /** Reopens the expired cover with the chosen renderer or explicit default namespace. */
  function show(next: 'authored' | 'reset') {
    mode = next;
    status = 'expired';
  }

  /** Accepts the refresh from either renderer and exposes the unchanged drawing. */
  function refresh() {
    events = [...events, 'refresh'];
    status = 'active';
  }
</script>

{#snippet authored(info: StatusRenderInfo)}
  <button type="button" onclick={info.onRefresh}><span class="authored-refresh" data-qrcode-authored
    aria-hidden="true">↻</span>{info.status} {info.locale.refresh}</button>
{/snippet}

<main id="qrcode-icon-prefix-fixture" data-qrcode-icon-namespace={namespace}>
  <input aria-label="QR icon prefix" bind:value={namespace} />
  <output id="qr-icon-events">{JSON.stringify(events)}</output>
  <button type="button" onclick={() => show('authored')}>Show custom status</button>
  <button type="button" onclick={() => show('reset')}>Show default icon prefix</button>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} locale={enUS} csp={{ nonce: 'qrcode-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={mode === 'reset' ? 'anticon' : ''}>
      <QRCode {prefixCls} value={qrcodeIconValue} size={qrcodeIconSize} {type} {status}
        statusRender={mode === 'authored' ? authored : undefined} onRefresh={refresh}
        onclick={() => { events = [...events, 'root']; }} />
    </ConfigProvider>
  </ConfigProvider>
</main>
