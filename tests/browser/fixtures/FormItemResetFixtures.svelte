<script lang="ts">
  import { tick } from 'svelte';
  import { ConfigProvider, Form, FormItem, createForm } from '@woodger/antd';
  import reference from './ant-design-form-item-reset-reference.json' with { type: 'json' };

  const { settings } = reference;
  type Step = (typeof settings.steps)[number];
  const model = createForm({ initialValues: settings.initialValues });
  const nested = createForm({ initialValues: { outer: 'O', inner: 'I', watched: 'W' } });
  const theme = { token: { motion: false } };
  let host = $state<HTMLElement>();
  let kind = $state('first');
  let report = $state('');
  let nestedOrder = $state<string[]>([]);
  let previous: (Element | null)[] = [];
  let events: ReturnType<typeof readEvent>[] = [];

  /** Reads the same field metadata for model callbacks and the committed view. */
  function readFields() {
    return {
      values: settings.paths.map(name => model.getFieldValue(name)),
      errorCounts: settings.paths.map(name => model.getFieldError(name).length),
      touched: settings.paths.map(name => model.isFieldTouched(name)),
      sameNodes: settings.controls.map((id, index) => node(id) === previous[index])
    };
  }

  /** Looks up the editor or the independent content whose lifetime is being measured. */
  function node(id: string) {
    return host?.querySelector('#reset-' + id) ?? null;
  }

  /** Captures metadata before the callback yields to the next field or the DOM update. */
  function readEvent(id: string, tag: string, event?: Event) {
    return {
      id, kind: tag, ...readFields(),
      ...(event ? { prevented: event.defaultPrevented } : {})
    };
  }

  /** Creates a callback carrying the prop version at the time it was supplied. */
  function handler(id: string, tag: string) {
    return () => {
      events.push(readEvent(id, tag));
    };
  }
  const callbacks = $derived({
    alpha: handler('alpha', kind),
    beta: handler('beta', kind),
    observer: handler('observer', kind),
    child: handler('child', kind),
    decorative: handler('decorative', kind)
  });

  /** Seeds another edit and measures reset before and after the selected content remounts. */
  async function run(step: Step) {
    kind = step.native ? 'updated' : 'first';
    model.setFields(settings.paths.map((name, index) => ({
      name, value: settings.edited[index], errors: ['Old error'], touched: true
    })));
    await tick();
    previous = settings.controls.map(node);
    if (previous.some(control => !control)) {
      throw new Error('Missing reset observation control');
    }

    events = [];
    if (step.native) {
      const form = host?.querySelector('form');
      if (!form) throw new Error('Missing reset form');
      form.reset();
    }
    else {
      model.resetFields(step.names);
    }
    await tick();

    report = JSON.stringify({ id: step.id, events, after: readFields() });
  }

  /** Clears the previous trace so each reset reveals the current mount order. */
  function resetNested() {
    nestedOrder = [];
    nested.resetFields();
  }
</script>

{#snippet observe()}<span id="reset-observer">Observer</span>{/snippet}
{#snippet nestedObserver()}
  <FormItem name="watched" onReset={() => nestedOrder.push('watched')}>
    <input aria-label="Watched field" value={nested.values.watched} />
  </FormItem>
{/snippet}

<section id="form-item-reset-fixture" bind:this={host}>
  {#each settings.steps as step (step.id)}
    <button type="button" onclick={() => { void run(step); }}>{step.id}</button>
  {/each}
  <ConfigProvider {theme}>
    <Form name="probe" form={model}
      onreset={event => { events.push(readEvent('form', kind, event)); }}>
      <FormItem name="alpha" label="Alpha field" htmlFor="reset-alpha" onReset={callbacks.alpha}>
        <input id="reset-alpha" value={model.values.alpha} />
      </FormItem>
      <FormItem shouldUpdate noStyle render={observe} onReset={callbacks.observer} />
      <FormItem name="beta" noStyle onReset={callbacks.beta}>
        <input id="reset-beta" value={model.values.beta} />
      </FormItem>
      <FormItem name={['group', 'child']} hidden onReset={callbacks.child}>
        <input id="reset-child" value={model.values.group.child} />
      </FormItem>
      <FormItem label="Decoration" onReset={callbacks.decorative}>
        <span id="reset-decorative">Decorative item</span>
      </FormItem>
    </Form>
    <Form form={nested} component={false}>
      <FormItem name="outer" onReset={() => nestedOrder.push('outer')}>
        <div>
          <FormItem name="inner" onReset={() => nestedOrder.push('inner')}>
            <input aria-label="Inner field" value={nested.values.inner} />
          </FormItem>
        </div>
      </FormItem>
      <FormItem noStyle shouldUpdate render={nestedObserver}
        onReset={() => nestedOrder.push('observer')} />
    </Form>
  </ConfigProvider>
  <output aria-label="Field reset trace">{report}</output>
  <button type="button" onclick={resetNested}>Reset nested items</button>
  <output aria-label="Nested reset order">{JSON.stringify(nestedOrder)}</output>
</section>
