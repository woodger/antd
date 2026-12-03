<script lang="ts">
  import {
    Checkbox, CheckboxGroup, ConfigProvider, Form, FormItem, FormList,
    Radio, RadioButton, RadioGroup, createForm, type FormItemControl
  } from '@woodger/antd';

  type Flag = 0 | false;
  type Tone = 0 | false | 'auto';
  type Row = { flags: Flag[]; tone: Tone };

  const form = createForm<{ rows: Row[] }>({
    initialValues: { rows: [{ flags: [0], tone: 0 }, { flags: [false], tone: 'auto' }] }
  });
  const theme = { token: { motion: false } };
  const flagsOptions: { value: Flag; label: string; id?: string }[] = [
    { value: 0, label: 'Zero flag' }, { value: false, label: 'False flag', id: 'option-flag' }
  ];
  const toneOptions: { value: Tone; label: string; id?: string }[] = [
    { value: 0, label: 'Zero mode' }, { value: false, label: 'False mode', id: 'option-tone' },
    { value: 'auto', label: 'Auto mode' }
  ];
  let events = $state<unknown[][]>([]);
  let submitted = $state('');

  /** Records what the original callback receives after the adapter writes the current path. */
  function handleEdit(
    editor: FormItemControl, index: number, field: keyof Row, argument: unknown, value: unknown
  ) {
    editor.emit('onChange', argument);
    events.push([index, field, value, form.getFieldValue(['rows', index, field])]);
  }

  /** Restores two leaf fields after their rows have changed positions. */
  function resetChoices() {
    form.resetFields([['rows', 0, 'flags'], ['rows', 1, 'tone']]);
  }
</script>

<section id="form-choice-paths-fixture">
  <ConfigProvider {theme}>
    <Form {form} name="choices" onFinish={value => { submitted = JSON.stringify(value); }}>
      <FormList name="rows">
        {#snippet children(rows, operations)}
          {#each rows as row (row.key)}
            <section data-choice-row={row.key} data-choice-index={row.name}>
              <FormItem name={[row.name, 'flags']} label={`Flags ${row.key}`}>
                {#snippet control(editor)}
                  <CheckboxGroup {...editor.props}
                    options={row.key === 0 ? undefined : flagsOptions}
                    onChange={value => handleEdit(editor, row.name, 'flags', value, value)}>
                    <Checkbox value={0}>Zero flag</Checkbox>
                    <Checkbox value={false} id="authored-flag">False flag</Checkbox>
                  </CheckboxGroup>
                {/snippet}
              </FormItem>
              <FormItem name={[row.name, 'tone']} label={`Tone ${row.key}`} rules={[{ required: true }]}>
                {#snippet control(editor)}
                  <RadioGroup {...editor.props}
                    options={row.key === 0 ? undefined : toneOptions}
                    onChange={event => handleEdit(editor, row.name, 'tone', event, event.target.value)}>
                    <Radio value={0}>Zero mode</Radio>
                    <RadioButton value={false} id="authored-tone">False mode</RadioButton>
                    <Radio value="auto">Auto mode</Radio>
                  </RadioGroup>
                {/snippet}
              </FormItem>
            </section>
          {/each}
          <button id="choice-move" type="button" onclick={() => operations.move(1, 0)}>Move row</button>
        {/snippet}
      </FormList>
      <button id="choice-submit" type="submit">Submit choices</button>
    </Form>
  </ConfigProvider>
  <button id="choice-write" type="button"
    onclick={() => form.setFieldValue(['rows', 0, 'flags'], [false, 0])}>Write flags</button>
  <button id="choice-reset" type="button" onclick={resetChoices}>Reset two paths</button>
  <output id="choice-model" hidden>{JSON.stringify(form.values)}</output>
  <output id="choice-events" hidden>{JSON.stringify(events)}</output>
  <output id="choice-submitted" hidden>{submitted}</output>
</section>
