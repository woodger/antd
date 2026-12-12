<script lang="ts">
  import { ConfigProvider, Masonry, Splitter, SplitterPanel } from '@woodger/antd';
  import splitterCase from './ant-design-splitter-css-object-reference.json';
  import masonryCase from './ant-design-masonry-css-object-reference.json';

  let { kind }: { kind: 'splitter' | 'masonry'; } = $props();
  let phase = $state(0);
  let events = $state<unknown[][]>([]);
  const splitter = $derived(splitterCase.settings.phases[phase]);
  const masonry = $derived(masonryCase.settings.phases[Math.min(phase, 2)]);
  const firstHeight = $derived(phase === 3 ? 70 : 40);
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

{#snippet first()}
  <div style:height={`${firstHeight}px`}>First</div>
{/snippet}

{#snippet second()}
  <div style:height="60px">Second</div>
{/snippet}

{#snippet third()}
  <div id="probe-editor-box" style:height="30px">{@render editor()}</div>
{/snippet}

<button type="button" id="probe-update" disabled={phase >= 3} onclick={() => phase += 1}>
  Update styles
</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider splitter={splitterCase.settings.provider} masonry={masonryCase.settings.provider}
  theme={{ token: { motion: false } }}>
  {#if kind === 'splitter'}
    <Splitter class="probe-splitter"
      classNames={{ dragger: { default: 'probe-dragger', active: 'probe-active' } }}
      style={splitter.style}
      styles={() => ({
        root: { outlineOffset: 6, '--probe-root': 'slot-local' },
        panel: { outlineOffset: 7, '--probe-panel': 'slot-local' },
        dragger: {
          ...('dragger' in splitter ? { default: splitter.dragger } : {}),
          active: { outlineOffset: 222, '--probe-active-style': 'local' }
        }
      })}
      onResizeStart={sizes => events.push(['start', sizes])}
      onResize={sizes => events.push(['resize', sizes])}
      onResizeEnd={sizes => events.push(['end', sizes])}
      onCollapse={(flags, sizes) => events.push(['collapse', flags, sizes])}>
      <SplitterPanel class="probe-first" defaultSize={160} style={splitter.panel}
        collapsible={{ end: true, showCollapsibleIcon: true }} children={editor} />
      <SplitterPanel class="probe-second" collapsible={{ start: true, showCollapsibleIcon: true }}
        children="Second" />
    </Splitter>
    <output id="probe-events">{JSON.stringify(events)}</output>
  {:else}
    <Masonry class="probe-masonry" classNames={{ item: 'probe-item' }}
      columns={2} gutter={[10, 8]} fresh
      items={[
        { key: 'a', children: first, data: null },
        { key: 'b', children: second, data: null },
        { key: 'c', children: third, data: null }
      ]}
      style={masonry.style}
      styles={({ props }) => ({
        root: {
          outlineOffset: 7,
          '--probe-root': 'slot-local',
          '--probe-columns': String(props.columns)
        },
        item: masonry.item
      })}
    />
  {/if}
</ConfigProvider>
