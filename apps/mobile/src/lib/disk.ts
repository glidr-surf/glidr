const PREFIX = 'glidr/1/';

try { for (const old of ['catalogue', 'home']) localStorage.removeItem(PREFIX + old); } catch {}

export function readDisk<Value>(name: string): Value | undefined {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name) ?? '') as Value;
  } catch {
    return undefined;
  }
}

export function writeDisk(name: string, value: unknown): void {
  try {
    if (value === undefined) localStorage.removeItem(PREFIX + name);
    else localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    return;
  }
}
