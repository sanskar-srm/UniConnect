import { CalendarDays } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../constants/theme';
import { formatDateOnly } from '../lib/format';
import { toDateOnly } from '../lib/profileValidation';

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
}) => {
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
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[styles.input, error ? styles.inputError : null]}
        onPress={() => setOpen(true)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDateOnly(value) : 'not set'}`}
      >
        <CalendarDays size={16} color={COLORS.mutedText} />
        <Text style={[styles.inputText, !value && styles.placeholder]}>
          {value ? formatDateOnly(value) : 'Choose a date'}
        </Text>
      </TouchableOpacity>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)} accessibilityLabel="Close date picker" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.sheetHeader}>
            <TouchableOpacity onPress={() => setOpen(false)} accessibilityRole="button">
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.sheetTitle}>{label}</Text>
            <TouchableOpacity onPress={confirm} disabled={outOfRange} accessibilityRole="button">
              <Text style={[styles.done, outOfRange && styles.doneDisabled]}>Done</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.preview, outOfRange && styles.previewError]}>
            {outOfRange ? 'That date is outside the allowed range' : formatDateOnly(toDateOnly(draft))}
          </Text>

          <View style={styles.columns}>
            <Column
              label="Day"
              items={days}
              selected={safeDay}
              render={(d) => String(d)}
              onSelect={setDay}
            />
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
    <View style={styles.column}>
      <Text style={styles.columnLabel}>{label}</Text>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => String(item)}
        style={styles.columnList}
        showsVerticalScrollIndicator={false}
        initialScrollIndex={selectedIndex}
        getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
        onScrollToIndexFailed={() => undefined}
        renderItem={({ item }) => {
          const active = item === selected;
          return (
            <TouchableOpacity
              style={[styles.row, active && styles.rowActive]}
              onPress={() => onSelect(item)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${label} ${render(item)}`}
            >
              <Text style={[styles.rowText, active && styles.rowTextActive]}>{render(item)}</Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: {
    fontSize: 12,
    fontWeight: FONTS.bold as any,
    color: COLORS.secondaryText,
    marginBottom: 6,
  },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  inputError: { borderColor: '#D9A0A0' },
  inputText: { fontSize: 14, color: COLORS.darkText, fontWeight: FONTS.medium as any },
  placeholder: { color: COLORS.mutedText },
  error: { fontSize: 11.5, color: '#B23A3A', marginTop: 5 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    backgroundColor: '#FAF7F2',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  sheetTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  cancel: { fontSize: 14, color: COLORS.mutedText, fontWeight: FONTS.semibold as any },
  done: { fontSize: 14, color: COLORS.accentOrange, fontWeight: FONTS.bold as any },
  doneDisabled: { opacity: 0.4 },
  preview: {
    textAlign: 'center',
    fontSize: 13,
    color: COLORS.secondaryText,
    marginVertical: 8,
    fontWeight: FONTS.semibold as any,
  },
  previewError: { color: '#B23A3A' },
  columns: { flexDirection: 'row', gap: 10 },
  column: { flex: 1 },
  columnLabel: {
    fontSize: 10.5,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    textAlign: 'center',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  columnList: {
    height: ROW_HEIGHT * 5,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  row: { height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  rowActive: { backgroundColor: COLORS.primaryBrown },
  rowText: { fontSize: 14, color: COLORS.darkText },
  rowTextActive: { color: COLORS.whiteText, fontWeight: FONTS.bold as any },
});
