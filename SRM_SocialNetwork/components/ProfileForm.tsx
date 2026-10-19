import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, Camera, GraduationCap, ShieldAlert } from 'lucide-react-native';
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useAuth } from '../context/AuthContext';
import { useAuthConfig, useDepartments } from '../hooks/useMeta';
import { ApiError, api } from '../lib/api';
import { fieldIssuesMessage } from '../lib/formErrors';
import {
  DESIGNATION_OPTIONS,
  GENDER_OPTIONS,
  NAME_PREFIX_OPTIONS,
  designationLabel,
  genderLabel,
  namePrefixLabel,
  roleLabel,
} from '../lib/format';
import { PhotoError, pickProfilePhoto, uploadProfilePhoto, type PickedPhoto } from '../lib/photoUpload';
import {
  BIO_MAX_LENGTH,
  EARLIEST_BIRTH_YEAR,
  describeIssues,
  fieldErrorsFromApi,
  hasErrors,
  latestBirthDate,
  validateProfile,
  type ProfileFieldErrors,
  type ProfileFormValues,
} from '../lib/profileValidation';
import { queryKeys } from '../lib/queryClient';
import type { AvatarPreset, CurrentUser, ProfileRole } from '../types';
import { Avatar } from './Avatar';
import { AvatarArt } from './AvatarArt';
import { DateField } from './DateField';
import { FacultyBadge } from './FacultyBadge';
import { FilterChip } from './FilterChip';
import { KeyboardAwareScrollView } from './KeyboardAwareScrollView';
import { FormSkeleton } from './ListSkeletons';
import { ErrorState } from './StateViews';
import { useTheme } from '../theme';

type Stage = 'idle' | 'uploading' | 'saving';

/**
 * What the member has decided about their picture in this session. A picture is optional
 * (18 Oct 2026): they may upload a photo, pick one of the two built-in avatars, or leave it
 * and show their initials. The four cases map one-to-one onto what the save sends, so there is
 * no second guess about whether a missing photo means "keep mine" or "remove it":
 *
 *   keep     -> send nothing about the picture; the stored one stays
 *   photo    -> upload, then send photoPublicId (the server clears any avatar)
 *   preset   -> send avatarPreset (the server clears any photo and deletes the asset)
 *   initials -> send avatarPreset: null (the server clears both)
 */
type Picture =
  | { kind: 'keep' }
  | { kind: 'photo'; photo: PickedPhoto }
  | { kind: 'preset'; preset: AvatarPreset }
  | { kind: 'initials' };

const PRESETS: { preset: AvatarPreset; label: string }[] = [
  { preset: 'MALE', label: 'Male' },
  { preset: 'FEMALE', label: 'Female' },
];

const DEFAULT_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const MIN_DATE = new Date(EARLIEST_BIRTH_YEAR, 0, 1);
/** The server's name for an account between its first code and registration (auth.service.ts). */
const UNREGISTERED_NAME = 'New member';

interface ProfileFormProps {
  user: CurrentUser;
  submitLabel: string;
  onSaved: (user: CurrentUser) => void;
}

/**
 * Student registration, Faculty registration and Edit Profile are this one form. Which form
 * it is comes from the account's role - set by the server from the verified email domain
 * (@stu... -> Student, faculty domain -> Faculty) - so there is nothing here to pick, and the
 * server rejects faculty fields on a student account and vice versa.
 *
 *   Student: Name, Date of birth, Department, Branch (only for a department that has branches), Gender
 *   Faculty: Name, Prefix, Department, Designation, Gender
 *   Both: an optional bio and an optional picture
 *
 * A picture is NOT required (18 Oct 2026, after member feedback): the card at the top offers a
 * photo upload and the two built-in avatars, and behind both sit the member's initials.
 *
 * When a save is refused, the banner names the fields involved rather than saying that details
 * are missing - from this form's own checks, or from the fields the server reports back.
 *
 * Edit Profile shows the role read-only and lets faculty add an optional date of birth.
 */
export function ProfileForm({ user, submitLabel, onSaved }: ProfileFormProps) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { applyUser } = useAuth();
  const config = useAuthConfig();
  const departments = useDepartments(user.university.id);

  const role: ProfileRole = user.role === 'FACULTY' ? 'FACULTY' : 'STUDENT';
  const registering = user.profileCompletedAt === null;

  const [values, setValues] = useState<ProfileFormValues>({
    fullName: user.fullName === UNREGISTERED_NAME ? '' : user.fullName,
    dateOfBirth: user.dateOfBirth ?? '',
    bio: user.bio ?? '',
    departmentId: user.department?.id ?? null,
    branchId: user.branch?.id ?? null,
    namePrefix: user.namePrefix,
    designation: user.designation,
    gender: user.gender,
  });
  const [picture, setPicture] = useState<Picture>({ kind: 'keep' });
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const submitting = useRef(false);

  const uploadsEnabled = config.data?.photoUploadsEnabled ?? false;
  const maxBytes = config.data?.photoMaxBytes ?? DEFAULT_PHOTO_MAX_BYTES;
  const departmentList = departments.data ?? [];
  const selectedDepartment = departmentList.find((department) => department.id === values.departmentId);
  // Branch depends on the department: only a department with branches offers the field.
  const branches = role === 'STUDENT' ? (selectedDepartment?.branches ?? []) : [];
  const busy = stage !== 'idle';

  const rules = useMemo(
    () => ({
      role,
      requireDepartment: departmentList.length > 0,
      departmentHasBranches: branches.length > 0,
    }),
    [role, departmentList.length, branches.length],
  );

  // What the avatar at the top of the card shows right now.
  const photo = picture.kind === 'photo' ? picture.photo : null;
  const photoUri = photo?.uri ?? (picture.kind === 'keep' ? user.avatarUrl : null);
  const chosenPreset =
    picture.kind === 'preset' ? picture.preset : picture.kind === 'keep' ? (user.avatarPreset ?? null) : null;

  const clearError = (key: keyof ProfileFormValues) =>
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });

  const update = <K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) => {
    setValues((previous) => ({ ...previous, [key]: value }));
    clearError(key);
  };

  const chooseDepartment = (departmentId: string) => {
    // A branch belongs to one department: switching department always clears it.
    setValues((previous) =>
      previous.departmentId === departmentId ? previous : { ...previous, departmentId, branchId: null },
    );
    clearError('departmentId');
    clearError('branchId');
  };

  const choosePhoto = async () => {
    setPhotoError(null);
    try {
      const picked = await pickProfilePhoto(maxBytes);
      if (!picked) return;
      setPicture({ kind: 'photo', photo: picked });
    } catch (error) {
      setPhotoError(error instanceof PhotoError ? error.message : 'Could not use that photo. Try another one.');
    }
  };

  /** Tapping the avatar that is already chosen turns it off again, back to the initials. */
  const choosePreset = (preset: AvatarPreset) => {
    setPhotoError(null);
    setPicture(chosenPreset === preset ? { kind: 'initials' } : { kind: 'preset', preset });
  };

  const submit = async () => {
    if (submitting.current) return;
    setFormError(null);

    const found = validateProfile(values, rules);
    setErrors(found);
    if (hasErrors(found)) {
      // Name the fields rather than saying details are missing: members could not tell which.
      setFormError(fieldIssuesMessage(describeIssues(found)));
      return;
    }

    submitting.current = true;
    try {
      // Upload first: if it fails, nothing is saved and the current photo stays as it is.
      let photoPublicId: string | undefined;
      if (photo) {
        setStage('uploading');
        try {
          photoPublicId = await uploadProfilePhoto(photo);
        } catch (error) {
          setPhotoError(error instanceof PhotoError ? error.message : 'The photo could not be uploaded.');
          setFormError('Your profile was not saved because the photo did not upload.');
          return;
        }
      }

      setStage('saving');
      const saved = await api.saveProfile({
        role,
        fullName: values.fullName.trim(),
        departmentId: values.departmentId,
        gender: values.gender!,
        ...(role === 'FACULTY'
          ? { namePrefix: values.namePrefix, designation: values.designation }
          : { branchId: branches.length > 0 ? values.branchId : null }),
        // Required for students (registration and edits); optional for faculty, in Edit Profile.
        ...(role === 'STUDENT' || !registering ? { dateOfBirth: values.dateOfBirth || null } : {}),
        bio: values.bio.trim(),
        // A photo and an avatar are never sent together - Picture allows only one of them.
        ...(photoPublicId ? { photoPublicId } : {}),
        ...(picture.kind === 'preset' ? { avatarPreset: picture.preset } : {}),
        ...(picture.kind === 'initials' ? { avatarPreset: null } : {}),
      });

      applyUser(saved);
      setPicture({ kind: 'keep' });
      // Name, prefix and photo appear on posts, comments, chats and profiles.
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: ['comments'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      void queryClient.invalidateQueries({ queryKey: queryKeys.userProfiles });
      onSaved(saved);
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError) {
        setFormError('Cannot reach the server. Your profile was not saved.');
      } else {
        // The server reports which fields it refused; show them the same way this form's own
        // checks do, so a rejection never arrives as an unexplained "could not be saved".
        const fromServer = error instanceof ApiError ? fieldErrorsFromApi(error.details) : {};
        if (hasErrors(fromServer)) {
          setErrors(fromServer);
          setFormError(fieldIssuesMessage(describeIssues(fromServer)));
        } else {
          setFormError(error instanceof Error ? error.message : 'Your profile could not be saved.');
        }
      }
    } finally {
      submitting.current = false;
      setStage('idle');
    }
  };

  if (departments.isLoading || config.isLoading) return <FormSkeleton />;
  if (departments.isError) {
    return <ErrorState error={departments.error} onRetry={() => void departments.refetch()} />;
  }

  const emailDomain = user.email.slice(user.email.lastIndexOf('@'));
  const faculty = role === 'FACULTY';

  return (
    <KeyboardAwareScrollView contentContainerClassName="p-4 pb-12" showsVerticalScrollIndicator={false}>
      {/* ------------------------------------------------------------- which form */}
      {registering ? (
        <View
          className={cn(
            'mb-3.5 flex-row items-center gap-3 rounded-[18px] border-[1.5px] p-3.5',
            faculty ? 'border-faculty bg-faculty-soft' : 'border-primary bg-card',
          )}
        >
          <View
            className={cn('h-10 w-10 items-center justify-center rounded-full', faculty ? 'bg-faculty' : 'bg-primary')}
          >
            {faculty ? (
              <GraduationCap size={20} color={colors.onAccent} />
            ) : (
              <BookOpen size={20} color={colors.primaryForeground} />
            )}
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-bold">{faculty ? 'Faculty registration' : 'Student registration'}</Text>
            <Text className="text-muted-foreground mt-0.5 text-[11.5px] leading-4">
              Your {emailDomain} address makes this a {roleLabel(role).toLowerCase()} account.
            </Text>
          </View>
        </View>
      ) : (
        <Card className="mb-3.5 flex-row flex-wrap items-center gap-0 rounded-2xl p-3">
          <Text className="text-[13.5px] font-bold">{roleLabel(user.role)} profile</Text>
          <FacultyBadge role={user.role} />
          <Text className="text-muted-foreground mt-1 w-full text-[11.5px]">Set by your verified university email</Text>
        </Card>
      )}

      {/* ---------------------------------------------------------------- picture */}
      <Card className="mb-3.5 items-center gap-0 rounded-[18px] p-4">
        {/* Initials follow what is typed; the server's placeholder name is never shown. */}
        <Avatar
          name={values.fullName.trim() || (registering ? '' : user.fullName)}
          uri={photoUri}
          preset={chosenPreset}
          size={96}
          role={role}
        />
        <Text className="text-muted-foreground mt-2.5 text-[11.5px]">Profile picture (optional)</Text>

        <View className="mt-2.5 flex-row items-start justify-center gap-2.5">
          {PRESETS.map(({ preset, label }) => (
            <PresetChoice
              key={preset}
              preset={preset}
              label={label}
              isActive={chosenPreset === preset}
              disabled={busy}
              onPress={() => choosePreset(preset)}
            />
          ))}
          <Pressable
            onPress={() => void choosePhoto()}
            disabled={!uploadsEnabled || busy}
            accessibilityRole="button"
            accessibilityLabel={photoUri ? 'Change your profile photo' : 'Upload a profile photo'}
            className="w-[76px] items-center"
          >
            <View
              className={cn(
                'h-14 w-14 items-center justify-center rounded-full border-[1.5px] bg-background',
                photoUri ? 'border-primary' : 'border-border',
                !uploadsEnabled && 'opacity-40',
              )}
            >
              <Camera size={20} color={colors.primary} />
            </View>
            <Text className="text-secondary-foreground mt-1.5 text-center text-[11.5px] font-semibold">
              {photoUri ? 'Change' : 'Upload'}
            </Text>
          </Pressable>
        </View>

        {photo ? <Hint>New photo - it uploads when you save</Hint> : null}
        {photoUri || chosenPreset ? (
          <Pressable
            onPress={() => setPicture({ kind: 'initials' })}
            disabled={busy}
            accessibilityRole="button"
            className="mt-2.5"
          >
            <Text className="text-brand text-xs font-semibold">Use my initials instead</Text>
          </Pressable>
        ) : null}
        {!photoUri && !chosenPreset ? <Hint>Your initials are shown until you pick one.</Hint> : null}
        {!uploadsEnabled ? <Hint>Uploading your own photo is not available yet.</Hint> : null}
        <FieldError message={photoError} />
      </Card>

      {/* ----------------------------------------------------------------- fields */}
      <Card className="mb-3.5 gap-3.5 rounded-[18px] p-4">
        <Text className="text-[15px] font-bold">{faculty ? 'Faculty details' : 'Student details'}</Text>

        <Field label="Name" error={errors.fullName}>
          <Input
            className={cn(
              'h-[46px] rounded-2xl bg-background px-3.5 text-sm sm:h-[46px]',
              errors.fullName && 'border-destructive/50',
            )}
            value={values.fullName}
            onChangeText={(text) => update('fullName', text)}
            placeholder="Your full name"
            placeholderTextColor={colors.mutedForeground}
            maxLength={120}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="done"
            editable={!busy}
            accessibilityLabel="Name"
            aria-invalid={!!errors.fullName}
          />
        </Field>

        {faculty ? (
          <Field label="Prefix" error={errors.namePrefix}>
            <Chips>
              {NAME_PREFIX_OPTIONS.map((prefix) => (
                <FilterChip
                  key={prefix}
                  label={namePrefixLabel(prefix)}
                  isActive={values.namePrefix === prefix}
                  onPress={() => update('namePrefix', prefix)}
                />
              ))}
            </Chips>
          </Field>
        ) : null}

        <Field label="Department" error={errors.departmentId}>
          {departmentList.length > 0 ? (
            <Chips>
              {departmentList.map((department) => (
                <FilterChip
                  key={department.id}
                  label={department.name ?? department.shortName}
                  isActive={values.departmentId === department.id}
                  onPress={() => chooseDepartment(department.id)}
                />
              ))}
            </Chips>
          ) : (
            <Text className="text-muted-foreground text-[11.5px]">Your university has no departments set up yet.</Text>
          )}
        </Field>

        {branches.length > 0 ? (
          <Field label="Branch" error={errors.branchId}>
            <Chips>
              {branches.map((branch) => (
                <FilterChip
                  key={branch.id}
                  label={branch.name}
                  isActive={values.branchId === branch.id}
                  onPress={() => update('branchId', branch.id)}
                />
              ))}
            </Chips>
          </Field>
        ) : null}

        {faculty ? (
          <Field label="Designation" error={errors.designation}>
            <Chips>
              {DESIGNATION_OPTIONS.map((designation) => (
                <FilterChip
                  key={designation}
                  label={designationLabel(designation)}
                  isActive={values.designation === designation}
                  onPress={() => update('designation', designation)}
                />
              ))}
            </Chips>
          </Field>
        ) : null}

        <Field label="Gender" error={errors.gender}>
          <Chips>
            {GENDER_OPTIONS.map((option) => (
              <FilterChip
                key={option}
                label={genderLabel(option)}
                isActive={values.gender === option}
                onPress={() => update('gender', option)}
              />
            ))}
          </Chips>
        </Field>

        {role === 'STUDENT' || !registering ? (
          <View>
            <DateField
              label={role === 'STUDENT' ? 'Date of birth' : 'Date of birth (optional)'}
              value={values.dateOfBirth}
              onChange={(date) => update('dateOfBirth', date)}
              minDate={MIN_DATE}
              maxDate={latestBirthDate()}
              initialDate={new Date(latestBirthDate().getFullYear() - (faculty ? 20 : 3), 0, 1)}
              error={errors.dateOfBirth}
              className=""
            />
            {role === 'STUDENT' ? (
              <Text className="text-muted-foreground mt-1 text-[11px]">Private - only you can see it.</Text>
            ) : values.dateOfBirth ? (
              <Pressable onPress={() => update('dateOfBirth', '')} accessibilityRole="button" className="mt-1 self-start">
                <Text className="text-brand text-xs font-semibold">Remove date of birth</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <Field label="Bio (optional)" error={errors.bio}>
          <Textarea
            className={cn(
              'min-h-[84px] rounded-2xl bg-background px-3.5 py-3 text-sm leading-5',
              errors.bio && 'border-destructive/50',
            )}
            value={values.bio}
            onChangeText={(text) => update('bio', text)}
            placeholder="A line about you - what you study, build or are into"
            placeholderTextColor={colors.mutedForeground}
            maxLength={BIO_MAX_LENGTH}
            editable={!busy}
            accessibilityLabel="Bio"
          />
          <Text className="text-muted-foreground mt-1 text-right text-[11px]">
            {values.bio.length} / {BIO_MAX_LENGTH}
          </Text>
        </Field>
      </Card>

      {formError ? (
        <View className="mb-3 flex-row items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive-soft p-2.5">
          <ShieldAlert size={14} color={colors.destructive} />
          <Text className="text-destructive flex-1 text-[12.5px]">{formError}</Text>
        </View>
      ) : null}

      <Button
        size="lg"
        className="h-[52px] rounded-2xl"
        onPress={() => void submit()}
        disabled={busy}
        accessibilityLabel={submitLabel}
      >
        {busy ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : null}
        <Text className="text-[14.5px] font-bold">
          {busy ? (stage === 'uploading' ? 'Uploading photo...' : 'Saving...') : submitLabel}
        </Text>
      </Button>
    </KeyboardAwareScrollView>
  );
}

/** One of the two built-in avatars, as a tappable circle. Tapping the chosen one clears it. */
function PresetChoice({
  preset,
  label,
  isActive,
  disabled,
  onPress,
}: {
  preset: AvatarPreset;
  label: string;
  isActive: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={`${label} avatar`}
      accessibilityHint={isActive ? 'Clears it and shows your initials' : 'Uses it as your profile picture'}
      className="w-[76px] items-center"
    >
      <View
        className={cn(
          'bg-secondary h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[1.5px]',
          isActive ? 'border-primary' : 'border-border',
        )}
      >
        <AvatarArt preset={preset} size={56} />
      </View>
      <Text
        className={cn(
          'mt-1.5 text-center text-[11.5px]',
          isActive ? 'text-primary font-bold' : 'text-secondary-foreground font-semibold',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Field({ label, error, children }: { label: string; error?: string | undefined; children: React.ReactNode }) {
  return (
    <View>
      <Text className="mb-1.5 text-xs font-bold text-subtle">{label}</Text>
      {children}
      <FieldError message={error} />
    </View>
  );
}

function Chips({ children }: { children: React.ReactNode }) {
  return <View className="flex-row flex-wrap gap-y-2">{children}</View>;
}

function Hint({ children }: { children: React.ReactNode }) {
  return <Text className="text-muted-foreground mt-2 text-center text-[11.5px]">{children}</Text>;
}

function FieldError({ message }: { message?: string | null | undefined }) {
  return message ? <Text className="text-destructive mt-1 text-[11.5px]">{message}</Text> : null;
}
