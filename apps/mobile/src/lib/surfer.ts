export interface Size {
  height?: string;
  weight?: string;
}

const isMetric = ({ height, weight }: Size): boolean => /cm|kg/i.test(`${height}${weight}`) || parseFloat(height ?? '') > 100;

export function describeSize(size: Size): string {
  const { height, weight } = size;
  const bare = /^\d+$/;
  return [
    height && (bare.test(height) ? `${height} cm` : height),
    weight && (bare.test(weight) ? `${weight} ${isMetric(size) ? 'kg' : 'lbs'}` : weight),
  ].filter(Boolean).join(', ');
}

function pounds(size: Size): number {
  const weight = parseFloat(size.weight ?? '');
  return isMetric(size) ? weight * 2.205 : weight;
}

export const isSameSize = (one: Size, other: Size): boolean => Math.abs(pounds(one) - pounds(other)) <= 10;
