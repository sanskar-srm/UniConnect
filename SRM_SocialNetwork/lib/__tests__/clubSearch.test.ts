import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MIN_CLUB_SEARCH_LENGTH,
  filterClubs,
  matchClubs,
  type ClubLike,
} from '../clubSearch.ts';

/**
 * Home's search bar and the Clubs directory have to agree: a club the directory finds must be
 * one Home finds too, or whichever disagrees looks broken. Both go through here.
 */

const club = (id: string, name: string, category: string | null = null, description: string | null = null): ClubLike => ({
  id,
  name,
  category,
  description,
});

const clubs: ClubLike[] = [
  club('theia', 'Theia', 'Astronomy', 'Stargazing and telescope nights.'),
  club('robo', 'Robotics Club', 'Engineering', 'Build bots for competitions.'),
  club('debate', 'Debate Society', 'Culture', 'Weekly parliamentary debates.'),
  club('music', 'Music Circle', null, null),
];

const ids = (rows: ClubLike[]) => rows.map((row) => row.id);

test('a name match is found', () => {
  assert.deepEqual(ids(matchClubs(clubs, 'theia')), ['theia']);
});

test('matching ignores case', () => {
  assert.deepEqual(ids(matchClubs(clubs, 'THEIA')), ['theia']);
  assert.deepEqual(ids(matchClubs(clubs, 'ThEiA')), ['theia']);
});

test('surrounding whitespace is ignored', () => {
  assert.deepEqual(ids(matchClubs(clubs, '  robotics  ')), ['robo']);
});

test('a category match is found', () => {
  assert.deepEqual(ids(matchClubs(clubs, 'astronomy')), ['theia']);
});

test('a description match is found', () => {
  assert.deepEqual(ids(matchClubs(clubs, 'telescope')), ['theia']);
});

test('a club with no category or description still matches on its name', () => {
  assert.deepEqual(ids(matchClubs(clubs, 'music')), ['music']);
});

test('a name match outranks a description match', () => {
  const rows = [
    club('mentions', 'Photography', null, 'We sometimes debate which lens is best.'),
    club('named', 'Debate Society'),
  ];
  assert.deepEqual(ids(matchClubs(rows, 'debate')), ['named', 'mentions']);
});

test('a name that starts with the text outranks one that merely contains it', () => {
  const rows = [club('contains', 'The Robotics Club'), club('starts', 'Robotics Club')];
  assert.deepEqual(ids(matchClubs(rows, 'robotics')), ['starts', 'contains']);
});

test('ties keep the order they came in, which is the admin’s ordering', () => {
  const rows = [club('a', 'Art Club'), club('b', 'Art Society')];
  assert.deepEqual(ids(matchClubs(rows, 'art')), ['a', 'b']);
});

test('nothing matching is an empty list, not everything', () => {
  assert.deepEqual(matchClubs(clubs, 'quidditch'), []);
});

test('a query shorter than the minimum matches nothing', () => {
  assert.equal(MIN_CLUB_SEARCH_LENGTH, 2);
  assert.deepEqual(matchClubs(clubs, 'r'), []);
  assert.deepEqual(matchClubs(clubs, ''), []);
  assert.deepEqual(matchClubs(clubs, '   '), []);
});

test('results are capped, so clubs never crowd out the people below them', () => {
  const many = Array.from({ length: 10 }, (_, at) => club(`c${at}`, `Club ${at}`));
  assert.equal(matchClubs(many, 'club').length, 3);
  assert.equal(matchClubs(many, 'club', 5).length, 5);
});

test('matching does not mutate the list it was given', () => {
  const rows = [club('b', 'Beta'), club('a', 'Alpha')];
  matchClubs(rows, 'a');
  assert.deepEqual(ids(rows), ['b', 'a']);
});

test('the directory filter shows everything while the box is empty', () => {
  assert.equal(filterClubs(clubs, '').length, clubs.length);
  assert.equal(filterClubs(clubs, '   ').length, clubs.length);
});

test('the directory filter has no minimum length, unlike search', () => {
  // One character is a real filter for a directory you are narrowing, and useless as a search
  // result set - "r" here legitimately hits four clubs through their categories and blurbs.
  assert.ok(filterClubs(clubs, 'r').length > 0);
  assert.deepEqual(matchClubs(clubs, 'r'), []);
});

test('the directory filter is uncapped', () => {
  const many = Array.from({ length: 10 }, (_, at) => club(`c${at}`, `Club ${at}`));
  assert.equal(filterClubs(many, 'club').length, 10);
});

test('the two agree on what matches', () => {
  for (const query of ['theia', 'astronomy', 'telescope', 'music', 'quidditch']) {
    const searched = new Set(ids(matchClubs(clubs, query, 100)));
    const filtered = new Set(ids(filterClubs(clubs, query)));
    assert.deepEqual(searched, filtered, `disagreed on "${query}"`);
  }
});
