<script lang="ts">
  import { Anchor, ConfigProvider, type AnchorContent, type AnchorItem, type AnchorProps }
    from '@woodger/antd';

  let { direction }: { direction: 'vertical' | 'horizontal'; } = $props();
  let phase = $state(0);
  let events = $state<string[]>([]);
  let writingDirection = $derived<'ltr' | 'rtl'>(direction === 'horizontal' ? 'rtl' : 'ltr');
  const teamTitle: AnchorContent = ['Team ', [heading, [' ', false, null, 0]]];
  const updatedTitle: AnchorContent = ['Summary ', [undefined, 0]];
  let items: readonly AnchorItem[] = $derived([
    {
      key: 'team', href: '#team', title: teamTitle,
      children: [{ key: 'notes', href: '#notes', title: ['Notes ', [true, 0]] }]
    },
    { key: 'summary', href: '#summary', title: phase ? updatedTitle : 'Overview' },
    { key: 'empty', href: '#empty', title: [true, [false, null]] }
  ]);

  const onClick: AnchorProps['onClick'] = (event, { href, title }) => {
    events = [...events, `click:${href}:${title === teamTitle}:${event.defaultPrevented}`];
  };

  function onChange(href: string) {
    if (href) {
      events = [...events, `change:${href}`];
    }
  }
</script>

{#snippet heading()}<strong data-anchor-heading>{phase ? 'Second' : 'First'}</strong>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change headings</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider direction={writingDirection}>
  <Anchor affix={false} replace id="probe-anchor" {direction} {items} {onClick} {onChange} />
</ConfigProvider>
<output id="probe-events">{events.join(',')}</output>
