<script lang="ts">
  import { ConfigProvider, Slider } from '@woodger/antd';
  import reference from '../../reference/ant-design-slider-start-point-reference.json';

  const id = new URLSearchParams(window.location.search).get('profile');
  const sample = reference.cases.find(({ profile }) => profile.id === id);
  if (!sample) throw new Error('Missing Slider startPoint profile');

  const { profile } = sample;
  const orientation: 'horizontal' | 'vertical' = profile.vertical ? 'vertical' : 'horizontal';
  const styles = { tracks: { borderRadius: 7 }, track: profile.override ? { width: '24%' } : {} };
  const marks = { '-50': '-50', 0: '0', 40: '40', 80: '80' };
  const common = {
    min: -100, max: 100, step: 10, dots: true, marks, orientation, name: 'reading',
    reverse: profile.reverse, included: profile.included, track: profile.track, styles,
    style: profile.vertical ? { height: 200 } : { width: 400 }
  };
  let startPoint = $state<number | undefined>(profile.startPoint);
  let events = $state<[string, number | number[]][]>([]);

  /** Records the public value request independently from the drawing of the track. */
  function change(value: number | number[]) {
    events.push(['change', value]);
  }

  /** Records the completion of the input gesture. */
  function complete(value: number | number[]) {
    events.push(['complete', value]);
  }
</script>

<section id="slider-start-point-fixture" style="margin:60px">
  <ConfigProvider direction={profile.rtl ? 'rtl' : 'ltr'} theme={{ token: { motion: false } }}>
    {#if Array.isArray(profile.value)}
      <Slider {...common} range={true} defaultValue={profile.value} {startPoint}
        tooltip={false} onChange={change} onChangeComplete={complete} />
    {:else}
      <Slider {...common} defaultValue={profile.value} {startPoint}
        tooltip={false} onChange={change} onChangeComplete={complete} />
    {/if}
  </ConfigProvider>
  <output data-testid="track-origin-events">{JSON.stringify(events)}</output>
</section>
{#if profile.live}
  <button type="button" data-testid="move-origin" onclick={() => { startPoint = -30; }}>
    Move track origin
  </button>
  <button type="button" data-testid="reset-origin" onclick={() => { startPoint = undefined; }}>
    Reset track origin
  </button>
{/if}
