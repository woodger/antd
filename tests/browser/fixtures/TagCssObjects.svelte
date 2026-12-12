<script lang="ts">
  import { ConfigProvider, Tag, CheckableTag, CheckableTagGroup } from '@woodger/antd';
  import source from './ant-design-tag-css-object-reference.json';

  const { settings } = source;
  const tag = { ...settings.provider, styles: () => settings.provider.styles };
  const theme = { token: { motion: false } };
  const classNames = {
    root: 'probe-tag',
    icon: 'probe-icon',
    content: 'probe-content',
    close: 'probe-close'
  };
  const groupClassNames = { root: 'probe-group', item: 'probe-item' };
  let { initialPhase = 0 }: { initialPhase?: number; } = $props();
  let steps = $state(0);
  let phase = $derived(initialPhase + steps);
  let styles = $derived(settings.phases[phase]);
  let checked = $state(false);
  let events = $state<string[]>([]);
  let options = $derived([
    { value: 'a', label: 'Alpha', className: 'probe-option-a' },
    { value: 'b', label: 'Beta', className: 'probe-option-b', style: styles.option }
  ]);

  function keepTag(event: MouseEvent) {
    event.preventDefault();
    events.push('tag:close');
  }

  function changeFavorite(value: boolean) {
    checked = value;
    events.push('checkable:' + value);
  }
</script>

{#snippet icon()}<span aria-hidden="true">●</span>{/snippet}

<button id="probe-update" onclick={() => { steps += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {tag} {theme}>
  <Tag {classNames} color={settings.color} variant="outlined" {icon} closable
    styles={() => styles.slots} style={styles.direct}
    onClose={keepTag} onClick={() => events.push('tag:click')}>
    Dismissible tag
  </Tag>
  <Tag class="probe-no-icon" classNames={{ content: 'probe-content' }} styles={styles.slots}>
    Plain tag
  </Tag>
  <CheckableTag class="probe-checkable" {checked} style={styles.checkable}
    onChange={changeFavorite} onClick={() => events.push('checkable:click')}>
    Favorite
  </CheckableTag>
  <CheckableTagGroup classNames={groupClassNames} {options} defaultValue="a"
    styles={() => styles.group} style={styles.direct}
    onChange={value => events.push('group:' + value)} />
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
