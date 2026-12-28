try {
  for (const old of ['catalogue', 'home', 'lineup', 'me', 'shapers']) localStorage.removeItem(`glidr/1/${old}`);
} catch {}
if (typeof caches !== 'undefined') void caches.delete('glidr-data').catch(() => undefined);
