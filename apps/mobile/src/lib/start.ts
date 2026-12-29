const LONGEST_WAIT_MS = 1000;

export function takeOver(): void {
  const start = document.getElementById?.('start');
  const root = document.getElementById?.('root');
  if (!start || !root) return;
  const until = performance.now() + LONGEST_WAIT_MS;
  const isHome = location.pathname === '/';
  const look = () => {
    const photo = root.querySelector<HTMLImageElement>('img[fetchpriority=high]');
    const isReady = isHome || !root.querySelector('[aria-busy=true]') && (!photo || photo.style.opacity === '1');
    if (isReady || performance.now() > until) start.remove();
    else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
