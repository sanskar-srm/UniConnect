import { CalendarDays } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { formatDateOnly } from '../lib/format';
import { toDateOnly } from '../lib/profileValidation';
import { schemeVariables, useTheme } from '../theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ROW_HEIGHT = 42;

interface DateFieldProps {
  label: string;
  /** YYYY-MM-DD or ''. */
  value: string;
  onChange: (value: string) => void;
  minDate: Date;
  maxDate: Date;
  error?: string | undefined;
  /** Where the picker opens when nothing is chosen yet. */
  initialDate: Date;
  /** Outer spacing; defaults to a bottom margin for use in a plain column of fields. */
  className?: string;
}

function daysIn(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * A date picker built from plain lists: day / month / year columns in a bottom sheet. It
 * never asks the user to type a date, and it produces the YYYY-MM-DD string the API
 * stores in a DATE column, with no timezone involved.
 */
export const DateField: React.FC<DateFieldProps> = ({
  label,
  value,
  onChange,
  minDate,
  maxDate,
  error,
  initialDate,
  className = 'mb-3.5',
}) => {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const start = useMemo(() => {
    if (!value) return initialDate;
    const [y, m, d] = value.split('-').map(Number) as [number, number, number];
    return new Date(y, m - 1, d);
  }, [value, initialDate]);

  const [year, setYear] = useState(start.getFullYear());
  const [month, setMonth] = useState(start.getMonth());
  const [day, setDay] = useState(start.getDate());

  // Re-sync the draft each time the sheet opens.
  useEffect(() => {
    if (!open) return;
    setYear(start.getFullYear());
    setMonth(start.getMonth());
    setDay(start.getDate());
  }, [open, start]);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = maxDate.getFullYear(); y >= minDate.getFullYear(); y -= 1) list.push(y);
    return list;
  }, [minDate, maxDate]);

  const dayCount = daysIn(year, month);
  const safeDay = Math.min(day, dayCount);
  const days = useMemo(() => Array.from({ length: dayCount }, (_, i) => i + 1), [dayCount]);
  const draft = new Date(year, month, safeDay);
  const outOfRange = draft > maxDate || draft < minDate;

  const confirm = () => {
    if (outOfRange) return;
    onChange(toDateOnly(draft));
    setOpen(false);
  };

  return (
    <View className={className}>
      <Text className="mb-1.5 text-xs font-bold text-subtle">{label}</Text>
      <Pressable
        className={cn(
          'bg-card active:bg-secondary/60 h-[46px] flex-row items-center gap-2 rounded-2xl border px-3.5',
          error ? 'border-destructive/50' : 'border-border',
        )}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDateOnly(value) : 'not set'}`}
      >
        <CalendarDays size={16} color={colors.mutedForeground} />
        <Text className={cn('text-sm font-medium', !value && 'text-muted-foreground')}>
          {value ? formatDateOnly(value) : 'Choose a date'}
        </Text>
      </Pressable>
      {error ? <Text className="text-destructive mt-1 text-[11.5px]">{error}</Text> : null}

      {/* The Modal is portalled outside the themed root view on web; without these the
          Tailwind colour classes fall back to black/transparent in dark mode. */}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable
          className="bg-scrim/45 flex-1"
          style={schemeVariables[scheme]}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close date picker"
        />
        <View
          className="bg-background rounded-t-[28px] px-4 pt-2"
          style={[schemeVariables[scheme], { paddingBottom: Math.max(insets.bottom, 16) }]}
        >
          <View className="bg-border mb-1 h-1 w-10 self-center rounded-full" />
          <View className="flex-row items-center justify-between py-1">
            <Button variant="ghost" size="sm" onPress={() => setOpen(false)}>
              <Text className="text-muted-foreground font-semibold">Cancel</Text>
            </Button>
            <Text className="text-[15px] font-bold">{label}</Text>
            <Button variant="ghost" size="sm" onPress={confirm} disabled={outOfRange}>
              <Text className="text-brand font-bold">Done</Text>
            </Button>
          </View>

          <Text
            className={cn(
              'my-2 text-center text-[13px] font-semibold',
              outOfRange ? 'text-destructive' : 'text-subtle',
            )}
          >
            {outOfRange ? 'That date is outside the allowed range' : formatDateOnly(toDateOnly(draft))}
          </Text>

          <View className="flex-row gap-2.5">
            <Column label="Day" items={days} selected={safeDay} render={(d) => String(d)} onSelect={setDay} />
            <Column
              label="Month"
              items={MONTHS.map((_, i) => i)}
              selected={month}
              render={(m) => MONTHS[m]!}
              onSelect={setMonth}
            />
            <Column label="Year" items={years} selected={year} render={(y) => String(y)} onSelect={setYear} />
          </View>
        </View>
      </Modal>
    </View>
  );
};

function Column({
  label,
  items,
  selected,
  render,
  onSelect,
}: {
  label: string;
  items: number[];
  selected: number;
  render: (item: number) => string;
  onSelect: (item: number) => void;
}) {
  const listRef = useRef<FlatList<number>>(null);
  const selectedIndex = Math.max(0, items.indexOf(selected));

  return (
    <View className="flex-1">
      <Text className="text-muted-foreground mb-1.5 text-center text-[10.5px] font-bold uppercase tracking-[0.6px]">
        {label}
      </Text>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => String(item)}
        className="bg-card border-border rounded-2xl border"
        style={{ height: ROW_HEIGHT * 5 }}
        showsVerticalScrollIndicator={false}
        initialScrollIndex={selectedIndex}
        getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
        onScrollToIndexFailed={() => undefined}
        renderItem={({ item }) => {
          const active = item === selected;
          return (
            <Pressable
              className={cn('items-center justify-center active:bg-secondary', active && 'bg-primary active:bg-primary')}
              style={{ height: ROW_HEIGHT }}
              onPress={() => onSelect(item)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${label} ${render(item)}`}
            >
              <Text className={cn('text-sm', active && 'text-primary-foreground font-bold')}>{render(item)}</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
