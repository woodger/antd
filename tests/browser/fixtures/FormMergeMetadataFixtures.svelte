<script lang="ts">
  import { Form, FormItem, createForm } from '@woodger/antd';
  import {
    formMergeCases, mergeFields, mergeInitialValues
  } from '../form/form-merge-metadata-driver';

  const form = createForm<Record<string, unknown>>({ initialValues: mergeInitialValues });
  let events = $state<string[]>([]);
  const snapshot = $derived({
    values: form.getFieldsValue(true),
    messages: mergeFields.map(({ label, name }) => ({
      label, errors: form.getFieldError(name), warnings: form.getFieldWarning(name)
    })),
    events
  });

  function seedMessages() {
    form.setFields(mergeFields.map(({ label, name }) => ({
      name, errors: [`${label} error`], warnings: [`${label} warning`]
    })));
  }
</script>

<section id="form-merge-metadata-fixture">
  <Form {form} onValuesChange={() => events.push('values')} onFieldsChange={() => events.push('fields')}>
    {#each mergeFields as { label, name } (label)}
      <FormItem {name}>
        <span>{label}</span>
      </FormItem>
    {/each}
  </Form>
  <button type="button" onclick={seedMessages}>Seed merge messages</button>
  {#each formMergeCases as { id, action, patch } (id)}
    <button type="button" onclick={() => form.setFieldsValue(patch)}>{action}</button>
  {/each}
  <output aria-label="Merge snapshot">{JSON.stringify(snapshot)}</output>
</section>
