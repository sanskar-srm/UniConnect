import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { BackButton } from './BackButton';

interface ScreenHeaderProps {
  title: string;
  onBack: () => void;
  /** "close" for screens presented as modals. */
  backIcon?: 'back' | 'close';
  /** Right-hand action (e.g. a Send / Create button). Without one, a spacer keeps the title centred. */
  right?: React.ReactNode;
  titleClassName?: string;
}

/** The beige bar at the top of every pushed screen: back, centred title, optional action. */
export function ScreenHeader({ title, onBack, backIcon = 'back', right, titleClassName }: ScreenHeaderProps) {
  return (
    <View className="bg-secondary border-border flex-row items-center justify-between border-b px-4 py-3">
      <BackButton icon={backIcon} onPress={onBack} />
      <Text className={cn('mx-2 flex-1 text-center text-[15px] font-bold', titleClassName)} numberOfLines={1}>
        {title}
      </Text>
      {right ?? <View className="w-10" />}
    </View>
  );
}
