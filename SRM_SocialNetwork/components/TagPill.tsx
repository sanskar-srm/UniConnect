import { X } from 'lucide-react-native';
import React from 'react';
import { Pressable } from 'react-native';
import { Badge } from '@/components/ui/badge';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '../theme';

interface TagPillProps {
  label: string;
  onPress?: () => void;
  onRemove?: () => void;
}

export const TagPill: React.FC<TagPillProps> = ({ label, onPress, onRemove }) => {
  const { colors } = useTheme();
  const content = (
    <Badge className="border-tag-border bg-tag mb-1.5 mr-1.5 gap-1.5 px-2.5 py-1">
      <Text className="text-tag-foreground text-xs font-medium">#{label}</Text>
      {onRemove && (
        <Pressable
          onPress={onRemove}
          hitSlop={10}
          accessibilityLabel={`Remove ${label}`}
          className="bg-tag-foreground/15 h-4 w-4 items-center justify-center rounded-full"
        >
          <X size={10} color={colors.tagForeground} strokeWidth={3} />
        </Pressable>
      )}
    </Badge>
  );

  if (onPress) {
    return (
      <PressableScale onPress={onPress} haptic="selection">
        {content}
      </PressableScale>
    );
  }

  return content;
};
