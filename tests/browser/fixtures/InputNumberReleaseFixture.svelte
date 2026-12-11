<script lang="ts">
  import {
    InputNumber,
    type InputNumberProps,
    type InputNumberStepInfo,
    type InputNumberValue
  } from '@woodger/antd';
  import reference from '../../reference/ant-design-input-number-release-reference.json'
    with { type: 'json' };

  type Value = InputNumberValue | null | undefined;

  const query = new URLSearchParams(location.search);
  const profile = reference.profiles.find(({ scenario }) => scenario.id === query.get('profile'))
    ?? reference.profiles[0];
  const { scenario } = profile;
  const releaseDuringBinding = scenario.releaseInChange ?? false;
  const binding = releaseDuringBinding || query.has('binding');
  let value = $state<Value>(scenario.initial);
  let accept = $state(false);
  let replaced = $state(false);
  let events = $state<unknown[][]>([]);
  const displayProps = $derived(replaced ? { class: 'replaced-number-props' } : {});
  const ownerProps = $derived.by(() => {
    const display = displayProps;
    return value === undefined && !scenario.keepUndefinedValue ? display : { ...display, value };
  });
  const settings = {
    'aria-label': 'Release number',
    name: 'number',
    defaultValue: scenario.defaultValue,
    max: scenario.max,
    stringMode: scenario.stringMode,
    step: scenario.step,
    mode: scenario.stringMode ? 'spinner' : undefined,
    onChange(next: InputNumberValue | null) {
      events.push(['change', next]);
      if (scenario.replaceOnChange) {
        replaced = true;
      }
    },
    onBlur: scenario.replaceOnChange ? () => events.push(['blur']) : undefined,
    onValueChange(next: InputNumberValue | null) {
      events.push(['value', next]);
    },
    onInput(text: string) {
      events.push(['input', text]);
    },
    onStep(next: InputNumberValue, { offset, type, emitter }: InputNumberStepInfo) {
      events.push(['step', next, offset, type, emitter]);
    }
  } satisfies InputNumberProps<InputNumberValue>;

  /** Records each binding request before applying the owner's acceptance policy. */
  function request(next: Value) {
    events.push(['binding', next]);
    if (releaseDuringBinding) {
      value = undefined;
    }
    else if (accept) {
      value = next;
    }
  }
</script>

<form id="input-number-release-fixture">
  {#if binding}
    <InputNumber {...settings} {...displayProps} bind:value={() => value, request} />
    <button type="button" onclick={() => { accept = true; }}>Accept number changes</button>
  {:else}
    <InputNumber {...settings} {...ownerProps} />
  {/if}
  <button id="number-set-zero" type="button" onclick={() => { value = 0; }}>Set zero</button>
  <button id="number-release" type="button" onclick={() => { value = undefined; }}>Release number</button>
  <button id="number-blur" type="button">Finish editing</button>
  <button type="reset">Reset number</button>
  <output id="number-events">{JSON.stringify(events)}</output>
</form>
