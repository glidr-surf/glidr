import { ANON_KEY, OTP, Platform, SERVICE_KEY } from './platform.ts';

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => process.exit(0));
process.once('disconnect', () => process.exit(0));

const platform = await Platform.start({ seed: true });
const { url } = await platform.listen(Number(process.env.PORT ?? 54321));
console.log(JSON.stringify({ url, anonKey: ANON_KEY, serviceKey: SERVICE_KEY, otp: OTP }));
