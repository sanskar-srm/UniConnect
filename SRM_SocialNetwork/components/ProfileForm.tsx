import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, Camera, GraduationCap, ShieldAlert } from 'lucide-react-native';
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useAuthConfig, useDepartments } from '../hooks/useMeta';
import { ApiError, api } from '../lib/api';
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
  EARLIEST_BIRTH_YEAR,
  hasErrors,
  latestBirthDate,
  validateProfile,
  type ProfileFieldErrors,
  type ProfileFormValues,
} from '../lib/profileValidation';
import { queryKeys } from '../lib/queryClient';
import type { CurrentUser, ProfileRole } from '../types';
import { Avatar } from './Avatar';
import { DateField } from './DateField';
import { FacultyBadge } from './FacultyBadge';
import { FilterChip } from './FilterChip';
import { KeyboardAwareScrollView } from './KeyboardAwareScrollView';
import { ErrorState, LoadingState } from './StateViews';

type Stage = 'idle' | 'uploading' | 'saving';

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
 *   Student: Name, Department, Branch (only for a department that has branches), Gender
 *   Faculty: Name, Prefix, Department, Designation, Gender
 *
 * Edit Profile adds an optional date of birth and shows the role read-only.
 */
export function ProfileForm({ user, submitLabel, onSaved }: ProfileFormProps) {
  const queryClient = useQueryClient();
  const { applyUser } = useAuth();
  const config = useAuthConfig();
  const departments = useDepartments(user.university.id);

  const role: ProfileRole = user.role === 'FACULTY' ? 'FACULTY' : 'STUDENT';
  const registering = user.profileCompletedAt === null;

  const [values, setValues] = useState<ProfileFormValues>({
    fullName: user.fullName === UNREGISTERED_NAME ? '' : user.fullName,
    dateOfBirth: user.dateOfBirth ?? '',
    departmentId: user.department?.id ?? null,
    branchId: user.branch?.id ?? null,
    namePrefix: user.namePrefix,
    designation: user.designation,
    gender: user.gender,
    hasPhoto: Boolean(user.avatarUrl),
  });
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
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
      requirePhoto: uploadsEnabled && !user.avatarUrl,
    }),
    [role, departmentList.length, branches.length, uploadsEnabled, user.avatarUrl],
  );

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
      setPhoto(picked);
      update('hasPhoto', true);
    } catch (error) {
      setPhotoError(error instanceof PhotoError ? error.message : 'Could not use that photo. Try another one.');
    }
  };

  const submit = async () => {
    if (submitting.current) return;
    setFormError(null);

    const found = validateProfile(values, rules);
    setErrors(found);
    if (hasErrors(found)) {
      setFormError('Some details need attention.');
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
        // Date of birth is part of Edit Profile only; registration leaves it untouched.
        ...(registering ? {} : { dateOfBirth: values.dateOfBirth || null }),
        ...(photoPublicId ? { photoPublicId } : {}),
      });

      applyUser(saved);
      setPhoto(null);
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
        setFormError(error instanceof Error ? error.message : 'Your profile could not be saved.');
      }
    } finally {
      submitting.current = false;
      setStage('idle');
    }
  };

  if (departments.isLoading || config.isLoading) return <LoadingState label="Loading the form..." />;
  if (departments.isError) {
    return <ErrorState error={departments.error} onRetry={() => void departments.refetch()} />;
  }

  const photoUri = photo?.uri ?? user.avatarUrl;
  const emailDomain = user.email.slice(user.email.lastIndexOf('@'));

  return (
    <KeyboardAwareScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* ------------------------------------------------------------- which form */}
      {registering ? (
        <View style={[styles.roleCard, role === 'FACULTY' && styles.roleCardFaculty]}>
          <View style={[styles.roleIcon, role === 'FACULTY' && styles.roleIconFaculty]}>
            {role === 'FACULTY' ? (
              <GraduationCap size={20} color={COLORS.whiteText} />
            ) : (
              <BookOpen size={20} color={COLORS.whiteText} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.roleTitle}>{role === 'FACULTY' ? 'Faculty registration' : 'Student registration'}</Text>
            <Text style={styles.roleHint}>
              Your {emailDomain} address makes this a {roleLabel(role).toLowerCase()} account.
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.roleReadOnly}>
          <Text style={styles.roleReadOnlyText}>{roleLabel(user.role)} profile</Text>
          <FacultyBadge role={user.role} />
          <Text style={styles.roleReadOnlyHint}>Set by your verified university email</Text>
        </View>
      )}

      {/* ------------------------------------------------------------------ photo */}
      <View style={[styles.section, styles.photoSection]}>
        {/* Initials follow what is typed; the server's placeholder name is never shown. */}
        <Avatar name={values.fullName.trim() || (registering ? '' : user.fullName)} uri={photoUri} size={96} role={role} />
        <TouchableOpacity
          style={[styles.photoBtn, (!uploadsEnabled || busy) && styles.disabled]}
          onPress={() => void choosePhoto()}
          disabled={!uploadsEnabled || busy}
          accessibilityRole="button"
          accessibilityLabel={photoUri ? 'Change profile photo' : 'Add profile photo'}
        >
          <Camera size={15} color={COLORS.primaryBrown} />
          <Text style={styles.photoBtnText}>{photoUri ? 'Change photo' : 'Add photo'}</Text>
        </TouchableOpacity>
        {photo ? <Text style={styles.photoHint}>New photo - it uploads when you save</Text> : null}
        {!uploadsEnabled ? (
          <Text style={styles.photoHint}>
            Photo upload is not available yet. You can add a photo once it is switched on.
          </Text>
        ) : null}
        {photoError ? <Text style={styles.error}>{photoError}</Text> : null}
        {errors.hasPhoto ? <Text style={styles.error}>{errors.hasPhoto}</Text> : null}
      </View>

      {/* ----------------------------------------------------------------- fields */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{role === 'FACULTY' ? 'Faculty details' : 'Student details'}</Text>

        <Text style={styles.label}>Name</Text>
        <TextInput
          style={[styles.input, errors.fullName ? styles.inputError : null]}
          value={values.fullName}
          onChangeText={(text) => update('fullName', text)}
          placeholder="Your full name"
          placeholderTextColor={COLORS.mutedText}
          maxLength={120}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="done"
          editable={!busy}
          accessibilityLabel="Name"
        />
        {errors.fullName ? <Text style={styles.error}>{errors.fullName}</Text> : null}
        <View style={styles.gap} />

        {role === 'FACULTY' ? (
          <>
            <Text style={styles.label}>Prefix</Text>
            <View style={styles.chips}>
              {NAME_PREFIX_OPTIONS.map((prefix) => (
                <FilterChip
                  key={prefix}
                  label={namePrefixLabel(prefix)}
                  isActive={values.namePrefix === prefix}
                  onPress={() => update('namePrefix', prefix)}
                />
              ))}
            </View>
            {errors.namePrefix ? <Text style={styles.error}>{errors.namePrefix}</Text> : null}
            <View style={styles.gap} />
          </>
        ) : null}

        <Text style={styles.label}>Department</Text>
        {departmentList.length > 0 ? (
          <View style={styles.chips}>
            {departmentList.map((department) => (
              <FilterChip
                key={department.id}
                label={department.name ?? department.shortName}
                isActive={values.departmentId === department.id}
                onPress={() => chooseDepartment(department.id)}
              />
            ))}
          </View>
        ) : (
          <Text style={styles.hint}>Your university has no departments set up yet.</Text>
        )}
        {errors.departmentId ? <Text style={styles.error}>{errors.departmentId}</Text> : null}
        <View style={styles.gap} />

        {branches.length > 0 ? (
          <>
            <Text style={styles.label}>Branch</Text>
            <View style={styles.chips}>
              {branches.map((branch) => (
                <FilterChip
                  key={branch.id}
                  label={branch.name}
                  isActive={values.branchId === branch.id}
                  onPress={() => update('branchId', branch.id)}
                />
              ))}
            </View>
            {errors.branchId ? <Text style={styles.error}>{errors.branchId}</Text> : null}
            <View style={styles.gap} />
          </>
        ) : null}

        {role === 'FACULTY' ? (
          <>
            <Text style={styles.label}>Designation</Text>
            <View style={styles.chips}>
              {DESIGNATION_OPTIONS.map((designation) => (
                <FilterChip
                  key={designation}
                  label={designationLabel(designation)}
                  isActive={values.designation === designation}
                  onPress={() => update('designation', designation)}
                />
              ))}
            </View>
            {errors.designation ? <Text style={styles.error}>{errors.designation}</Text> : null}
            <View style={styles.gap} />
          </>
        ) : null}

        <Text style={styles.label}>Gender</Text>
        <View style={styles.chips}>
          {GENDER_OPTIONS.map((option) => (
            <FilterChip
              key={option}
              label={genderLabel(option)}
              isActive={values.gender === option}
              onPress={() => update('gender', option)}
            />
          ))}
        </View>
        {errors.gender ? <Text style={styles.error}>{errors.gender}</Text> : null}

        {!registering ? (
          <>
            <View style={styles.gap} />
            <DateField
              label="Date of birth (optional)"
              value={values.dateOfBirth}
              onChange={(date) => update('dateOfBirth', date)}
              minDate={MIN_DATE}
              maxDate={latestBirthDate()}
              initialDate={new Date(latestBirthDate().getFullYear() - (role === 'FACULTY' ? 20 : 3), 0, 1)}
              error={errors.dateOfBirth}
            />
            {values.dateOfBirth ? (
              <TouchableOpacity onPress={() => update('dateOfBirth', '')} accessibilityRole="button">
                <Text style={styles.clearLink}>Remove date of birth</Text>
              </TouchableOpacity>
            ) : null}
          </>
        ) : null}
      </View>

      {formError ? (
        <View style={styles.formError}>
          <ShieldAlert size={14} color="#B23A3A" />
          <Text style={styles.formErrorText}>{formError}</Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.submit, busy && styles.disabled]}
        onPress={() => void submit()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={submitLabel}
      >
        {busy ? (
          <>
            <ActivityIndicator size="small" color={COLORS.whiteText} />
            <Text style={styles.submitText}>{stage === 'uploading' ? 'Uploading photo...' : 'Saving...'}</Text>
          </>
        ) : (
          <Text style={styles.submitText}>{submitLabel}</Text>
        )}
      </TouchableOpacity>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48 },
  section: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText, marginBottom: 12 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBrown,
    padding: 14,
    marginBottom: 14,
  },
  roleCardFaculty: { borderColor: COLORS.facultyBlue, backgroundColor: COLORS.facultyBlueSoft },
  roleIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleIconFaculty: { backgroundColor: COLORS.facultyBlue },
  roleTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  roleHint: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2, lineHeight: 16 },
  roleReadOnly: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
    marginBottom: 14,
  },
  roleReadOnlyText: { fontSize: 13.5, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  roleReadOnlyHint: { width: '100%', fontSize: 11.5, color: COLORS.mutedText, marginTop: 3 },
  photoSection: { alignItems: 'center' },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.lightBeige,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 12,
  },
  photoBtnText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.primaryBrown },
  photoHint: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 8, textAlign: 'center' },
  label: { fontSize: 12, fontWeight: FONTS.bold as any, color: COLORS.secondaryText, marginBottom: 6 },
  input: {
    height: 46,
    backgroundColor: '#FCFAF7',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.darkText,
  },
  inputError: { borderColor: '#D9A0A0' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  hint: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 6 },
  clearLink: { fontSize: 12, color: COLORS.accentOrange, fontWeight: FONTS.semibold as any, marginTop: 4 },
  gap: { height: 14 },
  error: { fontSize: 11.5, color: '#B23A3A', marginTop: 5 },
  formError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FDF4F4',
    borderWidth: 1,
    borderColor: '#E8C9C9',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  formErrorText: { flex: 1, fontSize: 12.5, color: '#B23A3A' },
  submit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryBrown,
    borderRadius: 14,
    paddingVertical: 14,
  },
  submitText: { color: COLORS.whiteText, fontSize: 14.5, fontWeight: FONTS.bold as any },
  disabled: { opacity: 0.5 },
});
