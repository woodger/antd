<script lang="ts">
  import {
    Checkbox, CheckboxGroup, ConfigProvider, Radio, RadioButton, RadioGroup, Switch
  } from '@woodger/antd';
  import source from './ant-design-control-css-object-reference.json';

  let phase = $state(0);
  let events = $state<string[]>([]);
  let values = $derived(source.settings.phases[phase]);
  let slots = $derived({ root: values.root, icon: values.icon, label: values.label });
  const { checkbox, radio, switch: toggle } = source.settings.providers;
</script>

<button type="button" id="probe-update" onclick={() => phase += 1}>Update styles</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {checkbox} {radio} switch={toggle} theme={{ token: { motion: false } }}>
  <form id="probe-form">
    <Checkbox class="probe-checkbox" name="flag" value="yes" style={values.style}
      classNames={{ icon: 'probe-checkbox-icon', label: 'probe-checkbox-label' }}
      styles={() => slots} onChange={event => events.push('checkbox:' + event.target.checked)}>
      Flag
    </Checkbox>
    <CheckboxGroup class="probe-checkbox-group" style={values.style} defaultValue={['beta']}
      name="flags" onChange={value => events.push('checkbox-group:' + value.join(','))}
      options={[
        { label: 'Alpha flag', value: 'alpha', className: 'probe-checkbox-option', style: values.style },
        { label: 'Beta flag', value: 'beta' }
      ]} />
    <Radio class="probe-radio" name="radio" value="yes" style={values.style}
      classNames={{ icon: 'probe-radio-icon', label: 'probe-radio-label' }}
      styles={() => slots} onChange={event => events.push('radio:' + event.target.value)}>
      Radio
    </Radio>
    <RadioButton class="probe-radio-button" name="button" value="yes" style={values.style}
      onChange={event => events.push('radio-button:' + event.target.value)}>
      Radio button
    </RadioButton>
    <RadioGroup class="probe-radio-group" style={values.style} defaultValue="alpha" optionType="button"
      name="choice" onChange={event => events.push('radio-group:' + event.target.value)}
      options={[
        { label: 'Alpha choice', value: 'alpha' },
        { label: 'Beta choice', value: 'beta', className: 'probe-radio-option', style: values.style }
      ]} />
    <Switch class="probe-switch" style={values.style} checkedChildren="On" unCheckedChildren="Off"
      classNames={{ indicator: 'probe-switch-indicator' }}
      styles={{ root: values.root, indicator: values.icon, content: values.content }}
      onChange={checked => events.push('switch:' + checked)} />
    <input id="probe-editor" aria-label="Draft" value="Seed" />
    <output id="probe-events">{JSON.stringify(events)}</output>
  </form>
</ConfigProvider>
