<script lang="ts">
  import { ConfigProvider, Image, ImagePreviewGroup } from '@woodger/antd';
  import source from './ant-design-image-css-object-reference.json';

  const { settings } = source;
  const [firstImage] = settings.images;
  const { width, height, percent } = settings;
  const image = { ...settings.provider, styles: () => settings.provider.styles };
  const theme = { token: { motion: false } };
  const classNames = { root: 'probe-root', image: 'probe-image', cover: 'probe-cover' };
  const groupClasses = { popup: {
    root: 'probe-popup-root',
    mask: 'probe-popup-mask',
    body: 'probe-popup-body',
    footer: 'probe-popup-footer',
    actions: 'probe-popup-actions',
    close: 'probe-popup-close'
  } };
  let phase = $state(0);
  let styles = $derived(settings.phases[phase]);
  let events = $state<string[]>([]);
</script>

{#snippet cover()}<span>Preview</span>{/snippet}
{#snippet count(current: number, total: number)}
  <span class="probe-count">{current}/{total}</span>
{/snippet}

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {image} {theme}>
  <section id="probe-image">
    <Image src={firstImage} alt="Styled thumbnail" {width} {height} {classNames}
      style={styles.direct} styles={() => styles.image} preview={{ cover }} />
  </section>
  <Image src={firstImage} {width} {height} placeholder={{ progress: { percent } }}
    styles={styles.progress} style={styles.direct} />
  <section id="probe-group">
    <ImagePreviewGroup items={settings.images} classNames={groupClasses}
      styles={() => ({ popup: styles.popup })} preview={{
        motionName: '',
        onOpenChange: (open, info) => events.push('open:' + open + ':' + info.current),
        onChange: (next, previous) => events.push('change:' + next + ':' + previous),
        countRender: count
      }}>
      <Image src={firstImage} alt="Open group" />
    </ImagePreviewGroup>
  </section>
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
