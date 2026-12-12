<script lang="ts">
  import { ConfigProvider, BadgeRibbon, type BadgeRibbonContent } from '@woodger/antd';
  import reference from './ant-design-badge-ribbon-content-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  const { labels, emphasis, owner, details } = reference.settings;
  let profile = $derived(reference.settings.profiles.find(profile => profile.id === id)
    ?? reference.settings.profiles[0]);
  let direction = $derived<'ltr' | 'rtl'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  let placement = $derived<'start' | 'end'>(profile.placement === 'start' ? 'start' : 'end');
  const theme = { token: { motion: false } };
  const classNames = { content: 'probe-caption', indicator: 'probe-indicator' };
  const styles = { content: { outlineOffset: 2 }, indicator: { top: 10 } };
  let phase = $state(0);
  let events = $state(0);
  let caption = $derived<BadgeRibbonContent>([labels[phase], [false, captionNode, [' ', null, 0]]]);
  let children = $derived<BadgeRibbonContent>([ownerNode, [false, null, detailsNode]]);
</script>

{#snippet ownerNode()}
  <button type="button" data-probe-owner onclick={() => { events += 1; }}>{owner[phase]}0</button>
{/snippet}
{#snippet detailsNode()}<em data-probe-details>{details[phase]}</em>{/snippet}
{#snippet captionNode()}<b data-probe-caption>{emphasis[phase]}</b>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change ribbon</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme} {direction}>
  <div
    style:margin="100px"
    style:width="260px"
  >
    <BadgeRibbon rootClassName="probe-wrapper" prefixCls={profile.prefix} {placement}
      text={caption} {children} {classNames} {styles} />
  </div>
</ConfigProvider>
<output id="probe-events">{events}</output>
