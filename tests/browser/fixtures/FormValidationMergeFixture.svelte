<script lang="ts">
  // Exposes validation and submission while the owner merges a patch into the form.
  import {
    ConfigProvider, Form, FormItem, FormValidationError, Input, createForm
  } from '@woodger/antd';
  import {
    type FormMergeValidationCase,
    type FormMergeValidationOutcome,
    initialMergeValidationValues
  } from '../form/form-validation-merge-driver';

  let { profile }: { profile: FormMergeValidationCase } = $props();
  const form = createForm({ initialValues: initialMergeValidationValues });
  let calls = $state(0);
  let outcome = $state<FormMergeValidationOutcome | null>(null);
  let release: (() => void) | undefined;

  /** Lets the driver decide when the pending rule completes. */
  function validator() {
    calls++;
    return new Promise<void>((resolve, reject) => {
      release = () => {
        if (profile.invalid) {
          reject(new Error('Name rejected'));
        }
        else {
          resolve();
        }
      };
    });
  }

  const rules = [{ validator }];
  const snapshot = $derived({
    calls,
    validating: form.isFieldValidating('name'),
    errors: form.getFieldError('name'),
    values: form.getFieldsValue(true),
    outcome
  });

  /** Records whether the check failed normally or lost its value snapshot. */
  function recordError(error: unknown) {
    if (!(error instanceof FormValidationError)) {
      throw error;
    }

    outcome = {
      kind: 'invalid',
      values: error.values,
      outOfDate: error.outOfDate,
      errors: error.errorFields.flatMap(({ errors }) => errors)
    };
  }

  /** Starts an explicit check without touching the field or submits through the mounted form. */
  function start() {
    if (profile.mode === 'submit') {
      form.submit();
      return;
    }

    void form.validateFields({ validateOnly: profile.mode === 'validate-only' }).then(
      values => { outcome = { kind: 'validated', values }; },
      recordError
    );
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <Form {form} onFinish={values => { outcome = { kind: 'submitted', values }; }}
    onFinishFailed={recordError}>
    <FormItem name="name" {rules} label="Name"><Input /></FormItem>
    <FormItem name="details"><span>Details</span></FormItem>
  </Form>
</ConfigProvider>
<button type="button" onclick={start}>Start check</button>
<button type="button" onclick={() => form.setFieldsValue(profile.patch)}>Merge values</button>
<button type="button" onclick={() => release?.()}>Release check</button>
<output data-testid="merge-validation-state">{JSON.stringify(snapshot)}</output>
