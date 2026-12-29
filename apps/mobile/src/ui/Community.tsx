import { Pressable, View } from 'react-native';
import { colors, TOUCH } from '../theme';
import { Small, T } from './T';

const LABELS = { terms: 'Terms', privacy: 'Privacy', community: 'Community rules and help', data: 'Open data' };
const ALL = ['terms', 'privacy', 'community', 'data'] as const;
export const PENDING = 'Only you can see this until Glidr checks the listing.';

export function PolicyLinks({ pages = ALL }: { pages?: readonly (keyof typeof LABELS)[] }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', maxWidth: '100%', columnGap: 16 }}>
    {pages.map((page) => <Pressable key={page} role="link" {...{ href: `https://glidr.surf/${page}`, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } }} style={{ minHeight: TOUCH, justifyContent: 'center' }}>
      <Small color={colors.ink} weight="strong">{LABELS[page]}</Small>
    </Pressable>)}
  </View>;
}

export function PostingNotice({ pending, board }: { pending?: boolean; board?: boolean }) {
  return <View style={{ marginTop: 16 }}>
    {pending && <T weight="strong">{PENDING}</T>}
    <Small>{pending ? 'Once approved, your opinion is public' : 'Your opinion is public'} under your chosen name and may appear in search results. {board && 'Whether you own the board stays private. '}Only post {board ? 'words and photos' : 'words'} you have the right to share with Glidr. Follow the community rules. See Open data for what Glidr publishes for reuse.</Small>
    <PolicyLinks pages={['terms', 'community', 'data']} />
  </View>;
}
