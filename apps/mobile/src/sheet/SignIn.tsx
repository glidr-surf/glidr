import { useState } from 'react';
import type { Surfer } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { colors, display, fonts } from '../theme';
import { Button, TextButton } from '../ui/Button';
import { PolicyLinks } from '../ui/Community';
import { useMe } from './useMe';
import { Small, T } from '../ui/T';
import { Field, Frame } from './Frame';

const CODE_LENGTH = 6;

type Login =
  | { step: 'email'; status: 'ready' | 'sending'; problem?: string }
  | { step: 'code'; status: 'ready' | 'checking'; code: string; problem?: string }
  | { step: 'profile'; user: Surfer }
  | { step: 'finishing'; user: Surfer; isNew: boolean; status: 'working' | 'failed' };

export function SignIn({ why, then }: { why: 'post' | 'return'; then: (user: Surfer, isNew: boolean) => void | Promise<void> }) {
  const { sendCode, verifyCode } = useAuth();
  const [email, setEmail] = useState('');
  const [login, setLogin] = useState<Login>({ step: 'email', status: 'ready' });
  const address = email.trim();

  const send = async () => {
    if (!/^\S+@\S+\.\S+$/.test(address)) return setLogin({ step: 'email', status: 'ready', problem: 'That email looks off.' });
    setLogin({ step: 'email', status: 'sending' });
    await sendCode(address).then(
      () => setLogin({ step: 'code', status: 'ready', code: '' }),
      () => setLogin({ step: 'email', status: 'ready', problem: "Couldn't send the code. Try again in a minute." }),
    );
  };

  const finish = async (user: Surfer, isNew: boolean) => {
    setLogin({ step: 'finishing', user, isNew, status: 'working' });
    try {
      await then(user, isNew);
    } catch {
      setLogin({ step: 'finishing', user, isNew, status: 'failed' });
    }
  };

  const enterCode = async (typed: string) => {
    const code = typed.replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (code.length < CODE_LENGTH) return setLogin({ step: 'code', status: 'ready', code });
    setLogin({ step: 'code', status: 'checking', code });
    try {
      const auth = await verifyCode(address, code);
      if (auth.status === 'member' && auth.isNew) setLogin({ step: 'profile', user: auth.user });
      else if (auth.status === 'member') await finish(auth.user, false);
      else setLogin({ step: 'code', status: 'ready', code: '', problem: "Can't reach Glidr. Check your connection." });
    } catch {
      setLogin({ step: 'code', status: 'ready', code: '', problem: "That code didn't work. Have another look." });
    }
  };

  if (login.step === 'profile') return <NewProfile user={login.user} then={(user) => finish(user, true)} />;

  if (login.step === 'finishing') {
    return (
      <Frame title="You're in" foot={login.status === 'failed' && <Button label="Try again" onPress={() => finish(login.user, login.isNew)} />}>
        <T>{login.status === 'failed' ? "Signed you in, but the last bit didn't go through." : 'One sec.'}</T>
      </Frame>
    );
  }

  if (login.step === 'code') {
    return (
      <Frame title="Check your email">
        <T style={{ marginBottom: 16 }}>Enter the six digits we sent to {address}.</T>
        <Field
          testID="code"
          aria-label="Six digit code"
          value={login.code}
          onChangeText={enterCode}
          editable={login.status === 'ready'}
          problem={login.problem}
          inputMode="numeric"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={CODE_LENGTH}
          autoFocus
          style={{ height: 72, fontFamily: fonts.display, fontSize: display.s, letterSpacing: 12, textAlign: 'center' }}
        />
        <TextButton onPress={send}>Send it again</TextButton>
      </Frame>
    );
  }

  return (
    <Frame
      title={why === 'post' ? 'Sign in to post' : 'Sign in or join'}
      foot={<Button testID="send-code" label={login.status === 'sending' ? 'Sending' : 'Email me a code'} disabled={login.status === 'sending'} onPress={send} />}
    >
      <T style={{ marginBottom: 16 }}>
        {why === 'post' && 'Your rating is ready. '}Enter your email and we'll send you a six-digit code. No password.
      </T>
      <Field
        testID="email"
        label="Email"
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={send}
        problem={login.problem}
        placeholder="you@example.com"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
      />
      <Small style={{ marginTop: 12 }} color={colors.mid}>New here? The same code sets up your account.</Small>
      <Small>By continuing, you confirm you’re 13 or older and agree to the Terms. Read the Privacy notice before signing in.</Small>
      <PolicyLinks pages={['terms', 'privacy']} />
    </Frame>
  );
}

function NewProfile({ user, then }: { user: Surfer; then: (user: Surfer) => Promise<void> }) {
  const { status, save, nameField, sizeFields } = useMe(user);
  return <Frame title="Your public profile" foot={<Button testID="finish-signup" label={status === 'saving' ? 'Saving' : 'Continue'} disabled={status === 'saving'} onPress={async () => { const me = await save(); if (me) await then(me); }} />}>
    {nameField}
    {sizeFields}
  </Frame>;
}
