<script lang="ts">
  import {
    Checkbox, ConfigProvider, Switch, CheckboxGroup, RadioGroup, type CheckboxGroupOption,
    type RadioOption
  } from '@woodger/antd';

  let { direction }: { direction: 'ltr' | 'rtl'; } = $props();
  let phase = $state(0);
  let events = $state<string[]>([]);
  const checkboxOptions: CheckboxGroupOption[] = [
    {
      value: 'review', id: 'check', title: 'Review details',
      label: ['Review ', [caption, ' ', true, null, 0]],
      onChange: event => record(`check:${event.target.value}:${event.target.checked}`)
    }
  ];
  const radioOptions: RadioOption[] = [
    { value: 'base', id: 'base', label: 'Base' },
    {
      value: 'advanced', id: 'advanced', label: ['Advanced ', [caption, ' ', false, 0]],
      onChange: event => record(`radio:${event.target.value}`)
    }
  ];

  function record(event: string) {
    events = [...events, event];
  }
</script>

{#snippet caption()}<strong>{phase ? 'Second' : 'First'}</strong>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change labels</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction}>
  <form id="probe-selection" onsubmit={event => event.preventDefault()}>
    <Checkbox id="single" children={phase ? ['Confirm ', [false, caption, ' ', 0]] : 0} />
    <CheckboxGroup name="checks" options={checkboxOptions}
      onChange={value => record(`checks:${value.join('|')}`)} />
    <RadioGroup name="plan" defaultValue="base" optionType="button" options={radioOptions}
      onChange={event => record(`plan:${event.target.value}`)} />
    <Switch id="status" aria-label="Notifications"
      checkedChildren={['On ', [caption, ' ', null, 0]]} unCheckedChildren={['Off ', [false, 0]]}
      onChange={value => record(`switch:${value}`)} onClick={value => record(`click:${value}`)} />
  </form>
</ConfigProvider>
<output id="probe-events">{events.join(',')}</output>
