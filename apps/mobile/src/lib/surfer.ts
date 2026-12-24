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
