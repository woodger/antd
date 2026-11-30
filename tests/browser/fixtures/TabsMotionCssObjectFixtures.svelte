<script lang="ts">
  import { Tabs, type TabsItem, type TabsPaneMotion } from '@woodger/antd';
  import source from './ant-design-tabs-motion-css-object-reference.json' with { type: 'json' };

  const { settings, properties } = source;
  let activeKey = $state('alpha');
  let startStyle = $state<Record<string, string>>({});
  let trace = $state<Array<Array<string | boolean>>>([]);
  const items: TabsItem[] = [
    { key: 'alpha', label: 'Alpha', style: settings.itemStyle, children: alpha },
    { key: 'beta', label: 'Beta', style: settings.itemStyle, children: beta }
  ];
  const motion: TabsPaneMotion = {
    motionName: 'tabs-object-motion',
    motionAppear: false,
    motionLeave: false,
    eventProps: { style: settings.steady },
    onEnterPrepare(node) {
      trace.push(['prepare', node.classList.contains('tabs-object-motion-enter-prepare')]);
    },
    onEnterStart(node, event) {
      trace.push(['start', event === null,
        node.classList.contains('tabs-object-motion-enter-prepare')]);
      return settings.start;
    },
    onEnterActive(node, event) {
      trace.push(['active', event === null,
        node.classList.contains('tabs-object-motion-enter-start')]);
      const entries = properties.map(property => [property, node.style.getPropertyValue(property)]);
      startStyle = Object.fromEntries(entries.filter(([, value]) => value !== ''));
      return settings.active;
    },
    onEnterEnd(node, event) {
      if ('target' in event) trace.push(['end', event.type, event.target === node]);
    }
  };
</script>

{#snippet alpha()}Panel Alpha{/snippet}
{#snippet beta()}Panel Beta{/snippet}

<section id="tabs-motion-css-object-fixture">
  <Tabs id="motion-css-object" {items} bind:activeKey animated={{ tabPaneMotion: motion }}
    destroyOnHidden={false} styles={{ content: settings.contentStyle }} />
  <output hidden aria-label="Tabs CSS motion start">{JSON.stringify(startStyle)}</output>
  <output hidden aria-label="Tabs CSS motion trace">{JSON.stringify(trace)}</output>
</section>
