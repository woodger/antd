<script lang="ts">
  import { ConfigProvider, QRCode } from '@woodger/antd';
  import source from './ant-design-qr-code-css-object-reference.json';

  const { settings } = source;
  const qrcode = { ...settings.provider, styles: () => settings.provider.styles };
  const theme = { token: { motion: false } };
  const classNames = { root: 'probe-root', cover: 'probe-cover' };
  let phase = $state(0);
  let events = $state<string[]>([]);
  let styles = $derived(settings.phases[phase]);
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {qrcode} {theme}>
  {#each settings.profiles as { name, type, status, size } (name)}
    <section id={'probe-' + name} style="width:400px;
      margin:24px">
      <QRCode value={settings.value} type={type === 'svg' ? 'svg' : 'canvas'}
        status={status === 'expired' ? 'expired' : 'scanned'} {size}
        {classNames} style={styles.direct} styles={() => styles.slots}
        onRefresh={() => events.push(name + ':refresh')} />
    </section>
  {/each}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
