<script lang="ts">
  import { ConfigProvider, Drawer, type DrawerProps } from '@woodger/antd';
  import reference from './ant-design-drawer-css-object-reference.json';

  const { classes, phases, provider } = reference.settings;
  let phase = $state(0);
  const options = $derived(phases[phase]);
  const styles = $derived<DrawerProps['styles']>(() => ({
    ...options.styles,
    section: { ...options.styles.section, '--probe-phase': String(phase) }
  }));
</script>

<button type="button" id="probe-update" disabled={phase >= phases.length - 1}
  onclick={() => phase += 1}>
  Update
</button>
<ConfigProvider drawer={provider} theme={{ token: { motion: false } }}>
  <Drawer open resizable getContainer={false} title="CSS object probe" extra="Extra" footer="Footer"
    classNames={classes}
    {styles}
    style={{ '--probe-shell-style': 'shell', '--probe-root-order': 'style' }}
    rootStyle={{ ...options.rootStyle, '--probe-root-order': 'rootStyle' }}>
    <input aria-label="Draft" value="Seed" />
  </Drawer>
</ConfigProvider>
