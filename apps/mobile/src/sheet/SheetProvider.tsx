import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import type { Draft } from '../lib/draft';
import { colors, radius } from '../theme';
import { T } from '../ui/T';
import { useLayout } from '../ui/useLayout';
import { AddBoard } from './AddBoard';
import { Compare } from './Compare';
import { Done } from './Done';
import { Filter } from './Filter';
import { Find } from './Find';
import { PickFin } from './PickFin';
import { Rate } from './Rate';
import { RateFin } from './RateFin';
import { Settings } from './Settings';
import { SheetContext, useSheet, type Next, type Sheet } from './SheetContext';
import { SignIn } from './SignIn';

const TOAST_MS = 2400;

function FindFin() {
  const { open } = useSheet();
  return <PickFin title="Which fins?" onPick={(fin) => open({ step: 'rate-fin', fin })} />;
}

function Step({ sheet }: { sheet: Sheet }) {
  switch (sheet.step) {
    case 'find': return <Find />;
    case 'compare': return <Compare {...sheet} />;
    case 'add': return <AddBoard {...sheet} />;
    case 'filter': return <Filter {...sheet} />;
    case 'rate': return <Rate key={sheet.boardId} {...sheet} />;
    case 'find-fin': return <FindFin />;
    case 'rate-fin': return <RateFin {...sheet} />;
    case 'done': return <Done {...sheet} />;
    case 'sign-in': return <SignIn {...sheet} />;
    case 'settings':
    case 'size': return <Settings {...sheet} />;
  }
}

export function SheetProvider({ children }: { children: ReactNode }) {
  const { auth, enter } = useAuth();
  const { wide, height, top } = useLayout();
  const [state, setState] = useState<{ visible: boolean; sheet: Sheet }>({ visible: false, sheet: { step: 'find' } });
  const [toast, setToast] = useState('');
  const [drafts] = useState(() => new Map<string, Draft>());
  const opener = useRef(0);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const open = (sheet: Sheet) => { opener.current++; setState({ visible: true, sheet }); };
  const close = () => setState((now) => ({ ...now, visible: false }));

  const asMember = async (action: Next) => {
    const now = auth.status === 'member' || auth.status === 'guest' ? auth : await enter();
    if (now.status === 'member') return action(now.user, now.isNew);
    if (now.status !== 'guest') return setToast("Can't reach Glidr. Check your connection.");
    open({ step: 'sign-in', why: 'return', then: (user, isNew) => { close(); return action(user, isNew); } });
  };

  return (
    <SheetContext.Provider value={{ open, close, say: setToast, asMember, drafts }}>
      {children}
      {toast !== '' && (
        <View style={styles.toast} role="status"><T size="small" weight="strong" color={colors.paper}>{toast}</T></View>
      )}
      <Modal visible={state.visible} transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={close}>
        <View style={[styles.veil, { paddingTop: top }, wide && styles.centred]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} aria-label="Close" />
          <View style={[styles.sheet, wide ? styles.dialog : styles.drawer, { maxHeight: Math.min(860, height * 0.92) }]}>
            <Step key={opener.current} sheet={state.sheet} />
          </View>
        </View>
      </Modal>
    </SheetContext.Provider>
  );
}

const styles = StyleSheet.create({
  veil: { flex: 1, backgroundColor: colors.veil, justifyContent: 'flex-end' },
  centred: { justifyContent: 'center', alignItems: 'center' },
  sheet: { backgroundColor: colors.paper, overflow: 'hidden', flexShrink: 1 },
  drawer: { borderTopLeftRadius: radius.poster, borderTopRightRadius: radius.poster },
  dialog: { width: 520, borderRadius: radius.poster },
  toast: { position: 'absolute', bottom: 104, alignSelf: 'center', backgroundColor: colors.ink, paddingVertical: 12, paddingHorizontal: 20, borderRadius: radius.round, zIndex: 60 },
});
