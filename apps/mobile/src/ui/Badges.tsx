import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { Badge } from '@glidr/data';
import { colors, stroke, TALL } from '../theme';
import { Icon, type IconName } from './Icon';
import { Small, T } from './T';

const SIZE = 64;
const RING = 2.5;
const RADIUS = (SIZE - RING) / 2;
const AROUND = 2 * Math.PI * RADIUS;

const LOOKS: Record<Badge['id'], { icon: IconName; fill: string; on: string }> = {
  started: { icon: 'starFull', fill: colors.red, on: colors.white },
  corelord: { icon: 'crownFull', fill: colors.yellow, on: colors.ink },
  wordsmith: { icon: 'pencilFull', fill: colors.blue, on: colors.white },
  enabler: { icon: 'megaphoneFull', fill: colors.ink, on: colors.paper },
};

export function Badges({ badges }: { badges: Badge[] }) {
  const [shown, setShown] = useState<Badge['id'] | null>(null);
  const detail = badges.find(({ id }) => id === shown);
  if (badges.length === 0) return <View style={{ height: 24 }} />;

  return (
    <View style={{ marginTop: 28, maxWidth: 420 }}>
      <View style={{ flexDirection: 'row' }}>
        {badges.map(({ id, name, how, count, target }) => {
          const { icon, fill, on } = LOOKS[id];
          const isEarned = count >= target;
          return (
            <Pressable
              key={id}
              testID={`badge-${id}`}
              role="button"
              aria-label={`${name}. ${how} ${progressOf(count, target)}`}
              onPress={() => setShown(id)}
              onHoverIn={() => setShown(id)}
              onHoverOut={() => setShown(null)}
              style={{ width: '25%', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}
            >
              <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: isEarned ? fill : colors.well }}>
                {!isEarned && (
                  <Svg width={SIZE} height={SIZE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
                    <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={colors.line} strokeWidth={RING} />
                    {count > 0 && <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={colors.mid} strokeWidth={RING} strokeDasharray={[(AROUND * count) / target, AROUND]} />}
                  </Svg>
                )}
                <Icon name={icon} size="l" color={isEarned ? on : colors.line} />
              </View>
              <T size="tiny" weight="medium" color={isEarned ? colors.ink : colors.mid} style={{ textAlign: 'center', lineHeight: 16 }}>{name}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={{ minHeight: TALL, justifyContent: 'center' }} aria-live="polite">
        {detail && <Small>{detail.how} {progressOf(detail.count, detail.target)}</Small>}
      </View>
    </View>
  );
}

function progressOf(count: number, target: number): string {
  return count >= target ? 'Done.' : `${count} of ${target} so far.`;
}
