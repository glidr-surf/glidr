import { useEffect, useState } from 'react';
import { Modal, View, TextInput, Pressable, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { GText } from './GText';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { fonts } from '../theme/typography';

type Login =
  | { step: 'email'; email: string; status: 'ready' | 'sending' | 'send-failed' }
  | { step: 'code'; email: string; code: string; status: 'ready' | 'sending' | 'send-failed' | 'verifying' | 'verify-failed' };

const BLANK: Login = { step: 'email', email: '', status: 'ready' };

const PROBLEMS: Partial<Record<Login['status'], string>> = {
  'send-failed': "Couldn't send the code. Check the email or try again in a bit.",
  'verify-failed': 'That code did not check out. Try again.',
};

export function AuthModal() {
  const { isAuthModalVisible, hideAuthModal, sendCode, verifyCode } = useAuth();
  const router = useRouter();

  const [login, setLogin] = useState(BLANK);
  const busy = login.status === 'sending' || login.status === 'verifying';
  const problem = PROBLEMS[login.status];

  const close = () => { setLogin(BLANK); hideAuthModal(); };

  useEffect(() => {
    let open = true;
    if (login.status === 'sending') {
      sendCode(login.email.trim()).then(
        () => open && setLogin({ step: 'code', email: login.email, code: login.step === 'code' ? login.code : '', status: 'ready' }),
        () => open && setLogin({ ...login, status: 'send-failed' }),
      );
    }
    if (login.status === 'verifying') {
      verifyCode(login.email.trim(), login.code.trim()).then(
        ({ needsUsername }) => {
          if (!open) return;
          close();
          if (needsUsername) router.push('/username-picker');
        },
        () => open && setLogin({ ...login, status: 'verify-failed' }),
      );
    }
    return () => { open = false; };
  }, [login]);

  return (
    <Modal visible={isAuthModalVisible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <Pressable style={styles.overlay} onPress={close}>
          <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />

          <GText variant="displayM" style={styles.title}>JOIN THE LINEUP</GText>

          {login.step === 'email' ? (
            <>
              <GText variant="bodyM" color={colors.textMid} style={styles.subtitle}>
                Drop your email. We'll send a code — no passwords, no faff.
              </GText>
              <TextInput
                style={styles.input}
                value={login.email}
                onChangeText={(email) => !busy && setLogin({ ...login, email })}
                placeholder="you@example.com"
                placeholderTextColor={colors.textLight}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                inputMode="email"
              />
              <Pressable style={[styles.cta, (!login.email || busy) && styles.ctaDisabled]} onPress={() => setLogin({ ...login, status: 'sending' })} disabled={!login.email || busy}>
                {busy ? <ActivityIndicator color={colors.white} /> : <GText variant="label" color={colors.white}>SEND CODE</GText>}
              </Pressable>
            </>
          ) : (
            <>
              <GText variant="bodyM" color={colors.textMid} style={styles.subtitle}>
                Enter the 6-digit code we sent to {login.email}.
              </GText>
              <TextInput
                style={[styles.input, styles.codeInput]}
                value={login.code}
                onChangeText={(code) => !busy && setLogin({ ...login, code })}
                placeholder="123456"
                placeholderTextColor={colors.textLight}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={6}
              />
              <Pressable style={[styles.cta, (login.code.length < 6 || busy) && styles.ctaDisabled]} onPress={() => setLogin({ ...login, status: 'verifying' })} disabled={login.code.length < 6 || busy}>
                {busy ? <ActivityIndicator color={colors.white} /> : <GText variant="label" color={colors.white}>VERIFY</GText>}
              </Pressable>
              <Pressable onPress={() => setLogin({ ...login, status: 'sending' })} disabled={busy}>
                <GText variant="caption" color={colors.red} style={styles.resend}>RESEND CODE</GText>
              </Pressable>
            </>
          )}

          {problem && <GText variant="caption" color={colors.red} style={styles.error}>{problem}</GText>}

          <GText variant="caption" color={colors.textLight} style={styles.footer}>
            By continuing, you agree to our Terms and Privacy Policy.
          </GText>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(26,23,20,0.85)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: spacing.xl, gap: spacing.md },
  handle: { width: 40, height: 4, backgroundColor: colors.borderSoft, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.sm },
  title: { textAlign: 'center', marginBottom: spacing.xs },
  subtitle: { textAlign: 'center', marginBottom: spacing.sm },
  input: {
    borderWidth: 2, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.text,
  },
  codeInput: { textAlign: 'center', letterSpacing: 8, fontSize: 24 },
  cta: { backgroundColor: colors.red, paddingVertical: spacing.md, alignItems: 'center' },
  ctaDisabled: { opacity: 0.3 },
  resend: { textAlign: 'center', marginTop: spacing.xs },
  error: { textAlign: 'center' },
  footer: { textAlign: 'center', marginTop: spacing.xs },
});
