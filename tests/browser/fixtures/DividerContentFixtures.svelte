<script lang="ts">
  import { ConfigProvider, Divider, type RenderEmptyContent } from '@woodger/antd';
  import reference from './ant-design-divider-content-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  let profile = $derived(reference.settings.profiles.find(profile => profile.id === id)
    ?? reference.settings.profiles[0]);
  let direction = $derived<'rtl' | 'ltr'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  let orientation = $derived<'vertical' | 'horizontal'>(
    profile.orientation === 'vertical' ? 'vertical' : 'horizontal'
  );
  let placement = $derived<'start' | 'right' | 'end'>(
    profile.titlePlacement === 'right' ? 'right' : profile.titlePlacement === 'end' ? 'end' : 'start'
  );
  const classNames = { rail: 'probe-rail', content: 'probe-content' };
  const styles = { rail: { borderTopWidth: 3 }, content: { paddingInlineStart: 7 } };
  let phase = $state(0);
  let rich = $derived<RenderEmptyContent>([
    phase === 1 ? 'Build ' : 'Release ', [false, title, [' ', null, 0]]
  ]);
  let labels = $derived<Record<string, RenderEmptyContent>>({
    rich, edited: rich, empty: [], true: true, false: false, zero: [0], none: ''
  });
</script>

{#snippet title()}<b data-divider-title>{phase === 1 ? 'ready' : 'beta'}</b>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change divider</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction}>
  <input id="probe-editor" aria-label="Draft" value="Draft" />
  <Divider class="probe-divider" prefixCls={profile.prefix} {orientation} titlePlacement={placement}
    {classNames} {styles} children={labels[reference.settings.sequence[phase]]} />
</ConfigProvider>
