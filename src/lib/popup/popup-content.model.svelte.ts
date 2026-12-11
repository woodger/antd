// Retains authored popup content independently of the surface and its motion.

/** Keeps the accepted payload until the popup can refresh, is removed, or remounts. */
export function usePopupContentCache<Content extends object>(
  getContent: () => Content,
  isRendered: () => boolean,
  canRefresh: () => boolean,
  capture: (content: Content) => Content,
  getRevision?: () => number
) {
  const current = $derived.by(getContent);
  let retained = $state.raw<Content>();
  let revision: number | undefined;

  $effect.pre(() => {
    const nextRevision = getRevision?.();
    const remounted = nextRevision !== revision;
    revision = nextRevision;

    if (!isRendered()) {
      retained = undefined;
    }
    else if (canRefresh() || retained === undefined || remounted) {
      retained = capture(current);
    }
  });

  /** Uses the original references while live so active bindings and handlers see their owner. */
  return () => canRefresh() || retained === undefined ? current : retained;
}
