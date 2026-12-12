<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    createForm, Form, FormItem, Input, FormProvider, type FormProviderProps
  } from '@woodger/antd';

  const search = new URLSearchParams(window.location.search);
  const event = search.get('event') === 'finish' ? 'finish' : 'change';
  const update = search.get('update');
  const updateOnValues = search.get('at') === 'values';
  const form = createForm({ initialValues: { value: 'initial' } });

  let revision = $state(0);
  const name = $derived(revision === 0 ? 'source' : 'updated');
  let events = $state.raw<unknown[][]>([]);

  function updateOwner() {
    flushSync(() => { revision = 1; });
  }

  function record(...entry: unknown[]) {
    events = [...events, entry];
  }

  // Each render supplies a listener that carries the revision that created it.
  function provider(scope: string, version: number): FormProviderProps {
    const absent = update === (version === 0 ? 'add' : 'remove');
    if (scope === 'outer' && absent) return {};

    return {
      onFormChange(formName, { changedFields, forms }) {
        const names = Object.keys(forms).sort();
        record(scope + '-change', version, formName, changedFields[0]?.value, names);
        if (scope === 'inner' && event === 'change' && !updateOnValues && version === 0) {
          updateOwner();
        }
      },
      onFormFinish(formName, { values, forms }) {
        record(scope + '-finish', version, formName, values.value, Object.keys(forms).sort());
        if (scope === 'inner' && event === 'finish' && version === 0) {
          updateOwner();
        }
      }
    };
  }

  const outer = $derived(provider('outer', revision));
  const inner = $derived(provider('inner', revision));
  const callbacks = $derived(formCallbacks(revision, name));

  // Use the same name and version for all of a render's own form callbacks.
  function formCallbacks(version: number, formName: string) {
    return {
      onValuesChange(changed: { value?: string }) {
        record('values', version, formName, changed.value);
        if (updateOnValues && version === 0) {
          updateOwner();
        }
      },
      onFieldsChange(changed: readonly { value: unknown }[]) {
        record('fields', version, formName, changed[0]?.value);
      },
      onFinish(values: { value: string }) {
        record('finish', version, formName, values.value);
      }
    };
  }
</script>

<section id="form-provider-events-fixture">
  <FormProvider {...outer}>
    <FormProvider {...inner}>
      <Form {name} {form} {...callbacks}>
        <FormItem name="value">
          <Input
            id="provider-value"
            value={form.values.value}
            onValueChange={(value) => form.changeFieldValue('value', value)}
          />
        </FormItem>
        <button type="submit">Submit</button>
      </Form>
    </FormProvider>
    {#if revision === 0}
      <Form name="peer"><p>Peer form</p></Form>
    {/if}
  </FormProvider>
  <pre id="form-provider-events">{JSON.stringify(events)}</pre>
</section>
