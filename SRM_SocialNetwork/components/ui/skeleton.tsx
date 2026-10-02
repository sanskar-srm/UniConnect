import { cn } from '@/lib/utils';
import { View } from 'react-native';

/**
 * One static placeholder shape in the brand's skeleton colour. It does not animate on its
 * own: put a group of them inside `SkeletonBlock` (components/Skeleton.tsx), which pulses the
 * whole group with one animation and respects "reduce motion".
 */
function Skeleton({
  className,
  ...props
}: React.ComponentProps<typeof View> & React.RefAttributes<View>) {
  return <View className={cn('bg-skeleton rounded-md', className)} {...props} />;
}

export { Skeleton };
