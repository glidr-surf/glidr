import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import type { Board, Ink } from '@glidr/data';
import { cutOut, type Cutout } from '../lib/cutout';
import { flipPhoto, pickPhoto } from '../lib/pickPhoto';
import { releasePhoto } from '../lib/photoUrls';
import { colors, posters, radius } from '../theme';
import { Button } from '../ui/Button';
import { Pic } from '../ui/Pic';
import { Small, T } from '../ui/T';
import { Frame } from './Frame';

type Cutting = { status: 'cutting' } | ({ status: 'ready' } & Cutout) | { status: 'unreadable' };

export function PhotoStep({ board, picked, onUse, onBack }: {
  board: Board; picked: string; onUse: (photo: { uri: string; ink: Ink }) => void; onBack: () => void;
}) {
  const [source, setSource] = useState(picked);
  const [cutting, setCutting] = useState<Cutting>({ status: 'cutting' });
  const accepted = useRef<string>(undefined);
  useEffect(() => () => releasePhoto(source), [source]);
  useEffect(() => () => { if (cutting.status === 'ready' && accepted.current !== cutting.uri) releasePhoto(cutting.uri); }, [cutting]);

  useEffect(() => {
    let current = true;
    setCutting({ status: 'cutting' });
    cutOut(source).then(
      (cutout) => {
        if (current) setCutting({ status: 'ready', ...cutout });
        else releasePhoto(cutout.uri);
      },
      () => current && setCutting({ status: 'unreadable' }),
    );
    return () => { current = false; };
  }, [source]);

  const another = async () => { const uri = await pickPhoto(); if (uri) setSource(uri); };
  const title = cutting.status === 'ready' ? cutting.full ? 'Keep the background?' : 'Scrubs up well.'
    : cutting.status === 'cutting' ? 'Cutting it out' : 'Couldn’t open that photo';

  return (
    <Frame
      title={title}
      onBack={onBack}
      foot={cutting.status === 'ready' ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button look="quiet" style={{ flex: 1 }} label="Flip it" onPress={async () => setCutting({ ...cutting, uri: await flipPhoto(cutting.uri) })} />
            <Button look="quiet" style={{ flex: 1 }} label="Another" onPress={another} />
          </View>
          <Button testID="use-photo" label={cutting.full ? 'Use full photo' : 'Use this one'} onPress={() => { accepted.current = cutting.uri; onUse(cutting); }} />
        </View>
      ) : cutting.status === 'unreadable' && <Button label="Try another photo" onPress={another} />}
    >
      {cutting.status === 'unreadable' ? <T>Try a different photo in JPEG or PNG format.</T> : (
        <View style={[styles.bench, cutting.status === 'ready' && !cutting.full && { backgroundColor: posters[cutting.ink] }]}>
          {cutting.status === 'ready' && !cutting.full
            ? <Pic board={board} photo={cutting.uri} height={290} lift="poster" />
            : <Image source={{ uri: cutting.status === 'ready' ? cutting.uri : source }} style={[StyleSheet.absoluteFill, cutting.status === 'cutting' && { opacity: 0.5 }]} contentFit="contain" />}
        </View>
      )}
      {cutting.status === 'ready' && (
        <Small style={{ marginTop: 12 }}>{cutting.full
          ? 'We couldn’t cut out the board. The whole photo will be public when you post, including the background.'
          : 'Only the cutout will be public when you post.'} Only use photos you have permission to share.</Small>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  bench: { height: 340, borderRadius: radius.well, overflow: 'hidden', backgroundColor: colors.well, alignItems: 'center', justifyContent: 'center' },
});
