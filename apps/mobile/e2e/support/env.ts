import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';

const running = globalThis as { glidrBackend?: ChildProcess };

export default async function start() {
  const backend = spawn('node', [path.resolve(__dirname, '../../../../packages/data/sim/serve.ts')], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit', 'ipc'],
  });
  running.glidrBackend = backend;
  const [line] = await Promise.race([
    once(backend.stdout!, 'data'),
    once(backend, 'exit').then(() => { throw new Error('The simulated backend did not start'); }),
  ]);
  const { url, anonKey, serviceKey, otp } = JSON.parse(String(line));
  process.env.EXPO_PUBLIC_SUPABASE_URL = url;
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = anonKey;
  process.env.TEST_SUPABASE_SERVICE_ROLE_KEY = serviceKey;
  process.env.TEST_OTP = otp;
}

export async function stop() {
  running.glidrBackend?.kill();
}
