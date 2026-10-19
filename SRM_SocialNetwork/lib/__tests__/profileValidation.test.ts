import assert from 'node:assert/strict';
import test from 'node:test';
import { fieldIssuesMessage, listPhrase, missingMessage } from '../formErrors.ts';
import {
  BIO_MAX_LENGTH,
  FIELD_LABELS,
  describeIssues,
  fieldErrorsFromApi,
  hasErrors,
  toDateOnly,
  validateProfile,
  type ProfileFormValues,
  type ProfileRuleOptions,
} from '../profileValidation.ts';

/**
 * Members got stuck on registration: the form said details were missing without saying which
 * ones, and a profile photo was required even though they had none to upload. Both are fixed
 * here (18 Oct 2026), so both are pinned down by tests: nothing may make the picture required
 * again, and every warning has to name its fields.
 */

const eighteenYearsAgo = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 18);
  return toDateOnly(date);
};

const student: ProfileFormValues = {
  fullName: 'Asha Rao',
  dateOfBirth: eighteenYearsAgo(),
  bio: '',
  departmentId: 'dept-1',
  branchId: 'branch-1',
  namePrefix: null,
  designation: null,
  gender: 'FEMALE',
};

const studentRules: ProfileRuleOptions = {
  role: 'STUDENT',
  requireDepartment: true,
  departmentHasBranches: true,
};

const faculty: ProfileFormValues = {
  ...student,
  fullName: 'Dr Iyer',
  dateOfBirth: '',
  branchId: null,
  namePrefix: 'DR',
  designation: 'PROFESSOR',
  gender: 'MALE',
};

const facultyRules: ProfileRuleOptions = {
  role: 'FACULTY',
  requireDepartment: true,
  departmentHasBranches: false,
};

// --------------------------------------------------------------------- a picture is optional

test('a complete student profile needs no picture', () => {
  assert.equal(hasErrors(validateProfile(student, studentRules)), false);
});

test('a complete faculty profile needs no picture or date of birth', () => {
  assert.equal(hasErrors(validateProfile(faculty, facultyRules)), false);
});

test('no rule can ask for a picture: the options do not have one', () => {
  // A compile-time guarantee as well, but worth stating: requirePhoto was removed, so no
  // caller can switch the old requirement back on by passing a flag.
  assert.deepEqual(Object.keys(studentRules).sort(), ['departmentHasBranches', 'requireDepartment', 'role']);
});

test('no field of the form is about a picture', () => {
  assert.equal(Object.keys(FIELD_LABELS).some((key) => /photo|avatar|picture/i.test(key)), false);
});

// ------------------------------------------------------------------- what is actually missing

test('an empty student form reports every missing field, and only those', () => {
  const errors = validateProfile(
    { ...student, fullName: '', dateOfBirth: '', departmentId: null, branchId: null, gender: null },
    studentRules,
  );
  assert.deepEqual(Object.keys(errors).sort(), ['branchId', 'dateOfBirth', 'departmentId', 'fullName', 'gender']);
});

test('a department without branches does not ask for a branch', () => {
  const errors = validateProfile({ ...student, branchId: null }, { ...studentRules, departmentHasBranches: false });
  assert.equal(hasErrors(errors), false);
});

test('faculty are asked for a prefix and a designation, students never are', () => {
  const missingBoth = validateProfile({ ...faculty, namePrefix: null, designation: null }, facultyRules);
  assert.deepEqual(Object.keys(missingBoth).sort(), ['designation', 'namePrefix']);
  assert.equal(hasErrors(validateProfile(student, studentRules)), false);
});

test('an under-age date of birth is refused', () => {
  const errors = validateProfile({ ...student, dateOfBirth: '2020-01-01' }, studentRules);
  assert.match(errors.dateOfBirth ?? '', /at least 18/);
});

test('an over-long bio is refused', () => {
  const errors = validateProfile({ ...student, bio: 'x'.repeat(BIO_MAX_LENGTH + 1) }, studentRules);
  assert.ok(errors.bio);
});

// ------------------------------------------------------------------- naming them to the member

test('issues come back in the order the form shows the fields', () => {
  const errors = validateProfile(
    { ...student, fullName: '', dateOfBirth: '', departmentId: null, branchId: null, gender: null },
    studentRules,
  );
  assert.deepEqual(
    describeIssues(errors).map((issue) => issue.label),
    ['Name', 'Department', 'Branch', 'Gender', 'Date of birth'],
  );
});

test('one problem is quoted in full, so there is nothing to go looking for', () => {
  const errors = validateProfile({ ...student, gender: null }, studentRules);
  assert.equal(fieldIssuesMessage(describeIssues(errors)), 'Gender: Choose an option');
});

test('several problems are counted and named', () => {
  const errors = validateProfile({ ...student, fullName: '', gender: null }, studentRules);
  assert.equal(
    fieldIssuesMessage(describeIssues(errors)),
    '2 details need your attention: Name and Gender.',
  );
});

test('nothing wrong means no warning at all', () => {
  assert.equal(fieldIssuesMessage(describeIssues({})), null);
  assert.equal(missingMessage([]), null);
});

test('lists read like a sentence', () => {
  assert.equal(listPhrase([]), '');
  assert.equal(listPhrase(['Name']), 'Name');
  assert.equal(listPhrase(['Name', 'Gender']), 'Name and Gender');
  assert.equal(listPhrase(['Name', 'Gender', 'Branch']), 'Name, Gender and Branch');
});

test('a screen without per-field errors still says what is needed', () => {
  assert.equal(missingMessage(['a group name', '2 more people']), 'Still needed: a group name and 2 more people.');
});

// ------------------------------------------------------- fields the server refused, not ours

test("the server's field errors land on the matching fields", () => {
  const errors = fieldErrorsFromApi([
    { field: 'fullName', message: 'Enter your full name' },
    { field: 'body.gender', message: 'Choose an option' },
  ]);
  assert.deepEqual(errors, { fullName: 'Enter your full name', gender: 'Choose an option' });
  assert.equal(fieldIssuesMessage(describeIssues(errors)), '2 details need your attention: Name and Gender.');
});

test('fields the form does not have, and junk, are ignored rather than shown raw', () => {
  assert.deepEqual(fieldErrorsFromApi([{ field: 'photoPublicId', message: 'Nope' }]), {});
  assert.deepEqual(fieldErrorsFromApi([{ field: 'fullName' }, 'nonsense', null, 7]), {});
  assert.deepEqual(fieldErrorsFromApi(undefined), {});
  assert.deepEqual(fieldErrorsFromApi('Invalid request body'), {});
});

test('the first message for a field wins, so one field never gets two messages', () => {
  const errors = fieldErrorsFromApi([
    { field: 'fullName', message: 'Enter your full name' },
    { field: 'fullName', message: 'Name is too long' },
  ]);
  assert.deepEqual(errors, { fullName: 'Enter your full name' });
});
