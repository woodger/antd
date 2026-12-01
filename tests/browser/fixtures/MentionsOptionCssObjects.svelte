<script lang="ts">
  import { ConfigProvider, Mentions, type MentionsOption } from '@woodger/antd';
  import source from './ant-design-mentions-option-css-object-reference.json';

  const { options, phases } = source.settings;
  const theme = { token: { motion: false } };
  let phase = $state(0);
  let current = $derived(phases[phase]);
  let events = $state<unknown[][]>([]);
  let styledOptions = $derived(options.map((entry): MentionsOption => ({
    ...entry, style: current.option, class: 'probe-option'
  })));
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme}>
  <Mentions options={styledOptions} aria-label="Mention editor" style={{ width: 240 }}
    onChange={value => { events.push(['change', value]); }}
    onSearch={(query, prefix) => { events.push(['search', query, prefix]); }}
    onSelect={(option, prefix) => {
      events.push(['select', option.value, option.style, prefix]);
    }} />
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
