import { createElement, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { Video } from '@glidr/data';
import { colors, radius } from '../theme';
import { Icon } from './Icon';
import { Section } from './Page';
import { Small, T } from './T';

export function Watch({ videos }: { videos: Video[] }) {
  const [playing, setPlaying] = useState<string | null>(null);
  if (videos.length === 0) return null;

  return (
    <Section title="Watch a review">
      <Small style={{ marginTop: -12, marginBottom: 16 }} color={colors.mid}>From YouTube. Not counted in the rating.</Small>
      <View style={{ gap: 16 }}>
        {videos.map(({ youtube, critic, about, minutes }) => playing === youtube ? (
          <View key={youtube} testID={`player-${youtube}`} style={styles.player}>
            {createElement('iframe', {
              src: `https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&playsinline=1&rel=0`,
              title: `${critic} on YouTube`,
              allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
              referrerPolicy: 'strict-origin-when-cross-origin',
              allowFullScreen: true,
              style: { width: '100%', height: '100%', border: 0 },
            })}
          </View>
        ) : (
          <Pressable key={youtube} testID={`watch-${youtube}`} role="button" aria-label={`Play the ${critic} review, ${minutes} minutes`} onPress={() => setPlaying(youtube)} style={styles.film}>
            <View style={styles.thumb}>
              <Image source={{ uri: `https://i.ytimg.com/vi/${youtube}/mqdefault.jpg` }} alt="" style={StyleSheet.absoluteFill} />
              <View style={styles.play}><Icon name="playFull" size="s" color={colors.paper} /></View>
            </View>
            <View style={{ flex: 1 }}>
              <T weight="bold">{critic}</T>
              <Small color={colors.mid}>{about}</Small>
              <Small color={colors.mid}>{minutes} min</Small>
            </View>
          </Pressable>
        ))}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  player: { width: '100%', aspectRatio: 16 / 9, minHeight: 200, borderRadius: radius.well, overflow: 'hidden', backgroundColor: colors.ink },
  film: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  thumb: { width: '46%', maxWidth: 224, aspectRatio: 16 / 9, borderRadius: radius.well, overflow: 'hidden', backgroundColor: colors.well },
  play: { position: 'absolute', left: 8, bottom: 8, width: 40, height: 40, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
});
