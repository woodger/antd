<script lang="ts">
  import { untrack } from 'svelte';
  import {
    AutoComplete, Cascader, Checkbox, CheckboxGroup, DatePicker, Form, FormItem, Input,
    InputNumber, InputOTP, InputPassword, InputSearch, Mentions, Radio, RadioGroup,
    RangePicker, Select, Slider, SpaceAddon, Switch, TextArea, TimePicker, TimeRangePicker,
    Transfer, TreeSelect, createForm, type FormValidateStatus
  } from '@woodger/antd';

  let {
    initialErrors = false, initialFormStatus = 'success', initialControlStatus = 'inherit'
  }: {
    initialErrors?: boolean;
    initialFormStatus?: FormValidateStatus | 'automatic';
    initialControlStatus?: FormValidateStatus | 'inherit';
  } = $props();
  const names = [
    'input', 'password', 'search', 'textarea', 'mentions', 'number', 'select', 'tree',
    'cascader', 'autocomplete', 'date', 'range', 'time', 'time-range', 'checkbox',
    'checkbox-group', 'radio', 'radio-group', 'switch', 'slider', 'otp', 'transfer'
  ];
  const model = createForm<Record<string, unknown>>({
    initialValues: {}, rules: Object.fromEntries(names.map(name => [name, [{}]]))
  });
  let selected = $state(untrack(() => initialFormStatus));
  let status = $derived(selected === 'automatic' ? undefined : selected);
  let selectedControlStatus = $state(untrack(() => initialControlStatus));
  let controlStatus = $derived(
    selectedControlStatus === 'inherit' ? undefined : selectedControlStatus
  );

  /** Gives each named field an error independent of its visual status. */
  function seedErrors() {
    model.setFields(names.map(name => ({ name, errors: ['Stored error'] })));
  }

  untrack(() => {
    if (initialErrors) seedErrors();
  });
</script>

<section aria-label="Status control accessibility">
  <label>Control visual status
    <select bind:value={selected}>
      <option value="automatic">automatic</option>
      <option value="">empty</option>
      <option value="success">success</option>
      <option value="warning">warning</option>
      <option value="error">error</option>
      <option value="validating">validating</option>
    </select>
  </label>
  <label>Direct control status
    <select bind:value={selectedControlStatus}>
      <option value="inherit">inherit</option>
      <option value="">empty</option>
      <option value="success">success</option>
      <option value="warning">warning</option>
      <option value="error">error</option>
      <option value="validating">validating</option>
    </select>
  </label>
  <button type="button" onclick={seedErrors}>Seed control errors</button>
  <button type="button" onclick={() => model.resetFields()}>Reset control errors</button>
  <Form form={model}>
    <FormItem name="input" validateStatus={status} class="status-control-input">
      <Input aria-label="Status input" status={controlStatus} />
    </FormItem>
    <FormItem name="password" validateStatus={status} class="status-control-password">
      <InputPassword aria-label="Status password" status={controlStatus} />
    </FormItem>
    <FormItem name="search" validateStatus={status} class="status-control-search">
      <InputSearch aria-label="Status search" status={controlStatus} />
    </FormItem>
    <FormItem name="textarea" validateStatus={status} class="status-control-textarea">
      <TextArea aria-label="Status textarea" status={controlStatus} />
    </FormItem>
    <FormItem name="mentions" validateStatus={status} class="status-control-mentions">
      <Mentions aria-label="Status mentions" status={controlStatus} />
    </FormItem>
    <FormItem name="number" validateStatus={status} class="status-control-number">
      <InputNumber aria-label="Status number" status={controlStatus} />
    </FormItem>
    <FormItem name="select" validateStatus={status} class="status-control-select">
      <Select aria-label="Status select" status={controlStatus}
        options={[{ value: 'a', label: 'Alpha' }]} />
    </FormItem>
    <FormItem name="tree" validateStatus={status} class="status-control-tree">
      <TreeSelect aria-label="Status tree" status={controlStatus}
        treeData={[{ value: 'a', title: 'Alpha' }]} />
    </FormItem>
    <FormItem name="cascader" validateStatus={status} class="status-control-cascader">
      <Cascader aria-label="Status cascader" status={controlStatus}
        options={[{ value: 'a', label: 'Alpha' }]} />
    </FormItem>
    <FormItem name="autocomplete" validateStatus={status} class="status-control-autocomplete">
      <AutoComplete aria-label="Status autocomplete" status={controlStatus}
        options={[{ value: 'a', label: 'Alpha' }]} />
    </FormItem>
    <FormItem name="date" validateStatus={status} class="status-control-date">
      <DatePicker aria-label="Status date" status={controlStatus} />
    </FormItem>
    <FormItem name="range" validateStatus={status} class="status-control-range">
      <RangePicker aria-label="Status range" status={controlStatus} />
    </FormItem>
    <FormItem name="time" validateStatus={status} class="status-control-time">
      <TimePicker aria-label="Status time" status={controlStatus} />
    </FormItem>
    <FormItem name="time-range" validateStatus={status} class="status-control-time-range">
      <TimeRangePicker aria-label="Status time range" status={controlStatus} />
    </FormItem>
    <FormItem name="checkbox" validateStatus={status} class="status-control-checkbox">
      <Checkbox>Status checkbox</Checkbox>
    </FormItem>
    <FormItem name="checkbox-group" validateStatus={status} class="status-control-checkbox-group">
      <CheckboxGroup aria-label="Status checkbox group" options={['Alpha']} />
    </FormItem>
    <FormItem name="radio" validateStatus={status} class="status-control-radio">
      <Radio value="a">Status radio</Radio>
    </FormItem>
    <FormItem name="radio-group" validateStatus={status} class="status-control-radio-group">
      <RadioGroup aria-label="Status radio group" options={['Alpha']} />
    </FormItem>
    <FormItem name="switch" validateStatus={status} class="status-control-switch">
      <Switch aria-label="Status switch" />
    </FormItem>
    <FormItem name="slider" validateStatus={status} class="status-control-slider">
      <Slider ariaLabelForHandle="Status slider" />
    </FormItem>
    <FormItem name="otp" validateStatus={status} class="status-control-otp">
      <InputOTP aria-label="Status OTP" status={controlStatus} />
    </FormItem>
    <FormItem name="transfer" validateStatus={status} class="status-control-transfer">
      <Transfer status={controlStatus} dataSource={[{ key: 'a', title: 'Alpha' }]} />
    </FormItem>
    <FormItem validateStatus={status}>
      <div class="status-control-addon"><SpaceAddon status={controlStatus}>Status addon</SpaceAddon></div>
    </FormItem>
  </Form>
</section>
