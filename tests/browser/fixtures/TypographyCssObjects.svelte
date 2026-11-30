<script lang="ts">
  import { ConfigProvider, Typography, type TypographyConfig } from '@woodger/antd';
  import source from './ant-design-typography-css-object-reference.json';

  const { profiles, provider, phases, content } = source.settings;
  const theme = { token: { motion: false } };
  const typography: TypographyConfig = {
    style: provider.style,
    styles: ({ props }) => props.direction === 'rtl' ? provider.slots : {}
  };
  const textArea = { style: provider.textArea };
  const classNames = { actions: 'probe-operations', action: 'probe-action' };
  const localStyles: NonNullable<TypographyConfig['styles']> = ({ props }) =>
    props.style ? phases[phase].slots : {};
  let phase = $state(0);
  let current = $derived(phases[phase]);
  let editing = $state(true);
  let events = $state<string[]>([]);
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider direction="rtl" {theme} {typography} {textArea}>
  {#each profiles as profile (profile)}
    {@const props = {
      classNames: { ...classNames, root: 'probe-' + profile },
      styles: localStyles,
      style: { ...(profile === 'clamp' ? { width: 215 } : {}), ...current.direct },
      children: profile === 'clamp' ? content : profile
    }}
    {#if profile === 'article'}<Typography {...props} />
    {:else if profile === 'text'}<Typography.Text {...props} />
    {:else if profile === 'link'}<Typography.Link {...props} href="#probe-link" />
    {:else if profile === 'title'}<Typography.Title {...props} />
    {:else if profile === 'actions'}
      <Typography.Paragraph {...props} editable={{ tooltip: false }} copyable={{ tooltips: false }} />
    {:else if profile === 'clamp'}<Typography.Paragraph {...props} ellipsis={{ rows: 2 }} />
    {:else}
      <Typography.Paragraph {...props} editable={{
        editing, text: 'Original', autoSize: false,
        onChange: value => { events.push('save:' + value); },
        onCancel: () => {
          events.push('cancel');
          editing = false;
        }
      }} />
    {/if}
  {/each}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
