import { useLocalSearchParams } from 'expo-router';
import { SurferRack } from '../../src/ui/SurferRack';

export default function SurferPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SurferRack surferId={id} />;
}
