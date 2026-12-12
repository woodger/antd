// Keep the reference intact. Only Dropdown documents separate raw and resolved callback inputs.
import reference from '../../reference/ant-design-overlay-semantic.json' with { type: 'json' };

/** Local Dropdown callbacks see input props, whereas provider callbacks see resolved defaults. */
export const semanticCases = reference.cases.map(({ name, calls }) => {
  if (name !== 'Dropdown') return { name, calls };

  const separate = calls.map(call => call.callback.startsWith('local.')
    ? { ...call, info: 4, props: 5 }
    : call);
  return { name, calls: separate };
});
