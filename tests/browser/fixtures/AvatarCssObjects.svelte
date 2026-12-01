<script lang="ts">
  import { Avatar, AvatarGroup, ConfigProvider, type AvatarGroupMax } from '@woodger/antd';
  import source from './ant-design-avatar-css-object-reference.json';

  let phase = $state(0);
  let styles = $derived(source.settings.phases[phase]);
  let max = $derived<AvatarGroupMax>({
    count: 1,
    style: styles.overflow,
    popover: {
      open: true, trigger: 'click', placement: 'bottom', popupClass: 'probe-popup',
      getPopupContainer: getPortal
    }
  });

  function getPortal() {
    const portal = document.getElementById('probe-portal');
    if (!portal) {
      throw new Error('Missing Avatar overflow portal');
    }
    return portal;
  }
</script>

<button type="button" id="probe-update" onclick={() => phase += 1}>Update styles</button>
<output id="probe-phase">{phase}</output>
<div id="probe-portal"></div>
<ConfigProvider avatar={source.settings.provider} theme={{ token: { motion: false } }}>
  <Avatar class="probe-avatar" src={source.settings.src} size={36} style={styles.avatar} />
  <AvatarGroup class="probe-group" size={28} style={styles.group} {max}
    items={[
      { key: 'visible', label: 'Visible', text: 'Visible', class: 'probe-member', style: styles.member },
      { key: 'hidden', label: 'Hidden', text: 'Hidden', class: 'probe-hidden', style: styles.hidden }
    ]} />
  <input id="probe-editor" aria-label="Draft" value="Seed" />
</ConfigProvider>
