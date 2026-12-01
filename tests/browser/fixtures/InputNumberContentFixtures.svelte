<script lang="ts">
  import { ConfigProvider, InputNumber, type InputNumberContent, type InputNumberStepInfo }
    from '@woodger/antd';
  import type { Snippet } from 'svelte';

  let { profile }: { profile: 'field' | 'spinner' | 'sentinels'; } = $props();
  const direction = $derived(profile === 'spinner' ? 'rtl' : 'ltr');
  const mode = $derived(profile === 'spinner' ? 'spinner' : 'input');
  const theme = { token: { motion: false } };
  let value = $state<string | null>('1.25');
  let phase = $state(false);
  let readOnly = $state(false);
  let ledger = $state.raw<unknown[][]>([]);
  const marker = $derived(phase ? 'Next' : 'Initial');
  const slots = $derived(profile === 'sentinels'
    ? { prefix: phase ? true : 0, suffix: phase ? [] : null,
      controls: { upIcon: 0, downIcon: phase ? [] : false } }
    : { prefix: content('Weight', prefix), suffix: content('Unit', suffix),
      controls: { upIcon: content('Raise', up), downIcon: content('Lower', down) } });

  /** Places a marker and zero into the same nested content as the reference. */
  function content(label: string, detail: Snippet): InputNumberContent {
    return [label + ' ', [detail, ' ', false, 0]];
  }

  /** Updates the string-mode owner after recording a published change. */
  function change(next: string | null) {
    ledger = [...ledger, ['change', next]];
    value = next;
  }

  /** Records the exact offset and emitter used for a step. */
  function step(next: string, info: InputNumberStepInfo) {
    ledger = [...ledger, ['step', next, info]];
  }
</script>

{#snippet prefix()}<b data-part="prefix">{marker}</b>{/snippet}
{#snippet suffix()}<small data-part="suffix">{marker}</small>{/snippet}
{#snippet up()}<em data-part="up">{marker}</em>{/snippet}
{#snippet down()}<i data-part="down">{marker}</i>{/snippet}

<ConfigProvider {direction} {theme}>
  <form id="probe-form" onsubmit={event => event.preventDefault()}>
    <InputNumber {...slots} {mode} name="weight" aria-label="Weight" class="probe-number"
      stringMode min="-0.25" max="2.75" step="0.50" precision={2} {value} {readOnly}
      onChange={change} onStep={step} />
    <button id="probe-change" type="button" onclick={() => { phase = true; }}>Rename</button>
    <button id="probe-readonly" type="button" onclick={() => { readOnly = true; }}>Readonly</button>
  </form>
</ConfigProvider>
<output id="probe-number-events">{JSON.stringify(ledger)}</output>
