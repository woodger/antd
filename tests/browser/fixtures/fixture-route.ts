/** Include the initial profile required by fixtures with multiple scenarios. */
export function fixtureHref(entry: { id: string; query?: string }) {
  const path = `?fixture=${entry.id}`;

  return entry.query ? `${path}&${entry.query}` : path;
}

/** Resolve only catalog entries, leaving scenario parameters to the selected fixture. */
export function resolveFixtureRoute<Entry extends { id: string }>(
  search: string,
  catalog: readonly Entry[]
) {
  const requested = new URLSearchParams(search).getAll('fixture');
  if (!requested.length || requested.length === 1 && requested[0] === 'all') {
    return { mode: 'all' } as const;
  }

  const entry = requested.length === 1 ? catalog.find(item => item.id === requested[0]) : undefined;

  return entry
    ? { mode: 'single', entry } as const
    : { mode: 'invalid', requested: requested.join(', ') } as const;
}
