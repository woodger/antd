<script lang="ts">
  import { ConfigProvider, Segmented, type SegmentedOption } from '@woodger/antd';
  import reference from './ant-design-segmented-content-reference.json' with { type: 'json' };

  let { profile }: { profile: string; } = $props();
  const { titles, emphasis, icons, choice, next } = reference.settings;
  const theme = { token: { motion: false } };
  const classNames = { icon: 'probe-icon' };
  const styles = { icon: { outlineOffset: 2, color: 'rgb(38, 82, 135)' } };
  let phase = $state(0);
  let events = $state<string[]>([]);
  let vertical = $derived(profile === 'vertical-rtl');
  let options = $derived<readonly SegmentedOption<string>[]>([
    { value: 'plain', label: 0 },
    { value: choice, label: [titles[phase], [null, detail, [false, ' ', 0]]] },
    { value: next, label: ['Open ', [null, 0]], icon: [graphic, [false, 0]] },
    { value: 'solo', label: false, icon: [solo, [0]], title: 'Icon choice' },
    { value: 'zero-icon', label: 0, icon: 0 },
    { value: 'true-icon', label: true, icon: true, title: 'Empty glyph' },
    { value: 'boolean', label: false, 'aria-label': 'Empty choice' },
    { value: 'disabled', label: ['Unavailable ', [false, 0]], disabled: true }
  ]);
</script>

{#snippet detail()}<b data-probe-label>{emphasis[phase]}</b>{/snippet}
{#snippet graphic()}<i data-probe-icon>{icons[phase]}</i>{/snippet}
{#snippet solo()}<i data-probe-icon>I</i>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change options</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme} direction={vertical ? 'rtl' : 'ltr'}>
  <form id="probe-form" style="margin: 100px">
    <Segmented {options} defaultValue="plain" orientation={vertical ? 'vertical' : 'horizontal'}
      rootClassName="probe-segmented" name="probe-choice" {classNames} {styles}
      onChange={value => { events.push(value); }} />
  </form>
</ConfigProvider>
<output id="probe-events">{JSON.stringify(events)}</output>
