import { useState } from 'react';
import { unwish, wish } from '@glidr/data';
import { refreshScreens } from '../lib/load';
import { supabase } from '../lib/supabase';
import { useSheet } from '../sheet/SheetContext';
import { IconButton } from './Button';

export function Bookmark({ boardId, isWished, color, fill }: { boardId: string; isWished: boolean; color?: string; fill?: string }) {
  const { asMember, say } = useSheet();
  const [saving, setSaving] = useState<boolean | null>(null);
  const isOn = saving ?? isWished;

  const toggle = () => asMember(async (me) => {
    setSaving(!isOn);
    try {
      await (isOn ? unwish : wish)(supabase, me.id, boardId);
      refreshScreens();
      say(isOn ? 'Off your wishlist.' : 'On your wishlist.');
    } catch {
      say("That didn't go through. Try again in a sec.");
    }
    setSaving(null);
  });

  return <IconButton testID="bookmark" name={isOn ? 'bookmarkFull' : 'bookmark'} label={isOn ? 'Take off your wishlist' : 'Add to your wishlist'} aria-pressed={isOn} color={color} fill={fill} onPress={() => void toggle()} />;
}
