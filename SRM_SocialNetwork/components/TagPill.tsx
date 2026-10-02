import { X } from 'lucide-react-native';
import React from 'react';
import { Pressable } from 'react-native';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { COLORS } from '../constants/theme';

interface TagPillProps {
  label: string;
  onPress?: () => void;
  onRemove?: () => void;
}

export const TagPill: React.FC<TagPillProps> = ({ label, onPress, onRemove }) => {
  const content = (
    <Badge className="mb-1.5 mr-1.5 gap-1.5 border-[#DEE8F0] bg-[#EFF5FA] px-2.5 py-1">
      <Text className="text-xs font-medium text-[#2C4E6B]">#{label}</Text>
      {onRemove && (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          accessibilityLabel={`Remove ${label}`}
          className="h-4 w-4 items-center justify-center rounded-full bg-[#2C4E6B]/15"
        >
          <X size={10} color={COLORS.tagText} strokeWidth={3} />
        </Pressable>
      )}
    </Badge>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} className="active:opacity-70">
        {content}
      </Pressable>
    );
  }

  return content;
};
