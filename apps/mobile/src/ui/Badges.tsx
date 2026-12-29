import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { Badge } from '@glidr/data';
import { colors, radius, TOUCH } from '../theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';

const SIZE = 36;
const RING = 2;
const RADIUS = (SIZE - RING) / 2;
const AROUND = 2 * Math.PI * RADIUS;

const LOOKS: Record<Badge['id'], { icon: IconName; fill: string; on: string }> = {
  started: { icon: 'starFull', fill: colors.posterRed, on: colors.white },
  corelord: { icon: 'crownFull', fill: colors.yellow, on: colors.deep },
  wordsmith: { icon: 'pencilFull', fill: colors.posterBlue, on: colors.white },
  enabler: { icon: 'megaphoneFull', fill: colors.ink, on: colors.paper },
};

export function Badges({ badges }: { badges: Badge[] }) {
  const [shown, setShown] = useState<Badge['id'] | null>(null);
  const [hovered, setHovered] = useState<Badge['id'] | null>(null);
  const detail = badges.find(({ id }) => id === (hovered ?? shown)) ?? badges.find(({ count, target }) => count < target) ?? badges[0];
  if (badges.length === 0) return <View style={{ height: 20 }} />;

  return (
    <View style={styles.badges}>
      <View style={{ flexDirection: 'row', gap: 4, marginLeft: -4 }}>
        {badges.map(({ id, name, how, count, target }) => {
          const { icon, fill, on } = LOOKS[id];
          const isEarned = count >= target;
          return (
            <Pressable
              key={id}
              testID={`badge-${id}`}
              role="button"
              aria-label={`${name}. ${how} ${progressOf(count, target)}`}
              onPress={() => setShown(shown === id ? null : id)}
              aria-pressed={detail?.id === id}
              onHoverIn={() => setHovered(id)}
              onHoverOut={() => setHovered(null)}
              style={styles.touch}
            >
              <View style={[styles.medal, { backgroundColor: isEarned ? fill : colors.well }]}>
                {!isEarned && count > 0 && (
                  <Svg width={SIZE} height={SIZE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
                    <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={colors.ink} strokeWidth={RING} strokeDasharray={[(AROUND * count) / target, AROUND]} />
                  </Svg>
                )}
                <Icon name={icon} size="s" color={isEarned ? on : colors.faint} />
              </View>
            </Pressable>
          );
        })}
      </View>
      <div style={{ flex: 1, minWidth: 0, display: 'grid', alignItems: 'center' }} aria-live="polite">
        {badges.map((badge) => (
          <div key={badge.id} style={{ gridArea: '1 / 1', display: 'flex', flexDirection: 'column', visibility: detail === badge ? 'visible' : 'hidden' }}>
            <T size="tiny" weight="strong">{badge.name}</T>
            <T size="tiny" color={colors.mid}>{badge.how} {progressOf(badge.count, badge.target)}</T>
          </div>
        ))}
      </div>
    </View>
  );
}

function progressOf(count: number, target: number): string {
  return count >= target ? 'Done.' : `${count} of ${target} so far.`;
}

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: TOUCH, marginTop: 12, marginBottom: 20 },
  touch: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  medal: { width: SIZE, height: SIZE, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
});
