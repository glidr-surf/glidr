import { useState, useEffect, useMemo } from 'react';
import { View, TextInput, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MagnifyingGlass } from 'phosphor-react-native';
import { useRouter } from 'expo-router';
import { GText } from '../src/components/GText';
import { Chips } from '../src/components/Chips';
import { BoardTypeTag } from '../src/components/BoardTypeTag';
import { Stars } from '../src/components/Stars';
import { filterShapers } from '../src/utils/searchFilter';
import { colors } from '../src/theme/colors';
import { spacing } from '../src/theme/spacing';
import { fonts } from '../src/theme/typography';
import { BOARD_TYPES } from '../src/theme/boardTypes';
import { getShapers } from '@glidr/data';
import type { BoardType, Shaper } from '@glidr/data';
import { supabase } from '../src/lib/supabase';
import { useBoardSearch } from '../src/lib/useBoardSearch';
import { useAuth } from '../src/context/AuthContext';

const FILTER_OPTIONS = ['ALL', ...BOARD_TYPES];

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [shapers, setShapers] = useState<Shaper[]>([]);
  const { requireAuth } = useAuth();
  const { boards, loading, error } = useBoardSearch(query, typeFilter === 'ALL' ? undefined : (typeFilter as BoardType));

  useEffect(() => {
    getShapers(supabase).then(setShapers).catch(() => {});
  }, []);

  const matchedShapers = useMemo(() => filterShapers(shapers, query), [shapers, query]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.bar}>
        <View style={styles.input}>
          <MagnifyingGlass size={18} color={colors.textLight} weight="bold" />
          <TextInput
            testID="search-input"
            style={styles.field}
            value={query}
            onChangeText={setQuery}
            placeholder="SEARCH BOARDS, SHAPERS..."
            placeholderTextColor={colors.textLight}
            autoFocus
          />
        </View>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <GText variant="label" color={colors.red}>CANCEL</GText>
        </Pressable>
      </View>

      <View style={styles.filters}>
        <Chips options={FILTER_OPTIONS} selected={typeFilter} onSelect={setTypeFilter} />
      </View>

      <ScrollView contentContainerStyle={styles.results} keyboardShouldPersistTaps="handled">
        {matchedShapers.map((s) => (
          <Pressable key={s.id} style={styles.row} onPress={() => router.push(`/shaper/${s.id}`)}>
            <GText variant="bodyM">{s.name}</GText>
            {s.location && <GText variant="caption">{s.location}</GText>}
          </Pressable>
        ))}
        {boards.map((b) => (
          <Pressable key={b.id} style={styles.row} onPress={() => router.push(`/board/${b.id}`)}>
            <BoardTypeTag type={b.type} size="sm" />
            <View style={styles.rowText}>
              <GText variant="bodyM">{b.name}</GText>
              <GText variant="caption">{b.shaper}</GText>
            </View>
            <Stars rating={b.rating} size={14} />
          </Pressable>
        ))}
        {!loading && boards.length === 0 && matchedShapers.length === 0 && (
          <View style={styles.empty}><GText variant="bodyM" color={colors.textMid}>{error ? "Couldn't search just now." : 'Nothing found.'}</GText></View>
        )}
        {!loading && !error && (
          <Pressable style={styles.empty} onPress={() => requireAuth(() => router.push('/add-board'))} accessibilityRole="button">
            <GText variant="label" color={colors.red}>CAN'T FIND IT? ADD IT →</GText>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.lg },
  input: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.borderSoft, borderRadius: 10, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  field: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 1, color: colors.text, padding: 0 },
  filters: { paddingVertical: spacing.md },
  results: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  rowText: { flex: 1, gap: 2 },
  empty: { padding: spacing.xl, alignItems: 'center' },
});
