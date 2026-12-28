import { Pressable } from 'react-native';
import { colors, TOUCH } from '../theme';
import { Icon } from './Icon';
import { T } from './T';

function productLink(source?: string): string | undefined {
  if (!source || !/^https?:\/\//i.test(source)) return;
  try {
    const url = new URL(source);
    if (!url.hostname || url.username || url.password) return;
    url.protocol = 'https:';
    return url.href;
  } catch { return; }
}

export function ProductCredit({ maker, name, source, pictured = true, color = colors.mid }: {
  maker: string; name: string; source?: string; pictured?: boolean; color?: string;
}) {
  const href = productLink(source);
  if (!href) return pictured ? <T size="tiny" color={color}>Catalogue photo · Source unavailable</T> : null;
  const label = `${pictured ? 'Catalogue photo' : 'Product page'} · ${maker}`;
  return <Pressable role="link" aria-label={`${label}. Open the ${name} product listing`} {...{ href, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } }}
    style={{ minHeight: TOUCH, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
    <T size="tiny" color={color} weight="strong" style={{ flexShrink: 1 }}>{label}</T>
    <Icon name="forward" size="xs" color={color} />
  </Pressable>;
}
