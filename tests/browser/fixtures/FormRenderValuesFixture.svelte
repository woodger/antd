<script lang="ts">
  import {
    ConfigProvider, Form, FormItem, FormList, Input, createForm,
    type FormContentRenderer, type FormItemControl, type FormItemRenderer, type FormListOperation,
    type FormListRenderer, type FormRequiredMarkRenderer
  } from '@woodger/antd';
  import { formRenderTheme, type FormRenderProfile } from '../form/form-render-values-driver';

  let { profile }: { profile: FormRenderProfile; } = $props();
  const initialValues = { note: 'Initial', flag: false, reserve: 0 };
  const listValues = { rows: ['First', 'Second'] };
  const form = createForm({ initialValues });
  const listForm = createForm({ initialValues: listValues });
  let empty = $state(false);
  let markMode = $state<'provider' | 'zero' | 'empty'>('provider');
  let actions: FormListOperation | undefined;

  const content: FormContentRenderer<typeof initialValues> = {
    render({ values }) {
      return empty ? null : [JSON.stringify(values), [false, 0, editor, draft]];
    }
  };
  const item: FormItemRenderer = {
    render({ values, form }) {
      const live = form?.getFieldValue('note');
      return [JSON.stringify({ values, live }), [false, 0, draft]];
    }
  };
  const dependent: FormItemRenderer = {
    render({ form }) {
      return ['Dependency:', String(form?.getFieldValue('note'))];
    }
  };
  const list: FormListRenderer = {
    render(fields, operation, { errors, warnings }) {
      actions = operation;
      const rows = fields.map(({ name, key }) => [name, key]);
      return [JSON.stringify({ rows, errors, warnings }), [false, 0, firstRow]];
    }
  };
  const providerMark: FormRequiredMarkRenderer = {
    render(original, { required }) {
      return [original, [false, 0, required ? requiredBadge : optionalBadge]];
    }
  };
  const localMark = $derived<FormRequiredMarkRenderer | undefined>(markMode === 'provider'
    ? undefined : { render: () => markMode === 'zero' ? 0 : null });
</script>

{#snippet draft()}<input id="render-draft" defaultValue="Draft" />{/snippet}
{#snippet boundInput(control: FormItemControl)}
  {@const value = control.props.value}
  <Input id="render-editor" value={typeof value === 'string' ? value : undefined}
    onChange={event => control.emit('onChange', event)} />
{/snippet}
{#snippet editor()}<FormItem name="note" control={boundInput} />{/snippet}
{#snippet firstRow()}<FormItem name={0} control={boundInput} />{/snippet}
{#snippet requiredBadge()}<b>Required</b>{/snippet}
{#snippet optionalBadge()}<b>Optional</b>{/snippet}

<ConfigProvider theme={formRenderTheme}>
  {#if profile === 'form'}
    <button id="render-write" type="button" onclick={() => form.setFieldsValue({
      note: 'Written', reserve: 4
    })}>write</button>
    <button id="render-empty" type="button" onclick={() => { empty = true; }}>empty</button>
    <button id="render-restore" type="button" onclick={() => { empty = false; }}>restore</button>
    <div id="render-content"><Form {form} render={content}>Fallback</Form></div>
  {:else if profile === 'item'}
    <button id="render-accept" type="button" onclick={() => form.setFieldsValue({
      flag: true, reserve: 4
    })}>accept</button>
    <button id="render-sibling" type="button" onclick={() => form.setFieldsValue({
      note: 'Sibling write'
    })}>sibling</button>
    <button id="render-reset-one" type="button" onclick={() => form.resetFields(['note'])}>reset-one</button>
    <button id="render-reset-all" type="button" onclick={() => form.resetFields()}>reset-all</button>
    <div id="render-content">
      <Form {form}>
        {@render editor()}
        <FormItem noStyle shouldUpdate={(previous, current) => previous.flag !== current.flag}
          render={item} /><FormItem noStyle dependencies={['note']} render={dependent} />
      </Form>
    </div>
  {:else if profile === 'list'}
    <button id="render-add" type="button" onclick={() => actions?.add('Inserted', 1)}>add</button>
    <button id="render-move" type="button" onclick={() => actions?.move(2, 0)}>move</button>
    <button id="render-remove" type="button" onclick={() => actions?.remove([1, 2])}>remove</button>
    <button id="render-messages" type="button" onclick={() => listForm.setFields([{
      name: 'rows', errors: ['List error'], warnings: ['List warning']
    }])}>messages</button>
    <div id="render-content">
      <Form form={listForm}>
        <FormList name="rows" children={list} />
      </Form>
    </div>
  {:else}
    <ConfigProvider form={{ requiredMark: providerMark }}>
      <button id="render-zero" type="button" onclick={() => { markMode = 'zero'; }}>zero</button>
      <button id="render-empty" type="button" onclick={() => { markMode = 'empty'; }}>empty</button>
      <button id="render-restore" type="button" onclick={() => { markMode = 'provider'; }}>restore</button>
      <div id="render-content">
        <Form layout="horizontal" requiredMark={localMark}>
          <FormItem name="note" label="Name:" required control={boundInput} />
          <FormItem name="other" label="Other:" tooltip="Field explanation"><Input /></FormItem>
          <FormItem name="unlabelled" label={false}><Input aria-label="No label" /></FormItem>
        </Form>
      </div>
    </ConfigProvider>
  {/if}
</ConfigProvider>
