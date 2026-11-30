<script lang="ts">
  import {
    AutoComplete, Button, Cascader, ColorPicker, ConfigProvider, DatePicker, Input, InputNumber,
    Select, Space, TimePicker, TreeSelect
  } from '@woodger/antd';

  let phase = $state(0);
  let direction = $derived<'ltr' | 'rtl'>(phase ? 'rtl' : 'ltr');
  let size = $derived<'small' | undefined>(phase ? undefined : 'small');
  const theme = { token: { motion: false } };
  const options = [{ value: 'item', label: 'Entry' }];
  const treeData = [{ value: 'item', title: 'Entry' }];
</script>

<button id="probe-update" type="button" onclick={() => { phase = 1; }}>Inherit size</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider componentSize="large" {direction} {theme}>
  <Space.Compact id="adapter-button" {size}><Button>Button</Button></Space.Compact>
  <Space.Compact id="adapter-input" {size}><Input /></Space.Compact>
  <Space.Compact id="adapter-password" {size}><Input.Password /></Space.Compact>
  <Space.Compact id="adapter-textarea" {size}><Input.TextArea /></Space.Compact>
  <Space.Compact id="adapter-search" {size}><Input.Search /></Space.Compact>
  <Space.Compact id="adapter-number" {size}><InputNumber /></Space.Compact>
  <Space.Compact id="adapter-select" {size}><Select {options} /></Space.Compact>
  <Space.Compact id="adapter-autocomplete" {size}><AutoComplete {options} /></Space.Compact>
  <Space.Compact id="adapter-tree" {size}><TreeSelect {treeData} /></Space.Compact>
  <Space.Compact id="adapter-cascader" {size}><Cascader {options} /></Space.Compact>
  <Space.Compact id="adapter-date" {size}><DatePicker /></Space.Compact>
  <Space.Compact id="adapter-date-range" {size}><DatePicker.RangePicker /></Space.Compact>
  <Space.Compact id="adapter-time" {size}><TimePicker /></Space.Compact>
  <Space.Compact id="adapter-time-range" {size}><TimePicker.RangePicker /></Space.Compact>
  <Space.Compact id="adapter-color" {size}><ColorPicker /></Space.Compact>
  <Space.Compact id="adapter-addon" {size}><Space.Addon>Addon</Space.Addon></Space.Compact>
</ConfigProvider>
