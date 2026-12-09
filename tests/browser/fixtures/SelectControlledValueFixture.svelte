<script lang="ts">
  import { ConfigProvider, Select, enUS, type SelectProps } from '@woodger/antd';
  import { selectControlledOptions, selectControlledProfiles } from '../select-controlled-value';

  type RawValue = string | number;
  type Mode = 'multiple' | 'tags' | undefined;
  type Option = ReturnType<typeof selectControlledOptions>[number];
  type Model = SelectProps<RawValue, Mode, Option, boolean>['value'];

  const params = new URLSearchParams(location.search);
  const id = params.get('sample');
  const profile = selectControlledProfiles.find(item => item.id === id);
  if (!profile) throw new Error('Missing controlled Select profile');

  const Subject = Select<RawValue, Mode, Option, boolean>;
  const theme = { token: { motion: false } };
  const { mode, labelInValue } = profile;
  const options = selectControlledOptions(mode);
  const events = $state<unknown[][]>([]);
  const requests = $state<unknown[]>([]);
  let value = $state.raw<Model>(profile.initial);
  let accept = false;

  /** Принимает только следующий запрос после явной команды владельца. */
  function change(next: Model) {
    events.push(['change', next]);
    if (accept) {
      value = next;
      accept = false;
    }
  }
</script>

<form id="select-controlled-value-fixture">
  <ConfigProvider {theme} locale={enUS}>
    <Subject id="controlled-value-editor" name="choice" {mode} {labelInValue} {value} {options}
      style="width:240px" showSearch virtual={false} allowClear onChange={change}
      onValueChange={next => requests.push(next)}
      onSelect={next => events.push(['select', next])}
      onDeselect={next => events.push(['deselect', next])}
      onClear={() => events.push(['clear'])} />
  </ConfigProvider>
  <button type="button" id="controlled-value-accept" onclick={() => { accept = true; }}>Accept next</button>
  <button type="button" id="controlled-value-release" onclick={() => { value = undefined; }}>Release</button>
  <output id="controlled-value-owner">{JSON.stringify(value ?? null)}</output>
  <output id="controlled-value-events">{JSON.stringify(events)}</output>
  <output id="controlled-value-requests">{JSON.stringify(requests)}</output>
</form>
