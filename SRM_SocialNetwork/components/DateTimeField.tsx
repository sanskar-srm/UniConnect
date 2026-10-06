import { CalendarClock } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { haptics } from '../lib/haptics';
import { formatEventTime } from '../lib/format';
import { useTheme } from '../theme';

const ROW = 40;
const VISIBLE = 5;
const MINUTE_STEP = 5;

export interface DateTimePreset {
  label: string;
  /** Computed when tapped, so "In 1 hour" is always from now. */
  at: () => Date;
}

interface DateTimeFieldProps {
  label: string;
  /** ISO instant, or null when not chosen. */
  value: string | null;
  onChange: (value: string | null) => void;
  minDate: Date;
  maxDate: Date;
  /** One-tap choices shown above the wheels. */
  presets?: DateTimePreset[];
  placeholder?: string;
  error?: string | null | undefined;
  /** Offers "Remove" under the field. */
  clearable?: boolean;
  className?: string;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dayLabel(day: Date, today: Date): string {
  const diff = Math.round((startOfDay(day).getTime() - startOfDay(today).getTime()) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Rounds up to the next step (e.g. 6:02 -> 6:05). */
function roundUp(date: Date): Date {
  const rounded = new Date(date);
  rounded.setSeconds(0, 0);
  const extra = rounded.getMinutes() % MINUTE_STEP;
  if (extra !== 0) rounded.setMinutes(rounded.getMinutes() + (MINUTE_STEP - extra));
  return rounded;
}

/**
 * A date-and-time picker in the style of the phone's own: scrolling wheels for day, hour,
 * minute and am/pm in a bottom sheet, with quick presets on top ("In 1 hour", "Tonight").
 * Built from plain lists - no native module, so it needs no rebuild and behaves the same on
 * Android, iOS and web. Produces an ISO instant in the device's time zone.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  minDate,
  maxDate,
  presets = [],
  placeholder = 'Choose a date and time',
  error,
  clearable = false,
  className = 'mt-3.5',
}: DateTimeFieldProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  // The days on offer, from the earliest allowed to the latest.
  const days = useMemo(() => {
    const list: Date[] = [];
    const last = startOfDay(maxDate).getTime();
    for (let day = startOfDay(minDate); day.getTime() <= last; day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) {
      list.push(day);
    }
    return list;
  }, [minDate, maxDate]);

  const initial = useMemo(() => roundUp(value ? new Date(value) : new Date(Math.max(minDate.getTime(), Date.now()))), [value, minDate]);
  const [dayIndex, setDayIndex] = useState(0);
  const [hour12, setHour12] = useState(12);
  const [minute, setMinute] = useState(0);
  const [pm, setPm] = useState(false);
  const [wheelKey, setWheelKey] = useState(0);

  const load = useCallback(
    (date: Date) => {
      const index = days.findIndex((day) => day.toDateString() === date.toDateString());
      setDayIndex(Math.max(0, index));
      const hours = date.getHours();
      setHour12(hours % 12 === 0 ? 12 : hours % 12);
      setPm(hours >= 12);
      setMinute(Math.floor(date.getMinutes() / MINUTE_STEP) * MINUTE_STEP);
      // Remount the wheels so each scrolls to its new value.
      setWheelKey((key) => key + 1);
    },
    [days],
  );

  useEffect(() => {
    if (open) load(initial);
  }, [open, initial, load]);

  const draft = useMemo(() => {
    const day = days[dayIndex] ?? days[0] ?? startOfDay(minDate);
    const hours = (hour12 % 12) + (pm ? 12 : 0);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minute);
  }, [days, dayIndex, hour12, minute, pm, minDate]);
  const tooEarly = draft.getTime() < minDate.getTime();
  const tooLate = draft.getTime() > maxDate.getTime();

  const confirm = () => {
    if (tooEarly || tooLate) return;
    haptics.selection();
    onChange(draft.toISOString());
    setOpen(false);
  };

  const today = new Date();
  const hours = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);
  const minutes = useMemo(() => Array.from({ length: 60 / MINUTE_STEP }, (_, i) => i * MINUTE_STEP), []);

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
        accessibilityLabel={`${label}: ${value ? formatEventTime(value) : 'not set'}`}
      >
        <CalendarClock size={16} color={colors.mutedForeground} />
        <Text className={cn('flex-1 text-sm font-medium', !value && 'text-muted-foreground')}>
          {value ? formatEventTime(value) : placeholder}
        </Text>
      </Pressable>
      {error ? <Text className="text-destructive mt-1 text-[11.5px]">{error}</Text> : null}
      {clearable && value ? (
        <Pressable onPress={() => onChange(null)} accessibilityRole="button" className="mt-1.5 self-start">
          <Text className="text-muted-foreground text-xs underline">Remove the time</Text>
        </Pressable>
      ) : null}

      <Sheet visible={open} onClose={() => setOpen(false)} accessibilityLabel={label}>
        <View className="flex-row items-center justify-between pb-1">
          <Button variant="ghost" size="sm" onPress={() => setOpen(false)}>
            <Text className="text-muted-foreground font-semibold">Cancel</Text>
          </Button>
          <Text className="text-[15px] font-bold">{label}</Text>
          <Button variant="ghost" size="sm" onPress={confirm} disabled={tooEarly || tooLate}>
            <Text className="text-brand font-bold">Done</Text>
          </Button>
        </View>

        {presets.length > 0 ? (
          <View className="mb-1 mt-2 flex-row flex-wrap gap-2">
            {presets.map((preset) => (
              <Button
                key={preset.label}
                variant="secondary"
                size="sm"
                className="border-border h-9 rounded-xl border px-3"
                onPress={() => {
                  haptics.selection();
                  load(roundUp(preset.at()));
                }}
              >
                <Text className="text-primary text-[12.5px] font-bold">{preset.label}</Text>
              </Button>
            ))}
          </View>
        ) : null}

        <Text
          className={cn('my-2 text-center text-[13px] font-semibold', tooEarly || tooLate ? 'text-destructive' : 'text-subtle')}
          accessibilityLiveRegion="polite"
        >
          {tooEarly ? 'Pick a later time' : tooLate ? 'That is too far ahead' : formatEventTime(draft.toISOString())}
        </Text>

        <View className="relative flex-row gap-1.5" key={wheelKey}>
          {/* The band the selected row sits in, behind the wheels. */}
          <View
            pointerEvents="none"
            className="bg-secondary absolute left-0 right-0 rounded-xl"
            style={{ top: ROW * Math.floor(VISIBLE / 2), height: ROW }}
          />
          <Wheel
            flex={2.2}
            label="Day"
            items={days.map((_, index) => index)}
            selected={dayIndex}
            render={(index) => dayLabel(days[index]!, today)}
            onSelect={setDayIndex}
          />
          <Wheel flex={1} label="Hour" items={hours} selected={hour12} render={(h) => String(h)} onSelect={setHour12} />
          <Wheel
            flex={1}
            label="Minute"
            items={minutes}
            selected={minute}
            render={(m) => String(m).padStart(2, '0')}
            onSelect={setMinute}
          />
          <Wheel flex={1} label="AM or PM" items={[0, 1]} selected={pm ? 1 : 0} render={(v) => (v ? 'pm' : 'am')} onSelect={(v) => setPm(v === 1)} />
        </View>
      </Sheet>
    </View>
  );
}

/**
 * One scrolling wheel. It snaps to rows; whichever row settles in the middle band is chosen.
 * Tapping a row scrolls it into the band. Settling is detected from scroll events (with a short
 * timer), because momentum events are not reliable on web.
 */
function Wheel({
  label,
  items,
  selected,
  render,
  onSelect,
  flex,
}: {
  label: string;
  items: number[];
  selected: number;
  render: (item: number) => string;
  onSelect: (item: number) => void;
  flex: number;
}) {
  const listRef = useRef<FlatList<number>>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedIndex = Math.max(0, items.indexOf(selected));
  const pad = ROW * Math.floor(VISIBLE / 2);

  useEffect(() => () => {
    if (settle.current) clearTimeout(settle.current);
  }, []);

  const pick = (index: number) => {
    const clamped = Math.min(items.length - 1, Math.max(0, index));
    const item = items[clamped];
    if (item !== undefined && item !== selected) {
      haptics.selection();
      onSelect(item);
    }
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => pick(Math.round(y / ROW)), 120);
  };

  return (
    <View style={{ flex }} accessibilityLabel={`${label}: ${render(selected)}`}>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => String(item)}
        style={{ height: ROW * VISIBLE }}
        contentContainerStyle={{ paddingVertical: pad }}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        // Render through the selected row (plus what fits below it) from the first frame, then
        // jump to it on layout. initialScrollIndex would leave the rows above the band blank
        // until a later frame filled them in.
        initialNumToRender={Math.min(items.length, selectedIndex + VISIBLE + 1)}
        getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
        onLayout={() => listRef.current?.scrollToOffset({ offset: selectedIndex * ROW, animated: false })}
        onScroll={onScroll}
        scrollEventThrottle={32}
        nestedScrollEnabled
        renderItem={({ item, index }) => {
          const active = item === selected;
          return (
            <Pressable
              className="items-center justify-center"
              style={{ height: ROW }}
              onPress={() => {
                listRef.current?.scrollToOffset({ offset: index * ROW, animated: true });
                pick(index);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${label} ${render(item)}`}
            >
              <Text
                className={cn('text-[15px]', active ? 'font-bold' : 'text-muted-foreground')}
                numberOfLines={1}
              >
                {render(item)}
              </Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
