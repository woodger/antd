<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    createForm, Form, FormItem, Input, FormProvider, type FormInstance, type FormProps,
    type FormProviderProps, type FormRef
  } from '@woodger/antd';

  type Values = { value: string; };
  const query = new URLSearchParams(window.location.search);
  const update = query.get('update');
  const inside = query.get('inside');
  const withProvider = query.get('provider') === 'true';
  const reject = query.get('reject') === 'true';
  const modelKind = query.get('model');
  const useStructural = modelKind === 'structural';
  const model = createForm({
    initialValues: { value: 'Ada' }, rules: useStructural ? { value: [{ validator: validate }] } : {}
  });
  if (modelKind === 'forwarded' || modelKind === 'wrapped') {
    const submit = model.submit;
    model.submit = (finish) => {
      if (modelKind === 'forwarded') {
        return submit(finish);
      }

      return submit(values => finish(values));
    };
  }
  const structural: FormInstance<Values> = Object.freeze({
    ...model,
    submit(finish: NonNullable<FormProps<Values>['onFinish']>) {
      if (this !== structural) throw new Error('Submission lost the structural model receiver');

      return model.submit(finish);
    }
  });
  const form = useStructural ? structural : model;
  let ref = $state.raw<FormRef<Values>>();
  let revision = $state(0);
  let visible = $state(true);
  let events = $state.raw<unknown[][]>([]);
  let settleValidation = $state.raw<(() => void) | undefined>();

  function record(...event: unknown[]) {
    events = [...events, event];
  }

  async function validate(value: unknown) {
    record('validate', value);
    return new Promise<string | void>(resolve => {
      settleValidation = () => resolve(reject ? 'Rejected' : undefined);
    });
  }

  function release() {
    const settle = settleValidation;
    settleValidation = undefined;
    settle?.();
  }

  function provider(scope: 'inner' | 'outer', version: number): FormProviderProps {
    return {
      onFormFinish(_, { values }) {
        record(scope, version, values.value);
        if (scope === 'inner' && version === 1) {
          flushSync(() => {
            if (inside === 'replace') revision = 2;
            if (inside === 'unmount') visible = false;
          });
        }
      }
    };
  }

  function formCallbacks(version: number) {
    const omit = update === (version === 0 ? 'add' : 'remove');
    const finish: FormProps<Values>['onFinish'] = omit ? undefined
      : values => record('finish', version, values.value);
    const failed: FormProps<Values>['onFinishFailed'] = ({ values, errorFields }) => {
      record('failed', version, values.value, errorFields[0]?.errors[0]);
    };

    return { onFinish: finish, onFinishFailed: failed };
  }

  async function submitExplicit() {
    const result = await model.submit(values => record('explicit', values.value));
    record('result', result.status);
  }
</script>

{#snippet editor()}
  {#if visible}
    <Form bind:ref {form} name="source" {...formCallbacks(revision)}>
      <FormItem name="value" rules={[{ validator: validate }]}>
        <Input value="Ada" />
      </FormItem>
      <button type="submit">Submit</button>
    </Form>
  {/if}
{/snippet}

<section id="form-submit-finish-fixture">
  {#if withProvider}
    <FormProvider {...provider('outer', revision)}>
      <FormProvider {...provider('inner', revision)}>{@render editor()}</FormProvider>
    </FormProvider>
  {:else}
    {@render editor()}
  {/if}

  <button type="button" onclick={() => model.submit()}>Submit model</button>
  <button type="button" onclick={() => ref?.submit()}>Submit ref</button>
  <button type="button" onclick={submitExplicit}>Submit explicit callback</button>
  <button type="button" onclick={() => { revision = 1; }}>Change listeners</button>
  <button type="button" onclick={() => { visible = false; }}>Detach form</button>
  <button type="button" disabled={!settleValidation} onclick={release}>Release validation</button>
  <output id="form-submit-version">{revision}</output>
  <output id="form-submitting">{model.isSubmitting}</output>
  <pre id="form-submit-events">{JSON.stringify(events)}</pre>
</section>
