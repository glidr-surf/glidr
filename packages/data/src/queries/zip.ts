const utf8 = new TextEncoder();
const limit = 0xffffffff;
const checksums = Uint32Array.from({ length: 256 }, (_, byte) => {
  for (let bit = 0; bit < 8; bit++) byte = (byte >>> 1) ^ (byte & 1 ? 0xedb88320 : 0);
  return byte;
});

async function crc32(body: Blob): Promise<number> {
  let crc = -1;
  const reader = body.stream().getReader();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return ~crc >>> 0;
      for (let i = 0; i < value.length; i++) crc = (crc >>> 8) ^ checksums[(crc ^ value[i]) & 255];
    }
  } finally { reader.releaseLock(); }
}

class Header {
  private at = 0;
  private readonly view: DataView<ArrayBuffer>;
  constructor(size: number) { this.view = new DataView(new ArrayBuffer(size)); }
  get bytes() { return this.view.buffer; }
  short(value: number) { this.view.setUint16(this.at, value, true); this.at += 2; }
  int(value: number) { this.view.setUint32(this.at, value, true); this.at += 4; }
  long(value: number) { this.view.setBigUint64(this.at, BigInt(value), true); this.at += 8; }
}

export async function zip(entries: AsyncIterable<{ name: string; body: Blob }>): Promise<Blob> {
  const files: BlobPart[] = [], directory: BlobPart[] = [];
  let at = 0, count = 0;
  for await (const { name, body } of entries) {
    const path = utf8.encode(name), size = body.size, crc = await crc32(body);
    if (path.length > 65535) throw new Error('Photo filename is too long to export');
    for (const central of [false, true]) {
      const bigSize = size >= limit, bigOffset = central && at >= limit;
      const extra = (bigSize ? 16 : 0) + (bigOffset ? 8 : 0);
      const h = new Header(central ? 46 : 30);
      h.int(central ? 0x02014b50 : 0x04034b50);
      if (central) h.short(45);
      h.short(extra ? 45 : 20); h.short(0x800); h.short(0); h.short(0); h.short(33);
      h.int(crc); h.int(Math.min(size, limit)); h.int(Math.min(size, limit));
      h.short(path.length); h.short(extra ? extra + 4 : 0);
      if (central) { h.short(0); h.short(0); h.short(0); h.int(0); h.int(Math.min(at, limit)); }
      const parts = central ? directory : files;
      parts.push(h.bytes, path);
      if (extra) {
        const field = new Header(extra + 4);
        field.short(1); field.short(extra);
        if (bigSize) { field.long(size); field.long(size); }
        if (bigOffset) field.long(at);
        parts.push(field.bytes);
      }
    }
    files.push(body);
    at += 30 + path.length + (size >= limit ? 20 : 0) + size;
    count++;
  }
  const central = new Blob(directory);
  files.push(central);
  if (count >= 65535 || at >= limit || central.size >= limit) {
    const h = new Header(76);
    h.int(0x06064b50); h.long(44); h.short(45); h.short(45); h.int(0); h.int(0);
    h.long(count); h.long(count); h.long(central.size); h.long(at);
    h.int(0x07064b50); h.int(0); h.long(at + central.size); h.int(1);
    files.push(h.bytes);
  }
  const end = new Header(22);
  end.int(0x06054b50); end.short(0); end.short(0); end.short(Math.min(count, 65535)); end.short(Math.min(count, 65535));
  end.int(Math.min(central.size, limit)); end.int(Math.min(at, limit)); end.short(0);
  files.push(end.bytes);
  return new Blob(files, { type: 'application/zip' });
}
