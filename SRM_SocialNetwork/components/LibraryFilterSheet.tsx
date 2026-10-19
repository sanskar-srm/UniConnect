import { X } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import type { AcademicFilter, LibraryCounts, LibraryDepartment } from '../types';
import { FilterChip } from './FilterChip';
import { useTheme } from '../theme';

export interface LibraryFilter {
  department: AcademicFilter;
  course: AcademicFilter;
}

export const NO_LIBRARY_FILTER: LibraryFilter = { department: null, course: null };

export function isLibraryFiltered(filter: LibraryFilter): boolean {
  return filter.department !== null || filter.course !== null;
}

/** "Engineering • CSE DSAI", for the line under the chips. */
export function describeLibraryFilter(filter: LibraryFilter, departments: LibraryDepartment[]): string {
  if (filter.department === 'unlabelled') return 'No department named';
  const department = departments.find((item) => item.id === filter.department);
  const course =
    filter.course === 'unlabelled'
      ? { name: 'No course named' }
      : departments.flatMap((item) => item.courses).find((item) => item.id === filter.course);

  return [department?.name, course?.name].filter(Boolean).join(' • ');
}

interface LibraryFilterSheetProps {
  visible: boolean;
  value: LibraryFilter;
  /** From GET /library/meta - the same departments and branches registration uses. */
  departments: LibraryDepartment[];
  counts: LibraryCounts;
  onApply: (filter: LibraryFilter) => void;
  onClose: () => void;
}

/**
 * Department and course for one shelf of the library. Semester stays on the chips above the
 * list, because it is the one people change constantly; these two are set and left.
 *
 * Choices are a draft until "Show results", so browsing the options does not refetch on every
 * tap, and - like the feed's filter - the list reloads once the sheet has slid away.
 *
 * Every group carries a "Not labelled" option, because the archived documents have no
 * department field at all and a filter that silently hid them would be lying.
 */
export const LibraryFilterSheet: React.FC<LibraryFilterSheetProps> = ({
  visible,
  value,
  departments,
  counts,
  onApply,
  onClose,
}) => {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<LibraryFilter>(value);
  const pending = useRef<LibraryFilter | null>(null);

  // Opening the sheet starts a fresh draft from what is actually applied. Adjusted during
  // render rather than in an effect, which would re-render the whole sheet a second time.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(value);
  }

  // A course belongs to one department, so picking one sets both; changing the department
  // clears a course that no longer belongs to it.
  const chooseDepartment = (department: AcademicFilter) => {
    const courses = departments.find((item) => item.id === department)?.courses ?? [];
    const keepCourse =
      draft.course !== null && draft.course !== 'unlabelled' && courses.some((course) => course.id === draft.course);
    setDraft({ department, course: keepCourse ? draft.course : null });
  };

  const openCourses = departments.find((item) => item.id === draft.department)?.courses ?? [];

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        const next = pending.current;
        pending.current = null;
        if (next) onApply(next);
      }}
      accessibilityLabel="Filter the library"
    >
      <View className="mb-1 flex-row items-center justify-between">
        <Text accessibilityRole="header" className="text-lg font-bold tracking-tight">
          Filter
        </Text>
        <Button
          variant="secondary"
          size="icon-sm"
          onPress={onClose}
          accessibilityLabel="Close"
          className="h-[34px] w-[34px] rounded-full"
        >
          <X size={18} color={colors.secondaryForeground} />
        </Button>
      </View>

      <Text className="text-muted-foreground mb-2.5 mt-4 text-[11px] font-bold uppercase tracking-[0.8px]">
        Department
      </Text>
      <View className="flex-row flex-wrap gap-y-2">
        <FilterChip label="All" isActive={draft.department === null} onPress={() => chooseDepartment(null)} />
        {departments.map((department) => (
          <FilterChip
            key={department.id}
            label={department.shortName}
            count={counts.byDepartment[department.id] ?? 0}
            isActive={draft.department === department.id}
            onPress={() => chooseDepartment(department.id)}
          />
        ))}
        <FilterChip
          label="Not labelled"
          count={counts.unlabelledDepartment}
          isActive={draft.department === 'unlabelled'}
          onPress={() => chooseDepartment('unlabelled')}
        />
      </View>

      {openCourses.length > 0 ? (
        <>
          <Text className="text-muted-foreground mb-2.5 mt-5 text-[11px] font-bold uppercase tracking-[0.8px]">
            Course
          </Text>
          <ScrollView style={{ maxHeight: 180 }} showsVerticalScrollIndicator={false}>
            <View className="flex-row flex-wrap gap-y-2">
              <FilterChip
                label="All courses"
                isActive={draft.course === null}
                onPress={() => setDraft({ ...draft, course: null })}
              />
              {openCourses.map((course) => (
                <FilterChip
                  key={course.id}
                  label={course.name}
                  count={counts.byCourse[course.id] ?? 0}
                  isActive={draft.course === course.id}
                  onPress={() => setDraft({ ...draft, course: course.id })}
                />
              ))}
              <FilterChip
                label="Not labelled"
                isActive={draft.course === 'unlabelled'}
                onPress={() => setDraft({ ...draft, course: 'unlabelled' })}
              />
            </View>
          </ScrollView>
        </>
      ) : null}

      <View className="mt-6 flex-row gap-2.5">
        <Button
          variant="secondary"
          className="flex-1 rounded-2xl"
          onPress={() => {
            pending.current = NO_LIBRARY_FILTER;
            onClose();
          }}
        >
          <Text>Clear</Text>
        </Button>
        <Button
          className="flex-1 rounded-2xl"
          onPress={() => {
            pending.current = draft;
            onClose();
          }}
        >
          <Text>Show results</Text>
        </Button>
      </View>
    </Sheet>
  );
};
