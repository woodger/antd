<script lang="ts">
  import { createRawSnippet, untrack } from 'svelte';
  import { ConfigProvider, Progress, type ProgressContent } from '@woodger/antd';
  import reference from './ant-design-progress-format-reference.json' with { type: 'json' };

  let { profile, initialPhase = 0 }: { profile: string; initialPhase?: number; } = $props();
  const { labels, phases, percent, successPercent } = reference.settings;
  const theme = { token: { motion: false } };
  const success = { percent: successPercent };
  let phase = $state(untrack(() => initialPhase));
  let shape = $derived.by(() => {
    switch (profile) {
      case 'line-inner': return { type: 'line', percentPosition: { type: 'inner' } } as const;
      case 'steps': return { type: 'line', steps: 5 } as const;
      case 'circle': return { type: 'circle', size: 64 } as const;
      case 'micro': return { type: 'circle', size: 18 } as const;
      case 'dashboard': return { type: 'dashboard', size: 64 } as const;
      default: return { type: 'line' } as const;
    }
  });

  /** Places both formatter arguments inside nested content with an authored element. */
  function format(value: number, completed?: number): ProgressContent {
    const mode = phases[phase];
    if (mode === 'zero') return 0;
    if (mode === 'boolean' || mode === 'hidden') return true;

    const detail = createRawSnippet(() => ({
      render: () => `<b data-probe-number>${value}</b>`
    }));
    return [labels[phase - 1], [false, null, detail, [' / ', completed]]];
  }
</script>

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change format</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme}>
  <Progress {...shape} rootClassName="probe-progress" aria-label="Transfer progress"
    percent={percent[phase]} {success} {format} showInfo={phases[phase] !== 'hidden'} />
</ConfigProvider>
