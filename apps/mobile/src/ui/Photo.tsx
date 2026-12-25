const ahead = { rootMargin: '160px 0px', scrollMargin: '160px 0px' };
const nearby = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries, observer) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting || !(target instanceof HTMLImageElement)) continue;
    observer.unobserve(target);
    target.src = target.dataset.url!;
  }
}, ahead);

function observe(image: HTMLImageElement | null) {
  if (!image || !nearby) return;
  nearby.observe(image);
  return () => nearby.unobserve(image);
}

export function Photo({ url, alt = '', eager, ready = true, onLoad }: {
  url: string; alt?: string; eager?: boolean; ready?: boolean; onLoad?: (ratio: number) => void;
}) {
  return (
    <img
      key={url}
      alt={alt}
      fetchPriority={eager ? 'high' : 'auto'}
      ref={eager ? undefined : observe}
      data-url={eager ? undefined : url}
      src={eager || !nearby ? url : undefined}
      onLoad={({ currentTarget }) => onLoad?.(currentTarget.naturalWidth / currentTarget.naturalHeight)}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: ready ? 1 : 0 }}
    />
  );
}
