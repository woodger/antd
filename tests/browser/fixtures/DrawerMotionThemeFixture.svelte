<script lang="ts">
  import { ConfigProvider, Drawer } from '@woodger/antd';
  import { drawerMotionTheme, type DrawerMotionThemeProfile } from '../drawer/drawer-motion-theme-driver';

  let { profile }: { profile: DrawerMotionThemeProfile } = $props();
  let motion = $state(false);
  let open = $state(false);
  let events = $state<boolean[]>([]);
  const theme = $derived(drawerMotionTheme(profile, motion));
</script>

<ConfigProvider prefixCls={profile === 'namespaced' ? 'studio' : undefined} {theme}>
  <button id="drawer-motion-show" type="button" onclick={() => { open = true; }}>Show Drawer</button>
  <button id="drawer-motion-hide" type="button" onclick={() => { open = false; }}>Hide Drawer</button>
  <button id="drawer-motion-toggle" type="button" onclick={() => { motion = !motion; }}>Toggle motion</button>
  <Drawer {open} destroyOnHidden title="Motion drawer"
    classNames={{ wrapper: 'drawer-motion-panel', mask: 'drawer-motion-mask' }}
    afterOpenChange={visible => { events.push(visible); }}>
    <p id="drawer-motion-content">Drawer body</p>
  </Drawer>
  <output id="drawer-motion-callbacks" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
