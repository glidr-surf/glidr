import { useLocalSearchParams } from 'expo-router';
import { SurferQuiver } from '../../src/ui/SurferQuiver';

export default function SurferPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SurferQuiver surferId={id} />;
}
