<script lang="ts">
  import { Carousel, ConfigProvider } from '@woodger/antd';
  import source from './ant-design-carousel-css-object-reference.json';

  const { settings } = source;
  const carousel = { style: settings.providerStyle };
  const responsive = settings.responsive.map(({ breakpoint }) => ({
    breakpoint,
    settings: 'unslick' as const
  }));
  const theme = { token: { motion: false } };
  let phase = $state(0);
  let styles = $derived(settings.phases[phase]);
  let events = $state<string[]>([]);
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {carousel} {theme}>
  {#each settings.profiles as profile (profile.name)}
    {@const items = profile.children.map(label => ({
      children: label,
      class: 'probe-slide',
      style: styles.child
    }))}
    <section id={'probe-' + profile.name} style="width:440px;
      margin-block:12px">
      <Carousel {items} arrows={profile.name === 'normal'} dots speed={0} infinite={false}
        responsive={profile.name === 'regular' ? responsive : undefined}
        rootClassName="probe-outer" class="probe-slider" style={styles.direct}
        beforeChange={(previous, next) => {
          if (profile.name === 'normal' && previous !== next) {
            events.push('before:' + previous + ':' + next);
          }
        }}
        afterChange={next => {
          if (profile.name === 'normal' && next !== 0) {
            events.push('after:' + next);
          }
        }} />
    </section>
  {/each}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
