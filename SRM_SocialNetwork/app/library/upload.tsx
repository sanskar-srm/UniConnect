import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileText, Upload as UploadIcon } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { FilterChip } from '../../components/FilterChip';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useAuth } from '../../context/AuthContext';
import { useLibraryMeta, usePublishUpload } from '../../hooks/useLibrary';
import { ApiError } from '../../lib/api';
import { pickPdf, uploadPdfToDrive, type PickedPdf } from '../../lib/libraryUpload';
import { toast } from '../../lib/toast';
import { useTheme } from '../../theme';
import type { LibraryKind } from '../../types';

/**
 * Sharing a PDF with the rest of the university.
 *
 * The file goes straight from the phone to the project's Google Drive folder (see
 * `lib/libraryUpload.ts`); this screen only collects what it is - shelf, title, semester,
 * department and course - and publishes the row that describes it once the bytes are there.
 *
 * An upload is visible to everybody immediately, **without** the verified tick. Another member
 * has to vouch for it before it gets one, and the uploader cannot vouch for their own.
 */

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const KIND_LABEL: Record<LibraryKind, string> = { notes: 'Notes', pyq: "PYQ's" };

function isKind(value: unknown): value is LibraryKind {
  return value === 'notes' || value === 'pyq';
}

export default function LibraryUploadScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ kind?: string }>();
  const meta = useLibraryMeta();
  const publish = usePublishUpload();

  const [kind, setKind] = useState<LibraryKind>(isKind(params.kind) ? params.kind : 'notes');
  const [file, setFile] = useState<PickedPdf | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('');
  const [semester, setSemester] = useState<number | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(user?.department?.id ?? null);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const departments = useMemo(() => meta.data?.departments ?? [], [meta.data]);
  const courses = useMemo(
    () => departments.find((department) => department.id === departmentId)?.courses ?? [],
    [departments, departmentId],
  );
  const maxMb = Math.floor((meta.data?.maxUploadBytes ?? 25 * 1024 * 1024) / (1024 * 1024));
  const busy = progress !== null || publish.isPending;

  const choose = async () => {
    setError(null);
    try {
      const picked = await pickPdf();
      if (!picked) return;
      if (meta.data && picked.sizeBytes > 0 && picked.sizeBytes > meta.data.maxUploadBytes) {
        setError(`That PDF is ${Math.round(picked.sizeBytes / (1024 * 1024))} MB. The limit is ${maxMb} MB.`);
        return;
      }
      setFile(picked);
      // The file name is the obvious first draft of a title, and usually the right one.
      if (title.trim().length === 0) setTitle(picked.name.replace(/\.pdf$/i, '').slice(0, 160));
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : 'Could not open the file picker.');
    }
  };

  const submit = async () => {
    setError(null);
    if (!file) {
      setError('Pick the PDF you want to share.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Give it a title - at least 3 characters.');
      return;
    }

    try {
      setProgress(0);
      const driveFileId = await uploadPdfToDrive(file, setProgress);
      await publish.mutateAsync({
        driveFileId,
        kind,
        title: title.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(subject.trim() ? { subject: subject.trim() } : {}),
        ...(semester !== null ? { semester } : {}),
        ...(courseId ? { courseId } : departmentId ? { departmentId } : {}),
      });
      toast.success('Shared with your university', 'Another member can now verify it.');
      router.back();
    } catch (uploadError) {
      const message =
        uploadError instanceof ApiError
          ? uploadError.message
          : uploadError instanceof Error
            ? uploadError.message
            : 'Something went wrong. Try again.';
      setError(message);
    } finally {
      setProgress(null);
    }
  };

  if (meta.data && !meta.data.uploadsEnabled) {
    return (
      <SafeAreaView className="bg-background flex-1">
        <ScreenHeader title="Share notes" onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-center text-[15px] font-bold">Uploading is not switched on yet</Text>
          <Text className="text-muted-foreground mt-2 text-center text-[13px] leading-[19px]">
            This server has no storage configured for uploads, so nothing can be shared from here for now.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title="Share notes" onBack={() => router.back()} />

      <KeyboardAvoidingWrapper>
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text className="text-muted-foreground mb-2.5 text-[11px] font-bold uppercase tracking-[0.8px]">Shelf</Text>
          <View className="flex-row flex-wrap gap-y-2">
            {(['notes', 'pyq'] as LibraryKind[]).map((option) => (
              <FilterChip
                key={option}
                label={KIND_LABEL[option]}
                isActive={kind === option}
                onPress={() => setKind(option)}
              />
            ))}
          </View>

          <Text className="text-muted-foreground mb-2.5 mt-5 text-[11px] font-bold uppercase tracking-[0.8px]">
            File
          </Text>
          <Pressable
            className={cn(
              'flex-row items-center rounded-2xl border border-dashed p-3.5 active:opacity-85',
              file ? 'border-unilearn bg-card' : 'border-border bg-secondary/40',
            )}
            onPress={() => void choose()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={file ? `Chosen: ${file.name}. Pick a different PDF` : 'Pick a PDF'}
          >
            <FileText size={20} color={file ? colors.unilearn : colors.mutedForeground} />
            <View className="ml-3 flex-1">
              <Text className="text-[13.5px] font-bold" numberOfLines={1}>
                {file ? file.name : 'Pick a PDF'}
              </Text>
              <Text className="text-muted-foreground mt-0.5 text-[11.5px]">
                {file
                  ? `${file.sizeBytes > 0 ? `${(file.sizeBytes / (1024 * 1024)).toFixed(1)} MB • ` : ''}tap to change`
                  : `PDF only, up to ${maxMb} MB`}
              </Text>
            </View>
          </Pressable>

          <Text className="text-muted-foreground mb-2 mt-5 text-[11px] font-bold uppercase tracking-[0.8px]">
            Title
          </Text>
          <Input
            value={title}
            onChangeText={setTitle}
            placeholder="Operating Systems - Unit 3"
            maxLength={160}
            className="bg-secondary h-12 rounded-2xl border-transparent px-3.5 text-[14px]"
          />

          <Text className="text-muted-foreground mb-2 mt-4 text-[11px] font-bold uppercase tracking-[0.8px]">
            Subject (optional)
          </Text>
          <Input
            value={subject}
            onChangeText={setSubject}
            placeholder="Operating Systems"
            maxLength={120}
            className="bg-secondary h-12 rounded-2xl border-transparent px-3.5 text-[14px]"
          />

          <Text className="text-muted-foreground mb-2 mt-4 text-[11px] font-bold uppercase tracking-[0.8px]">
            What is in it (optional)
          </Text>
          <Input
            value={description}
            onChangeText={setDescription}
            placeholder="Units covered, which exam it is from..."
            maxLength={500}
            multiline
            className="bg-secondary min-h-[88px] rounded-2xl border-transparent px-3.5 py-3 text-[14px]"
          />

          <Text className="text-muted-foreground mb-2.5 mt-5 text-[11px] font-bold uppercase tracking-[0.8px]">
            Semester
          </Text>
          <View className="flex-row flex-wrap gap-y-2">
            <FilterChip label="Not sure" isActive={semester === null} onPress={() => setSemester(null)} />
            {SEMESTERS.map((option) => (
              <FilterChip
                key={option}
                label={`Sem ${option}`}
                isActive={semester === option}
                onPress={() => setSemester(option)}
              />
            ))}
          </View>

          <Text className="text-muted-foreground mb-2.5 mt-5 text-[11px] font-bold uppercase tracking-[0.8px]">
            Department
          </Text>
          <View className="flex-row flex-wrap gap-y-2">
            <FilterChip
              label="Not sure"
              isActive={departmentId === null}
              onPress={() => {
                setDepartmentId(null);
                setCourseId(null);
              }}
            />
            {departments.map((department) => (
              <FilterChip
                key={department.id}
                label={department.shortName}
                isActive={departmentId === department.id}
                onPress={() => {
                  setDepartmentId(department.id);
                  setCourseId(null);
                }}
              />
            ))}
          </View>

          {courses.length > 0 ? (
            <>
              <Text className="text-muted-foreground mb-2.5 mt-5 text-[11px] font-bold uppercase tracking-[0.8px]">
                Course
              </Text>
              <View className="flex-row flex-wrap gap-y-2">
                <FilterChip label="Not sure" isActive={courseId === null} onPress={() => setCourseId(null)} />
                {courses.map((course) => (
                  <FilterChip
                    key={course.id}
                    label={course.name}
                    isActive={courseId === course.id}
                    onPress={() => setCourseId(course.id)}
                  />
                ))}
              </View>
            </>
          ) : null}

          {error ? (
            <View className="border-notice-border bg-notice mt-5 rounded-2xl border px-3.5 py-3">
              <Text className="text-notice-foreground text-[12.5px] leading-[18px]">{error}</Text>
            </View>
          ) : null}

          {progress !== null ? (
            <View className="mt-5">
              <View className="bg-secondary h-2 overflow-hidden rounded-full">
                <View className="bg-unilearn h-2 rounded-full" style={{ width: `${Math.round(progress * 100)}%` }} />
              </View>
              <Text className="text-muted-foreground mt-2 text-center text-[11.5px]">
                Uploading… {Math.round(progress * 100)}%
              </Text>
            </View>
          ) : null}

          <Button className="mt-6 h-12 rounded-2xl" onPress={() => void submit()} disabled={busy}>
            <UploadIcon size={16} color={colors.primaryForeground} />
            <Text>{busy ? 'Sharing…' : 'Share with my university'}</Text>
          </Button>

          <Text className="text-muted-foreground mt-3 text-center text-[11.5px] leading-[17px]">
            Everyone can see it straight away. It gets the verified tick once another member has checked it - you
            cannot verify your own.
          </Text>
        </ScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
