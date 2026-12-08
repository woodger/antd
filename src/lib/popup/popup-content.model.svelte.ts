// Retains authored popup content independently of the surface and its motion.

/** Keeps the last accepted payload until the popup can refresh or its content is removed. */
export function usePopupContentCache<Content extends object>(
  getContent: () => Content,
  isRendered: () => boolean,
  canRefresh: () => boolean,
  capture: (content: Content) => Content
) {
  const current = $derived.by(getContent);
  let retained = $state.raw<Content>();

  $effect.pre(() => {
    if (!isRendered()) {
      retained = undefined;
    }
    else if (canRefresh() || retained === undefined) {
      retained = capture(current);
    }
  });

  /** Uses the original references while live so active bindings and handlers see their owner. */
  return () => canRefresh() || retained === undefined ? current : retained;
}
