<script lang="ts">
  import { Input, InputPassword, InputSearch, TextArea } from '@woodger/antd';

  const query = new URLSearchParams(globalThis.location?.search);
  const fieldName = query.get('field');
  const Field = fieldName === 'textarea' ? TextArea : fieldName === 'password' ? InputPassword
    : fieldName === 'search' ? InputSearch : Input;
  let wide = $state(false);
  let bound = $state<string | undefined>('owner draft');
  let draftProps = $derived({
    class: 'draft-control',
    'aria-label': 'Local draft',
    defaultValue: 'first',
    style: wide ? 'width:220px' : 'width:180px'
  });

  /** Supplies an empty controlled value and rejects edits in the setter. */
  const readRejected = () => undefined;
  const rejectUpdate = () => {};
</script>

<section id="input-value-spread-fixture">
  <Field {...draftProps} />
  <Field aria-label="Bound draft" defaultValue="initial draft" bind:value={bound} />
  <Field aria-label="Rejected draft" bind:value={readRejected, rejectUpdate} />
  <button type="button" onmousedown={event => event.preventDefault()}
    onclick={() => { wide = !wide; }}>Change width</button>
  <button type="button" onclick={() => { bound = undefined; }}>Reset bound draft</button>
</section>
