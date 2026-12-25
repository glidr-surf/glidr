import { useState } from 'react';
import { View } from 'react-native';
import type { Span } from '@glidr/data';
import { SCALES, type Scale } from '../lib/sizes';
import { useBoards } from '../lib/useBoards';
import { BOARD_TYPES, plural } from '../lib/words';
import { Button, TextButton } from '../ui/Button';
import { Picks } from '../ui/Picks';
import { RangeSlider } from '../ui/RangeSlider';
import { Small } from '../ui/T';
import { Ask, Frame } from './Frame';
import { useSheet, type Narrowing } from './SheetContext';

export function Filter({ search, narrowing, onChange }: { search: string; narrowing: Narrowing; onChange: (narrowing: Narrowing) => void }) {
  const { close } = useSheet();
  const [now, setNow] = useState(narrowing);
  const { boards, status, ...rest } = useBoards({ search, ...now });
  const { type, sizes } = now;
  const isNarrowed = Boolean(type) || Object.keys(sizes).length > 0;
  const total = 'total' in rest ? rest.total : undefined;
  const hasMore = total === undefined && 'hasMore' in rest && rest.hasMore;

  const change = (next: Narrowing) => { setNow(next); onChange(next); };
  const measure = ({ measure: key }: Scale, span: Span) => {
    const { [key]: _old, ...others } = sizes;
    change({ type, sizes: span.from === undefined && span.to === undefined ? others : { ...others, [key]: span } });
  };

  const label = status !== 'ready' ? 'Show boards'
    : boards.length === 0 ? 'Nothing fits'
      : hasMore ? `Show ${boards.length}+ boards` : `Show ${plural(total ?? boards.length, 'board')}`;

  return (
    <Frame
      title="Filter"
      foot={<Button testID="filter-done" label={label} disabled={status === 'ready' && boards.length === 0} onPress={close} />}
    >
      <Ask title="What kind?" first>
        <Picks options={BOARD_TYPES} picked={type ? [type] : []} onPick={(one) => change({ sizes, type: one === type ? undefined : one })} />
      </Ask>
      {SCALES.map((scale) => (
        <Ask key={scale.measure}>
          <RangeSlider scale={scale} value={sizes[scale.measure] ?? {}} onChange={(span) => measure(scale, span)} />
        </Ask>
      ))}
      <Small>Sizes are the shaper's stock sizes. Boards without any listed drop out.</Small>
      <View style={{ minHeight: 44 }}>
        {isNarrowed && <TextButton testID="filter-clear" onPress={() => change({ sizes: {} })}>Clear it all</TextButton>}
      </View>
    </Frame>
  );
}
