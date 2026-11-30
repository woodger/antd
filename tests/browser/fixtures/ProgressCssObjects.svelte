<script lang="ts">
  import { ConfigProvider, Progress, type ProgressProps } from '@woodger/antd';
  import source from './ant-design-progress-css-object-reference.json';

  const { settings } = source;
  const provider = { ...settings.provider, styles: () => settings.provider.styles };
  const theme = { token: { motion: false } };
  let phase = $state(0);

  // JSON pairs need a tuple type at the public Progress boundary.
  function progressProps(profile: typeof settings.profiles[number]): ProgressProps {
    const { type, size, ...props } = profile.props;
    if (type === 'circle' || type === 'dashboard') {
      return { ...props, type, size: typeof size === 'number' ? size : undefined };
    }

    return { ...props, size: Array.isArray(size) ? [size[0], size[1]] : size };
  }

  // Line geometry and SVG geometry exercise different declaration clears.
  function progressStyles(name: string, type: ProgressProps['type']) {
    const { slots, line, circle } = settings.phases[phase];
    const detail = name === 'line' ? line : type && name !== 'mini' ? circle : {};

    return {
      ...slots,
      body: { ...slots.body, ...detail.body },
      rail: { ...slots.rail, ...detail.rail },
      track: { ...slots.track, ...detail.track }
    };
  }
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider progress={provider} {theme}>
  {#each settings.profiles as profile (profile.name)}
    {@const props = progressProps(profile)}
    <section id={'probe-' + profile.name} style="margin-block:12px">
      <Progress {...props} style={settings.phases[phase].direct}
        styles={() => progressStyles(profile.name, props.type)} classNames={{
          root: 'probe-root',
          body: 'probe-body',
          rail: 'probe-rail',
          track: 'probe-track',
          indicator: 'probe-indicator-' + profile.name
        }} />
    </section>
  {/each}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
</ConfigProvider>
