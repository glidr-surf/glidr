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

type Cutting = { status: 'cutting' } | { status: 'cut'; uri: string; ink: Ink } | { status: 'refused'; why: Extract<Cutout, { ok: false }>['why'] };

const ADVICE = {
  edge: "The end's cut off. Step back and get the whole board in.",
  shape: 'Whole board in shot, out of its bag, nobody stood in front of it.',
  none: 'Whole board in shot, out of its bag, nobody stood in front of it.',
};

export function PhotoStep({ board, picked, onUse, onBack }: {
  board: Board; picked: string; onUse: (photo: { uri: string; ink: Ink }) => void; onBack: () => void;
}) {
  const [source, setSource] = useState(picked);
  const [cutting, setCutting] = useState<Cutting>({ status: 'cutting' });
  const accepted = useRef<string>(undefined);
  useEffect(() => () => { if (cutting.status === 'cut' && accepted.current !== cutting.uri) releasePhoto(cutting.uri); }, [cutting]);

  useEffect(() => {
    let current = true;
    setCutting({ status: 'cutting' });
    cutOut(source).then(
      (cutout) => {
        if (current) setCutting(cutout.ok ? { status: 'cut', uri: cutout.uri, ink: cutout.ink } : { status: 'refused', why: cutout.why });
        else if (cutout.ok) releasePhoto(cutout.uri);
      },
      () => current && setCutting({ status: 'refused', why: 'none' }),
    );
    return () => { current = false; };
  }, [source]);

  const another = async () => { const uri = await pickPhoto(); if (uri) { releasePhoto(source); setSource(uri); } };
  const title = { cutting: 'Cutting it out', cut: 'Scrubs up well.', refused: "Can't find the board in that" }[cutting.status];

  return (
    <Frame
      title={title}
      onBack={() => { releasePhoto(source); onBack(); }}
      foot={cutting.status === 'cut' ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button look="quiet" style={{ flex: 1 }} label="Flip it" onPress={async () => setCutting({ ...cutting, uri: await flipPhoto(cutting.uri) })} />
            <Button look="quiet" style={{ flex: 1 }} label="Another" onPress={another} />
          </View>
          <Button testID="use-photo" label="Use this one" onPress={() => { accepted.current = cutting.uri; releasePhoto(source); onUse(cutting); }} />
        </View>
      ) : cutting.status === 'refused' && <Button label="Try another photo" onPress={another} />}
    >
      <View style={[styles.bench, cutting.status === 'cut' && { backgroundColor: posters[cutting.ink] }]}>
        {cutting.status === 'cut'
          ? <Pic board={board} photo={cutting.uri} height={290} lift="poster" />
          : <Image source={{ uri: source }} style={[StyleSheet.absoluteFill, cutting.status === 'cutting' && { opacity: 0.5 }]} contentFit="contain" />}
      </View>
      {cutting.status === 'refused' && <T style={{ marginTop: 12 }}>{ADVICE[cutting.why]}</T>}
      {cutting.status === 'cut' && (
        <Small style={{ marginTop: 12 }}>We keep the board and bin the background. By adding it you're saying you took the photo and Glidr can use it.</Small>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  bench: { height: 340, borderRadius: radius.well, overflow: 'hidden', backgroundColor: colors.well, alignItems: 'center', justifyContent: 'center' },
});
