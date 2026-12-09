<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, enUS, InputNumber, type InputNumberProps, type InputNumberStepInfo } from '@woodger/antd';
  import type { HandlerMode } from '../input-number/input-number-handlers-driver';

  let { mode, initialStage = 0, uncontrolled = false }: {
    mode: HandlerMode;
    initialStage?: number;
    uncontrolled?: boolean;
  } = $props();
  let stage = $state(untrack(() => initialStage));
  let value = $state<number | null>(2);
  let events = $state.raw<unknown[][]>([]);
  const theme = { token: { motion: false } };
  const controls = { upIcon: nestedUp, downIcon: nestedDown };
  const model = $derived(uncontrolled ? { defaultValue: 2 } : { value });
  const stages: InputNumberProps[] = [
    {}, { upHandler: ['Raise ', [directUp, ' ', 0]] },
    { upHandler: undefined, downHandler: null }, { upHandler: 0, downHandler: false },
    { upHandler: [], downHandler: '' }, {}, { controls: true },
    { controls: false, upHandler: directUp }, { readOnly: true, upHandler: directUp },
    { disabled: true, upHandler: directUp }
  ];

  /** Keeps the committed number in the owner when it replaces the handler props. */
  function change(next: number | null) {
    events = [...events, ['change', next]];
    if (!uncontrolled) {
      value = next;
    }
  }

  /** Records the step offset, direction, and emitter before the next owner update. */
  function step(value: number, { offset, type, emitter }: InputNumberStepInfo) {
    events = [...events, ['step', value, offset, type, emitter]];
  }
</script>

{#snippet nestedUp()}<b data-step-content="nested-up">Increase</b>{/snippet}
{#snippet nestedDown()}<b data-step-content="nested-down">Decrease</b>{/snippet}
{#snippet directUp()}<b data-step-content="direct-up">Direct</b>{/snippet}

<ConfigProvider locale={enUS} {theme}>
  <form data-stage={stage}>
    <InputNumber {controls} {...stages[stage]} {...model} {mode} aria-label="Quantity"
      name="quantity" class="handler-probe" onChange={change} onStep={step} />
    <button type="button" id="handler-next" onclick={() => { stage += 1; }}>Next</button>
    <output hidden>{JSON.stringify(events)}</output>
  </form>
</ConfigProvider>
