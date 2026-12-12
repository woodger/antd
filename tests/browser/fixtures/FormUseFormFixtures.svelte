<script lang="ts">
  import { Form, Input, FormItem } from '@woodger/antd';

  type Values = { name: string; };
  let { firstSeed = 'First seed' }: { firstSeed?: string; } = $props();

  const created = Form.useForm<Values>();
  const independent = Form.useForm<Values>(undefined);
  const [first] = created;
  const [second] = independent;
  const reused = Form.useForm(first);
  const [alias] = reused;

  const firstValues = first.getFieldsValue(true);
  const secondValues = second.getFieldsValue(true);
  const emptyBeforeAttach = Object.keys(firstValues).length === 0
    && Object.keys(secondValues).length === 0;
  const api = {
    tupleLengths: [created.length, independent.length, reused.length],
    reusedInstance: alias === first,
    distinctInstances: first !== second,
    emptyBeforeAttach
  };
  let submitted = $state('');
</script>

<section id="form-use-form-fixture">
  <output data-use-form="api">{JSON.stringify(api)}</output>
  <Form
    form={first}
    initialValues={{ name: firstSeed }}
    onFinish={values => { submitted = values.name; }}
  >
    <FormItem name="name" label="First name">
      {#snippet control(editor)}
        <Input
          {...editor.props}
          data-use-form-field="first"
          onChange={event => editor.emit('onChange', event)}
        />
      {/snippet}
    </FormItem>
  </Form>
  <Form form={second} initialValues={{ name: 'Second seed' }}>
    <FormItem name="name" label="Second name">
      {#snippet control(editor)}
        <Input
          {...editor.props}
          data-use-form-field="second"
          onChange={event => editor.emit('onChange', event)}
        />
      {/snippet}
    </FormItem>
  </Form>

  <button type="button" onclick={() => alias.setFieldValue('name', 'Shared edit')}>
    Write through reused model
  </button>
  <button type="button" onclick={() => alias.submit()}>Submit reused model</button>
  <button type="button" onclick={() => alias.resetFields()}>Reset reused model</button>
  <output data-use-form="submitted">{submitted}</output>
</section>
