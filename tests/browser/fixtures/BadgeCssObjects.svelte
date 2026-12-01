<script lang="ts">
  import { Badge, BadgeRibbon, ConfigProvider, type BadgeCountContext } from '@woodger/antd';
  import source from './ant-design-badge-css-object-reference.json';

  let phase = $state(0);
  let styles = $derived(source.settings.phases[phase]);
  const { badge, ribbon, colors } = source.settings;
</script>

{#snippet count(info: BadgeCountContext)}
  <span class={['probe-custom', info.class]} style={info.style}>Custom badge</span>
{/snippet}

<button type="button" id="probe-update" onclick={() => phase += 1}>Update styles</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider badge={{ ...badge, styles: () => badge.styles }}
  ribbon={{ ...ribbon, styles: () => ribbon.styles }} theme={{ token: { motion: false } }}>
  <Badge count={8} color={colors.badge} offset={[8, 5]} class="probe-badge"
    classNames={{ indicator: 'probe-badge-indicator' }} style={styles.badgeRoot}
    styles={() => ({ indicator: styles.indicator })}>
    <span>Items</span>
  </Badge>
  <Badge status="success" count={null} text="Available" class="probe-status"
    classNames={{ indicator: 'probe-status-indicator' }} styles={{ root: styles.statusRoot }} />
  <Badge {count} offset={['10px', '2em']} style={styles.custom} />
  <BadgeRibbon color={colors.ribbon} text="Ribbon" style={styles.ribbon}
    classNames={{ root: 'probe-ribbon-root', indicator: 'probe-ribbon-indicator',
      content: 'probe-ribbon-content' }}
    styles={() => styles.ribbonSlots}>
    <input id="probe-editor" aria-label="Draft" value="Seed" />
  </BadgeRibbon>
</ConfigProvider>
