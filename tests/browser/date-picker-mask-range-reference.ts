// Checks saved endpoint dates against the archived range-time-mask session. The Source
// captures stay intact and still determine the clock fields, events, and object identities.
import { strict as assert } from 'node:assert';
import { samples } from './date-picker-mask-cases.mjs';
import type { MaskAction } from './date-picker-mask-cases.mjs';
import type {
  MaskSourceDate, MaskSourceDatePath, MaskSourceInvocation, MaskSourceOwner
} from './date-picker-mask-reference.mjs';

interface Property {
  key: unknown;
  value?: unknown;
  get?: unknown;
  set?: unknown;
}

interface EncodedObject {
  $: string;
  properties: Property[];
}

interface RawNode {
  id: number;
  properties?: Property[];
}

interface RawGraph {
  root: unknown;
  objects: RawNode[];
}

interface SavedDate {
  fields: ReadonlyMap<string, number>;
  temporal: MaskSourceDate['temporal'];
}

interface SavedRangeDates {
  dates: ReadonlyMap<number, SavedDate>;
  extensions: RawNode;
}

const rangeTimeMask = samples.find(sample => sample.id === 'range-time-mask');

/** Reads the recorder's raw graph before traversing its saved object references. */
function rawGraph(value: unknown): RawGraph {
  assert(value !== null && typeof value === 'object' && 'root' in value
    && 'objects' in value && Array.isArray(value.objects));
  return { root: value.root, objects: value.objects };
}

/** Recognizes a recorder reference without interpreting it as a Date value. */
function reference(value: unknown): number | undefined {
  return value !== null && typeof value === 'object'
    && 'ref' in value && typeof value.ref === 'number' ? value.ref : undefined;
}

/** Reads a captured own property, including an explicitly recorded undefined. */
function property(node: { properties?: readonly Property[] }, key: string) {
  const entry = node.properties?.find(property => property.key === key);
  assert(entry, 'Expected recorded property ' + key);
  return entry.value;
}

/** Reads the Dayjs extension object retained when deriving a clock value from the endpoint. */
function dateExtensions(date: MaskSourceDate) {
  const graph = rawGraph(date.raw);
  const node = graph.objects.find(node => node.id === date.identity);
  assert(node && reference(graph.root) === node.id);
  const extensions = reference(property(node, '$x'));
  const saved = graph.objects.find(node => node.id === extensions);
  assert(saved);
  return saved;
}

/** Computes the exact saved day and preserves the time and other fields from the Source edit. */
function savedDay(parsed: MaskSourceDate, end: MaskSourceDate): SavedDate {
  const { iso, valid, utcOffset, fields } = parsed.temporal;
  assert(valid && iso !== null && iso.startsWith('2024-06-10T') && utcOffset === 0);
  assert(end.temporal.valid && end.temporal.iso && end.temporal.utcOffset === 0);
  const [year, month, day] = end.temporal.fields;
  assert(year !== null && month !== null && day !== null);
  const expectedIso = end.temporal.iso.slice(0, 10) + iso.slice(10);
  const expected = new Date(expectedIso);

  return {
    fields: new Map([['$y', year], ['$M', month], ['$D', day], ['$W', expected.getUTCDay()]]),
    temporal: {
      ...parsed.temporal, iso: expectedIso, epoch: expected.getTime(),
      fields: [year, month, day, fields[3], fields[4], fields[5], fields[6]]
    }
  };
}

/** Uses calendar callbacks from this observed prefix to identify parsed end drafts by identity. */
export function readSavedMaskRangeDates(owner: MaskSourceOwner): SavedRangeDates | undefined {
  if (owner.id !== 'range-time-mask') {
    return;
  }
  assert(rangeTimeMask);
  const { initialStart, initialEnd } = owner.authoredDates;
  const dates = new Map<number, SavedDate>();
  for (const call of owner.callbacks) {
    const action: MaskAction | undefined = rangeTimeMask.actions[call.actionIndex];
    if (call.name !== 'calendar' || action?.type !== 'input-type' && action?.type !== 'mask-edit') {
      continue;
    }
    assert.equal(action.index, 1);
    assert(hasProperties(call.encodedArguments));
    assert.deepEqual(property(call.encodedArguments, '2'), {
      $: 'object', properties: [{ key: 'range', value: 'end' }]
    });
    assert.deepEqual(call.dates.map(entry => entry.path), [[0, 0], [0, 1]]);
    const [start, end] = call.dates;
    assert.equal(start.value.identity, initialStart.identity);
    assert(!end.value.sameAsAuthored.initialEnd);
    assert(!dates.has(end.value.identity));
    dates.set(end.value.identity, savedDay(end.value, initialEnd));
  }
  if (dates.size > 0) {
    return { dates, extensions: dateExtensions(initialEnd) };
  }
}

/** Narrows encoded arrays and objects while leaving authored objects and aliases opaque. */
function hasProperties(value: unknown): value is EncodedObject {
  return value !== null && typeof value === 'object' && '$' in value
    && (value.$ === 'object' || value.$ === 'array')
    && 'properties' in value && Array.isArray(value.properties);
}

/** Updates only the four calendar fields of the Date at an annotated argument or model path. */
function encodedAt(
  value: unknown, path: readonly (string | number)[], fields: SavedDate['fields']
): unknown {
  if (!hasProperties(value)) {
    // An alias still references the checked first occurrence of this Date in the same encoding.
    assert(value !== null && typeof value === 'object' && '$' in value && value.$ === 'alias'
      && 'index' in value && typeof value.index === 'number'
      && Number.isSafeInteger(value.index) && value.index >= 0);
    return value;
  }
  if (path.length) {
    const [key, ...tail] = path;
    property(value, String(key));
    return {
      ...value,
      properties: value.properties.map(entry => entry.key === String(key)
        ? { ...entry, value: encodedAt(entry.value, tail, fields) } : entry)
    };
  }
  return { ...value, properties: changedFields(value.properties, fields) };
}

/** Preserves the property order and descriptors recorded for the edited Dayjs value. */
function changedFields(properties: readonly Property[], fields: SavedDate['fields']): Property[] {
  return properties.map(entry => typeof entry.key === 'string' && fields.has(entry.key)
    ? { ...entry, value: fields.get(entry.key) } : entry);
}

/** Reuses the saved Dayjs extension object and retains the identities of the parsed Dayjs and Date. */
function withSavedRawDates(value: unknown, saved: SavedRangeDates): unknown {
  const graph = rawGraph(value);
  const discarded = new Set<number>();
  const objects = graph.objects.map(node => {
    const adjusted = saved.dates.get(node.id);
    if (adjusted === undefined) {
      return node;
    }
    const oldID = reference(property(node, '$x'));
    const old = graph.objects.find(node => node.id === oldID);
    assert(old && old.id !== saved.extensions.id);
    assert.deepEqual(old, { ...saved.extensions, id: old.id });
    discarded.add(old.id);
    const properties = changedFields(node.properties ?? [], adjusted.fields);
    return {
      ...node,
      properties: properties.map(entry => entry.key === '$x'
        ? { ...entry, value: { ref: saved.extensions.id } } : entry)
    };
  });
  if (discarded.size === 0) {
    return value;
  }
  assert(!discarded.has(reference(graph.root) ?? 0));
  const retained = objects.filter(node => !discarded.has(node.id));
  for (const node of retained) {
    for (const entry of node.properties ?? []) {
      for (const value of [entry.value, entry.get, entry.set]) {
        assert(!discarded.has(reference(value) ?? 0), 'No other Date owns the discarded extension');
      }
    }
  }
  if (!retained.some(node => node.id === saved.extensions.id)) {
    retained.push(saved.extensions);
  }
  return { ...graph, objects: retained };
}

/** Applies the saved calendar day at known Date paths while retaining the recorder's encoding. */
function withSavedEncodedDates(
  value: unknown, dates: readonly MaskSourceDatePath[], saved: SavedRangeDates, prefix: string[] = []
) {
  let result = value;
  for (const { path, value: date } of dates) {
    const adjusted = saved.dates.get(date.identity);
    if (adjusted) {
      result = encodedAt(result, [...prefix, ...path], adjusted.fields);
    }
  }
  return result;
}

/** Updates the independently verified temporal fields for the recorded Date annotation. */
function withSavedDates(dates: readonly MaskSourceDatePath[], saved: SavedRangeDates) {
  return dates.map(entry => {
    const adjusted = saved.dates.get(entry.value.identity);
    if (adjusted === undefined) {
      return entry;
    }
    const value = {
      ...entry.value,
      encoded: encodedAt(entry.value.encoded, [], adjusted.fields),
      raw: withSavedRawDates(entry.value.raw, saved),
      temporal: adjusted.temporal
    };
    return { ...entry, value };
  });
}

/** Checks the saved date wherever the captured callback or validation argument reuses the draft. */
export function withSavedMaskRangeInvocation<Call extends MaskSourceInvocation>(
  call: Call, saved: SavedRangeDates
): Call {
  if (!call.dates.some(date => saved.dates.has(date.value.identity))) {
    return call;
  }
  return {
    ...call,
    encodedArguments: withSavedEncodedDates(call.encodedArguments, call.dates, saved),
    rawArguments: withSavedRawDates(call.rawArguments, saved),
    dates: withSavedDates(call.dates, saved)
  };
}

/** Provides a comparison view of the same owner, retaining the original captured model graph. */
export function withSavedMaskRangeOwner(owner: MaskSourceOwner, saved: SavedRangeDates): MaskSourceOwner {
  return {
    ...owner,
    model: withSavedEncodedDates(owner.model, owner.modelDates, saved),
    rawModel: withSavedRawDates(owner.rawModel, saved),
    modelDates: withSavedDates(owner.modelDates, saved),
    authoredProps: withSavedEncodedDates(owner.authoredProps, owner.modelDates, saved, ['value']),
    rawAuthoredProps: withSavedRawDates(owner.rawAuthoredProps, saved),
    callbacks: owner.callbacks.map(call => withSavedMaskRangeInvocation(call, saved))
  };
}
