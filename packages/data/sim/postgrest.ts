import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const VERSION = 'v16.8';
const BUILDS: Record<string, { asset: string; sha256: string }> = {
  'darwin-arm64': {
    asset: 'macos-aarch64',
    sha256: '44d414776e6f3f2ee0082557e7bfbc63fbebe258431a6de6a71d4d010033bcad',
  },
  'linux-x64': {
    asset: 'linux-static-x86-64',
    sha256: 'b71a3d14938c9539d04080d14ecfb21bf2ee010feb8f20261abd38eabcaf2fac',
  },
};

export async function postgrestBinary(): Promise<string> {
  const cache = path.join(homedir(), '.cache', 'glidr');
  const binary = path.join(cache, `postgrest-${VERSION}`);
  if (existsSync(binary)) return binary;

  const build = BUILDS[`${process.platform}-${process.arch}`];
  if (!build) throw new Error(`No pinned PostgREST build for ${process.platform}-${process.arch}`);
  const url = `https://github.com/PostgREST/postgrest/releases/download/${VERSION}/postgrest-${VERSION}-${build.asset}.tar.xz`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Downloading PostgREST failed: ${res.status}`);
  const archive = Buffer.from(await res.arrayBuffer());
  const sha256 = createHash('sha256').update(archive).digest('hex');
  if (sha256 !== build.sha256) throw new Error(`PostgREST checksum mismatch: ${sha256}`);

  const staging = path.join(cache, `staging-${process.pid}`);
  mkdirSync(staging, { recursive: true });
  writeFileSync(path.join(staging, 'postgrest.tar.xz'), archive);
  execFileSync('tar', ['xf', 'postgrest.tar.xz'], { cwd: staging });
  renameSync(path.join(staging, 'postgrest'), binary);
  rmSync(staging, { recursive: true });
  return binary;
}
