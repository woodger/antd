<script lang="ts">
  import {
    AutoComplete, Button, Cascader, ColorPicker, ConfigProvider, DatePicker, Input, InputNumber,
    Select, TimePicker, TreeSelect, SpaceCompact, InputPassword, TextArea, InputSearch, RangePicker,
    TimeRangePicker, SpaceAddon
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
  <SpaceCompact id="adapter-button" {size}><Button>Button</Button></SpaceCompact>
  <SpaceCompact id="adapter-input" {size}><Input /></SpaceCompact>
  <SpaceCompact id="adapter-password" {size}><InputPassword /></SpaceCompact>
  <SpaceCompact id="adapter-textarea" {size}><TextArea /></SpaceCompact>
  <SpaceCompact id="adapter-search" {size}><InputSearch /></SpaceCompact>
  <SpaceCompact id="adapter-number" {size}><InputNumber /></SpaceCompact>
  <SpaceCompact id="adapter-select" {size}><Select {options} /></SpaceCompact>
  <SpaceCompact id="adapter-autocomplete" {size}><AutoComplete {options} /></SpaceCompact>
  <SpaceCompact id="adapter-tree" {size}><TreeSelect {treeData} /></SpaceCompact>
  <SpaceCompact id="adapter-cascader" {size}><Cascader {options} /></SpaceCompact>
  <SpaceCompact id="adapter-date" {size}><DatePicker /></SpaceCompact>
  <SpaceCompact id="adapter-date-range" {size}><RangePicker /></SpaceCompact>
  <SpaceCompact id="adapter-time" {size}><TimePicker /></SpaceCompact>
  <SpaceCompact id="adapter-time-range" {size}><TimeRangePicker /></SpaceCompact>
  <SpaceCompact id="adapter-color" {size}><ColorPicker /></SpaceCompact>
  <SpaceCompact id="adapter-addon" {size}><SpaceAddon>Addon</SpaceAddon></SpaceCompact>
</ConfigProvider>
