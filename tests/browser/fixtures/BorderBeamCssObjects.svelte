<script lang="ts">
  import { BorderBeam, ConfigProvider, type BorderBeamConfig } from '@woodger/antd';
  import source from './ant-design-border-beam-css-object-reference.json' with { type: 'json' };

  const { settings } = source;
  const borderBeam: BorderBeamConfig = settings.provider;
  const theme = { token: { motion: false } };
  let target = $state<HTMLDivElement>();
  let phase = $state(0);
  let style = $state({ ...settings.initial });
  let authoredStyle = $derived(phase === 2 ? undefined : style);
  let size = $derived(settings.sizes[phase].size);
  let duration = $derived(settings.sizes[phase].duration);

  /** The first update mutates the current style, so the prop reference stays stable. */
  function advance() {
    phase += 1;
    if (phase === 1) Object.assign(style, settings.cleared);
  }
</script>

<button id="probe-update" type="button" onclick={advance}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {borderBeam} {theme}>
  <BorderBeam {target} count={settings.count} class="probe-beam" style={authoredStyle}
    {size} {duration}>
    <div class="probe-host" bind:this={target}
      style:position="relative"
      style:border="2px solid rgb(30, 40, 50)">
      <input aria-label="Beam draft" />
    </div>
  </BorderBeam>
</ConfigProvider>
