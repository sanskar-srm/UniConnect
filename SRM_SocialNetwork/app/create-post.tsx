import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChartNoAxesColumn,
  CircleCheck,
  FileText,
  Hand,
  ImagePlus,
  ListChecks,
  Megaphone,
  Minus,
  Plus,
  RefreshCw,
  Trophy,
  UsersRound,
  VenetianMask,
  X,
} from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DateField } from '../components/DateField';
import { FilterChip } from '../components/FilterChip';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../components/KeyboardAwareScrollView';
import { SECTION_META } from '../components/SectionSwitcher';
import { TagPill } from '../components/TagPill';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useCreatePost } from '../hooks/useFeed';
import { useCategories } from '../hooks/useMeta';
import { ApiError } from '../lib/api';
import { ASPECT_RATIO, audienceLabel, categoryLabel, MEETUP_CATEGORY_OPTIONS, meetupCategoryLabel } from '../lib/format';
import { getHomeSection, sectionFromParam, setHomeSection } from '../lib/homeSection';
import { PhotoError, pickPostPhoto, uploadPostPhoto, type PickedPhoto } from '../lib/photoUpload';
import type {
  AnnouncementAudience,
  CreatePostInput,
  HackathonMode,
  ImageAspect,
  MeetupCategory,
  PostCategory,
  PostSection,
  PostType,
} from '../types';

const MAX_CONTENT = 5000;
const MAX_QUESTION = 500;
const MAX_OPTION = 200;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 10;
const MAX_TAGS = 8;
const MAX_CAPTION = 2200;
const MAX_CONFESSION = 2000;
const MAX_SKILLS = 10;
const MAX_ROLES = 8;

interface OptionDraft {
  key: number;
  text: string;
}

type Icon = React.ComponentType<{ size: number; color: string }>;

const TYPE_META: Record<PostType, { label: string; icon: Icon }> = {
  POST: { label: 'Post', icon: FileText },
  POLL: { label: 'Poll', icon: ChartNoAxesColumn },
  QUIZ: { label: 'MCQ Quiz', icon: ListChecks },
  ANNOUNCEMENT: { label: 'Announcement', icon: Megaphone },
  IMAGE: { label: 'Photo', icon: ImagePlus },
  MEETUP: { label: 'Anyone up for?', icon: Hand },
  CONFESSION: { label: 'Confession', icon: VenetianMask },
  TEAM: { label: 'Find teammates', icon: UsersRound },
  HACKATHON: { label: 'Hackathon team', icon: Trophy },
};

/** What each half of Home can post. The server enforces the same split. */
function typesFor(section: PostSection, canAnnounce: boolean): PostType[] {
  return section === 'UNILEARN'
    ? ['POST', 'POLL', 'QUIZ', 'TEAM', 'HACKATHON']
    : ['POST', 'IMAGE', 'MEETUP', 'CONFESSION', ...(canAnnounce ? (['ANNOUNCEMENT'] as const) : [])];
}

/** Every 30 minutes from 6:00 to 23:30 - meetup times, picked rather than typed. */
const TIMES = Array.from({ length: 36 }, (_, index) => {
  const minutes = 6 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

function timeLabel(value: string): string {
  const [hours, minutes] = value.split(':').map(Number) as [number, number];
  const suffix = hours >= 12 ? 'pm' : 'am';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

/** A local date (YYYY-MM-DD) and time (HH:MM) as an ISO instant. */
function toInstant(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  return new Date(y, m - 1, d, hh, mm).toISOString();
}

/** Why an error happened, in the words the server used for the first failing field. */
function describeError(caught: unknown, fallback: string): string {
  if (caught instanceof PhotoError) return caught.message;
  if (!(caught instanceof ApiError)) return fallback;
  const details = caught.details as { message?: string }[] | undefined;
  return Array.isArray(details) && details[0]?.message ? details[0].message : caught.message;
}

function Stepper({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
}) {
  return (
    <View style={styles.stepper} accessibilityLabel={`${label}: ${value}`}>
      <TouchableOpacity
        style={[styles.stepBtn, value <= min && styles.disabled]}
        onPress={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        accessibilityRole="button"
        accessibilityLabel={`Fewer ${label.toLowerCase()}`}
      >
        <Minus size={16} color={COLORS.primaryBrown} />
      </TouchableOpacity>
      <Text style={styles.stepValue}>{value}</Text>
      <TouchableOpacity
        style={[styles.stepBtn, value >= max && styles.disabled]}
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        accessibilityRole="button"
        accessibilityLabel={`More ${label.toLowerCase()}`}
      >
        <Plus size={16} color={COLORS.primaryBrown} />
      </TouchableOpacity>
    </View>
  );
}

/** Free-text chips (skills, roles): type, press enter, tap a chip to remove it. */
function ChipInput({
  values,
  onChange,
  max,
  placeholder,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  max: number;
  placeholder: string;
}) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const value = draft.trim().replace(/^#/, '').slice(0, 32);
    setDraft('');
    if (!value || values.length >= max || values.some((item) => item.toLowerCase() === value.toLowerCase())) return;
    onChange([...values, value]);
  };
  return (
    <>
      <TextInput
        style={styles.tagInput}
        placeholder={placeholder}
        placeholderTextColor={COLORS.mutedText}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={add}
        onBlur={add}
        returnKeyType="done"
        maxLength={32}
      />
      {values.length > 0 ? (
        <View style={styles.tagsRow}>
          {values.map((value) => (
            <TagPill key={value} label={value} onRemove={() => onChange(values.filter((item) => item !== value))} />
          ))}
        </View>
      ) : null}
    </>
  );
}

export default function CreatePostScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const { user } = useAuth();
  const { data: categories } = useCategories();
  const createPost = useCreatePost();
  // Opened from a deep link or a web reload there is no screen to go back to.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const section: PostSection = sectionFromParam(params.section) ?? getHomeSection();
  const sectionMeta = SECTION_META[section];
  // Announcements are a faculty tool; the server refuses them from anyone else.
  const canAnnounce = user?.role === 'FACULTY' && user.verificationStatus === 'VERIFIED_FACULTY';
  const types = typesFor(section, canAnnounce);

  const [type, setType] = useState<PostType>('POST');
  const [category, setCategory] = useState<PostCategory>('GENERAL');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const nextKey = useRef(2);
  const [options, setOptions] = useState<OptionDraft[]>([
    { key: 0, text: '' },
    { key: 1, text: '' },
  ]);
  const [correctKey, setCorrectKey] = useState<number | null>(null);
  const [audience, setAudience] = useState<AnnouncementAudience>('ALL');
  const [tagDraft, setTagDraft] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Photo
  const [aspect, setAspect] = useState<ImageAspect>('4:5');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  // An upload that succeeded but whose post failed can be reused on retry.
  const uploaded = useRef<{ uri: string; aspect: ImageAspect; publicId: string } | null>(null);
  // Meetup
  const [meetupCategory, setMeetupCategory] = useState<MeetupCategory>('SPORTS');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('18:00');
  const [location, setLocation] = useState('');
  const [spots, setSpots] = useState(0);
  // Team / hackathon
  const [skills, setSkills] = useState<string[]>([]);
  const [teammates, setTeammates] = useState(2);
  const [mode, setMode] = useState<HackathonMode>('OFFLINE');
  const [currentMembers, setCurrentMembers] = useState(1);
  const [teamSizeCap, setTeamSizeCap] = useState(4);
  const [roles, setRoles] = useState<string[]>([]);

  const hasChoices = type === 'POLL' || type === 'QUIZ';
  const department = user?.department ?? null;
  const today = new Date();
  const inAYear = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
  const busy = createPost.isPending || uploadProgress !== null;

  const showCategory = ['POST', 'POLL', 'QUIZ', 'ANNOUNCEMENT', 'TEAM', 'HACKATHON'].includes(type);
  const showTags = ['POST', 'POLL', 'QUIZ', 'ANNOUNCEMENT'].includes(type);
  const titleRequired = type === 'MEETUP' || type === 'TEAM' || type === 'HACKATHON';
  const showTitle = titleRequired || type === 'POST' || type === 'ANNOUNCEMENT';
  const contentRequired = !['IMAGE', 'MEETUP', 'HACKATHON'].includes(type);
  const maxContent = hasChoices ? MAX_QUESTION : type === 'IMAGE' ? MAX_CAPTION : type === 'CONFESSION' ? MAX_CONFESSION : MAX_CONTENT;

  const addTag = () => {
    const tag = tagDraft.trim().replace(/^#/, '');
    if (!tag || tags.includes(tag) || tags.length >= MAX_TAGS) {
      setTagDraft('');
      return;
    }
    setTags([...tags, tag.slice(0, 32)]);
    setTagDraft('');
  };

  const setOptionText = (key: number, text: string) => {
    setOptions((previous) => previous.map((option) => (option.key === key ? { ...option, text } : option)));
    setError(null);
  };

  const addOption = () => {
    if (options.length >= MAX_OPTIONS) return;
    setOptions((previous) => [...previous, { key: nextKey.current++, text: '' }]);
  };

  const removeOption = (key: number) => {
    if (options.length <= MIN_OPTIONS) return;
    setOptions((previous) => previous.filter((option) => option.key !== key));
    if (correctKey === key) setCorrectKey(null);
  };

  const choosePhoto = async () => {
    setError(null);
    try {
      const picked = await pickPostPhoto(aspect);
      if (picked) setPhoto(picked);
    } catch (caught) {
      setError(describeError(caught, 'Could not open that photo.'));
    }
  };

  /** Mirrors the server's rules (Backend/src/schemas/post.schema.ts); the server re-checks. */
  const validate = (): string | null => {
    const text = content.trim();
    if (contentRequired && !text) {
      if (hasChoices) return 'Write the question.';
      if (type === 'CONFESSION') return 'Write your confession.';
      if (type === 'TEAM') return 'Describe the project.';
      return 'Write something before posting.';
    }
    if (titleRequired && title.trim().length < (type === 'HACKATHON' ? 2 : 3)) {
      return type === 'MEETUP' ? 'Say what you are up for.' : type === 'TEAM' ? 'Name the project.' : 'Name the hackathon.';
    }
    if (hasChoices) {
      if (text.length > MAX_QUESTION) return `Keep the question under ${MAX_QUESTION} characters.`;
      const trimmed = options.map((option) => option.text.trim());
      if (trimmed.some((option) => !option)) return 'Fill in every option, or remove the empty ones.';
      if (trimmed.length < MIN_OPTIONS) return `Add at least ${MIN_OPTIONS} options.`;
      if (new Set(trimmed.map((option) => option.toLowerCase())).size !== trimmed.length) {
        return 'Each option must be different.';
      }
      if (type === 'QUIZ' && (correctKey === null || !options.some((option) => option.key === correctKey))) {
        return 'Mark which option is correct.';
      }
    }
    if (type === 'ANNOUNCEMENT' && audience === 'DEPARTMENT' && !department) {
      return 'Add your department to your profile to post to department students.';
    }
    if (type === 'IMAGE' && !photo) return 'Choose a photo.';
    if (type === 'MEETUP' && eventDate && new Date(toInstant(eventDate, eventTime)).getTime() <= Date.now()) {
      return 'Choose a time in the future.';
    }
    if (type === 'TEAM' && skills.length === 0) return 'Add at least one skill you need.';
    if (type === 'HACKATHON') {
      if (!eventDate) return 'Choose the hackathon date.';
      if (teamSizeCap <= currentMembers) return 'The team is already full at that size.';
    }
    return null;
  };

  const buildInput = async (): Promise<CreatePostInput> => {
    const common = { category, content: content.trim() };
    const optionTexts = options.map((option) => option.text.trim());
    const withTitle = title.trim() ? { title: title.trim() } : {};
    const withTags = tags.length > 0 ? { tags } : {};

    switch (type) {
      case 'POLL':
        return { type, ...common, ...withTags, options: optionTexts };
      case 'QUIZ':
        return {
          type,
          ...common,
          ...withTags,
          options: optionTexts,
          correctOptionIndex: options.findIndex((option) => option.key === correctKey),
        };
      case 'ANNOUNCEMENT':
        return { type, ...common, ...withTitle, ...withTags, audience };
      case 'IMAGE': {
        let publicId =
          uploaded.current && uploaded.current.uri === photo!.uri && uploaded.current.aspect === aspect
            ? uploaded.current.publicId
            : null;
        if (!publicId) {
          setUploadProgress(0);
          try {
            publicId = await uploadPostPhoto(photo!, aspect, setUploadProgress);
          } finally {
            setUploadProgress(null);
          }
          uploaded.current = { uri: photo!.uri, aspect, publicId };
        }
        return { type, category: 'GENERAL', content: content.trim(), image: { publicId, aspect } };
      }
      case 'MEETUP':
        return {
          type,
          category: 'GENERAL',
          title: title.trim(),
          content: content.trim(),
          meetupCategory,
          ...(location.trim() ? { location: location.trim() } : {}),
          ...(eventDate ? { eventAt: toInstant(eventDate, eventTime) } : {}),
          ...(spots > 0 ? { spots } : {}),
        };
      case 'CONFESSION':
        return { type, category: 'GENERAL', content: content.trim() };
      case 'TEAM':
        return {
          type,
          ...common,
          title: title.trim(),
          skills,
          spots: teammates,
          ...(eventDate ? { eventAt: toInstant(eventDate, '23:59') } : {}),
        };
      case 'HACKATHON':
        return {
          type,
          ...common,
          title: title.trim(),
          eventAt: toInstant(eventDate, '23:59'),
          mode,
          currentMembers,
          teamSizeCap,
          rolesNeeded: roles,
          skills,
        };
      default:
        return { type: 'POST', section, ...common, ...withTitle, ...withTags };
    }
  };

  const submit = async () => {
    if (busy) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);

    try {
      const input = await buildInput();
      await createPost.mutateAsync(input);
      setHomeSection(section);
      leave();
    } catch (caught) {
      setError(describeError(caught, 'Could not publish the post.'));
    }
  };

  const ready =
    !busy &&
    (contentRequired ? content.trim().length > 0 : true) &&
    (type !== 'IMAGE' || photo !== null) &&
    (!titleRequired || title.trim().length > 0);

  const switchType = (item: PostType) => {
    setType(item);
    setError(null);
    if (item === 'HACKATHON' || item === 'MEETUP' || item === 'TEAM') setEventDate('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={leave} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Close">
          <X size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {TYPE_META[type].label}
          </Text>
          <Text style={[styles.headerSection, { color: sectionMeta.accent }]}>in {sectionMeta.label}</Text>
        </View>

        <TouchableOpacity
          onPress={() => void submit()}
          disabled={!ready}
          style={[styles.publishBtn, { backgroundColor: sectionMeta.accent }, !ready && styles.publishBtnDisabled]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Publish"
        >
          {busy ? <ActivityIndicator size="small" color={COLORS.whiteText} /> : <Text style={styles.publishText}>Post</Text>}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingWrapper>
        <KeyboardAwareScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.label}>Type</Text>
          <View style={styles.typeRow}>
            {types.map((item) => {
              const TypeIcon = TYPE_META[item].icon;
              const active = type === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[
                    styles.typeBtn,
                    active && { backgroundColor: sectionMeta.accent, borderColor: sectionMeta.accent },
                    item === 'ANNOUNCEMENT' && active && styles.typeBtnAnnouncement,
                  ]}
                  onPress={() => switchType(item)}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <TypeIcon size={16} color={active ? COLORS.whiteText : COLORS.primaryBrown} />
                  <Text style={[styles.typeText, active && styles.typeTextActive]}>{TYPE_META[item].label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {type === 'CONFESSION' ? (
            <View style={styles.guidelines} accessibilityRole="text">
              <VenetianMask size={16} color={COLORS.confessionInk} />
              <Text style={styles.guidelinesText}>
                Your name is never shown to anyone - not in the app, not in what the server sends. Be kind: no names,
                no harassment, nothing that identifies someone else. You can post up to 5 confessions a day and delete
                yours at any time.
              </Text>
            </View>
          ) : null}

          {type === 'ANNOUNCEMENT' ? (
            <>
              <Text style={styles.label}>Audience</Text>
              <View style={styles.audienceRow}>
                {(['ALL', 'DEPARTMENT'] as const).map((item) => {
                  const active = audience === item;
                  const unavailable = item === 'DEPARTMENT' && !department;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.audienceCard, active && styles.audienceCardActive, unavailable && styles.disabled]}
                      onPress={() => !unavailable && setAudience(item)}
                      disabled={unavailable}
                      activeOpacity={0.85}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active, disabled: unavailable }}
                    >
                      <Text style={[styles.audienceTitle, active && styles.audienceTitleActive]}>
                        {item === 'ALL' ? 'All' : 'Department students'}
                      </Text>
                      <Text style={styles.audienceHint}>
                        {item === 'ALL'
                          ? 'Everyone at your university is notified'
                          : department
                            ? `Only ${audienceLabel('DEPARTMENT', department.name ?? department.shortName)} are notified`
                            : 'Add a department to your profile first'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          {type === 'IMAGE' ? (
            <>
              <Text style={styles.label}>Shape</Text>
              <View style={styles.segment} accessibilityRole="radiogroup">
                {(['1:1', '4:5'] as const).map((item) => {
                  const active = aspect === item;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.segmentBtn, active && { backgroundColor: sectionMeta.accent }]}
                      onPress={() => {
                        if (item === aspect) return;
                        setAspect(item);
                        // A photo cropped for the other shape has to be framed again.
                        if (Platform.OS === 'android' || (Platform.OS === 'ios' && item === '1:1')) setPhoto(null);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      accessibilityLabel={item === '1:1' ? 'Square, 1 to 1' : 'Portrait, 4 to 5'}
                    >
                      <View style={[styles.shapeIcon, { aspectRatio: ASPECT_RATIO[item] }, active && styles.shapeIconActive]} />
                      <Text style={[styles.segmentText, active && styles.typeTextActive]}>
                        {item === '1:1' ? 'Square 1:1' : 'Portrait 4:5'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={[styles.photoFrame, { aspectRatio: ASPECT_RATIO[aspect] }]}>
                {photo ? (
                  <Image
                    source={{ uri: photo.uri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                    accessibilityLabel="Selected photo preview"
                  />
                ) : (
                  <TouchableOpacity style={styles.photoEmpty} onPress={() => void choosePhoto()} accessibilityRole="button">
                    <ImagePlus size={30} color={sectionMeta.accent} />
                    <Text style={styles.photoEmptyText}>Choose a photo</Text>
                    <Text style={styles.photoHint}>JPG, PNG or WebP, up to 5 MB</Text>
                  </TouchableOpacity>
                )}
                {uploadProgress !== null ? (
                  <View style={styles.progressOverlay} accessibilityLiveRegion="polite">
                    <Text style={styles.progressText}>Uploading {Math.round(uploadProgress * 100)}%</Text>
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${Math.round(uploadProgress * 100)}%` }]} />
                    </View>
                  </View>
                ) : null}
              </View>
              {photo ? (
                <TouchableOpacity style={styles.changePhoto} onPress={() => void choosePhoto()} disabled={busy} accessibilityRole="button">
                  <RefreshCw size={14} color={COLORS.primaryBrown} />
                  <Text style={styles.changePhotoText}>Choose another photo</Text>
                </TouchableOpacity>
              ) : null}
              <Text style={styles.hint}>
                {Platform.OS === 'android'
                  ? 'Drag and zoom to frame it when the photo opens.'
                  : 'The preview shows exactly what will be posted (the centre of the photo).'}
              </Text>
            </>
          ) : null}

          {type === 'MEETUP' ? (
            <>
              <Text style={styles.label}>What kind?</Text>
              <View style={styles.categoryWrap}>
                {MEETUP_CATEGORY_OPTIONS.map((item) => (
                  <View key={item} style={styles.chipSpacing}>
                    <FilterChip label={meetupCategoryLabel(item)} isActive={meetupCategory === item} onPress={() => setMeetupCategory(item)} />
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {showCategory ? (
            <>
              <Text style={styles.label}>Category</Text>
              <View style={styles.categoryWrap}>
                {(categories ?? []).map((item) => (
                  <View key={item} style={styles.chipSpacing}>
                    <FilterChip label={categoryLabel(item)} isActive={category === item} onPress={() => setCategory(item)} />
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {showTitle ? (
            <>
              <Text style={styles.label}>
                {type === 'MEETUP'
                  ? 'What are you up for?'
                  : type === 'TEAM'
                    ? 'Project title'
                    : type === 'HACKATHON'
                      ? 'Hackathon name'
                      : 'Title (optional)'}
              </Text>
              <TextInput
                style={styles.titleInput}
                placeholder={
                  type === 'MEETUP'
                    ? 'e.g. Anyone up for a cricket match Saturday morning?'
                    : type === 'TEAM'
                      ? 'e.g. Campus lost & found app'
                      : type === 'HACKATHON'
                        ? 'e.g. Smart India Hackathon 2026'
                        : type === 'ANNOUNCEMENT'
                          ? 'e.g. Lab moved to Friday'
                          : 'Give your post a headline'
                }
                placeholderTextColor={COLORS.mutedText}
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  setError(null);
                }}
                maxLength={type === 'TEAM' || type === 'HACKATHON' ? 120 : 160}
              />
            </>
          ) : null}

          <Text style={styles.label}>
            {hasChoices
              ? 'Question'
              : type === 'ANNOUNCEMENT'
                ? 'Announcement'
                : type === 'IMAGE'
                  ? 'Caption (optional)'
                  : type === 'MEETUP'
                    ? 'Details (optional)'
                    : type === 'CONFESSION'
                      ? 'Confession'
                      : type === 'TEAM'
                        ? 'About the project'
                        : type === 'HACKATHON'
                          ? 'About the team (optional)'
                          : 'Post'}
          </Text>
          <TextInput
            style={[styles.contentInput, (hasChoices || type === 'IMAGE' || type === 'MEETUP') && styles.questionInput]}
            placeholder={
              type === 'POLL'
                ? 'What do you want to ask?'
                : type === 'QUIZ'
                  ? 'Write the quiz question'
                  : type === 'ANNOUNCEMENT'
                    ? 'What should your audience know?'
                    : type === 'IMAGE'
                      ? 'Say something about it'
                      : type === 'MEETUP'
                        ? 'Bring your own bat, meet at the main ground...'
                        : type === 'CONFESSION'
                          ? 'Say what you could never say out loud'
                          : type === 'TEAM'
                            ? 'What are you building, and what will a teammate work on?'
                            : type === 'HACKATHON'
                              ? 'Your idea, your stack, what the team is like'
                              : section === 'UNILEARN'
                                ? 'Ask a doubt, share a resource, start a discussion...'
                                : "What's happening on campus?"
            }
            placeholderTextColor={COLORS.mutedText}
            value={content}
            onChangeText={(text) => {
              setContent(text);
              setError(null);
            }}
            multiline
            textAlignVertical="top"
            maxLength={maxContent}
          />
          <Text style={styles.counter}>
            {content.length} / {maxContent}
          </Text>

          {type === 'MEETUP' ? (
            <>
              <DateField
                label="Date (optional)"
                value={eventDate}
                onChange={setEventDate}
                minDate={today}
                maxDate={inAYear}
                initialDate={today}
              />
              {eventDate ? (
                <>
                  <Text style={styles.label}>Time</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timeRow}>
                    {TIMES.map((item) => (
                      <FilterChip key={item} label={timeLabel(item)} isActive={eventTime === item} onPress={() => setEventTime(item)} />
                    ))}
                  </ScrollView>
                  <TouchableOpacity onPress={() => setEventDate('')} accessibilityRole="button">
                    <Text style={styles.clearLink}>Remove date</Text>
                  </TouchableOpacity>
                </>
              ) : null}
              <Text style={styles.label}>Where (optional)</Text>
              <TextInput
                style={styles.titleInput}
                placeholder="e.g. Main ground, Block A canteen"
                placeholderTextColor={COLORS.mutedText}
                value={location}
                onChangeText={setLocation}
                maxLength={120}
              />
              <Text style={styles.label}>How many people can join? (0 = no limit)</Text>
              <Stepper value={spots} min={0} max={100} onChange={setSpots} label="Spots" />
            </>
          ) : null}

          {type === 'TEAM' ? (
            <>
              <Text style={styles.label}>Skills you need ({skills.length}/{MAX_SKILLS})</Text>
              <ChipInput values={skills} onChange={setSkills} max={MAX_SKILLS} placeholder="e.g. React Native, then press enter" />
              <Text style={styles.label}>Teammates needed</Text>
              <Stepper value={teammates} min={1} max={20} onChange={setTeammates} label="Teammates" />
              <DateField
                label="Deadline (optional)"
                value={eventDate}
                onChange={setEventDate}
                minDate={today}
                maxDate={inAYear}
                initialDate={today}
              />
            </>
          ) : null}

          {type === 'HACKATHON' ? (
            <>
              <DateField
                label="Hackathon date"
                value={eventDate}
                onChange={setEventDate}
                minDate={today}
                maxDate={inAYear}
                initialDate={today}
              />
              <Text style={styles.label}>Mode</Text>
              <View style={styles.segment} accessibilityRole="radiogroup">
                {(['OFFLINE', 'ONLINE'] as const).map((item) => (
                  <TouchableOpacity
                    key={item}
                    style={[styles.segmentBtn, mode === item && { backgroundColor: sectionMeta.accent }]}
                    onPress={() => setMode(item)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: mode === item }}
                  >
                    <Text style={[styles.segmentText, mode === item && styles.typeTextActive]}>
                      {item === 'ONLINE' ? 'Online' : 'Offline'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Already in the team</Text>
                  <Stepper
                    value={currentMembers}
                    min={1}
                    max={19}
                    onChange={(value) => {
                      setCurrentMembers(value);
                      if (teamSizeCap <= value) setTeamSizeCap(value + 1);
                    }}
                    label="Current members"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Team size</Text>
                  <Stepper value={teamSizeCap} min={currentMembers + 1} max={20} onChange={setTeamSizeCap} label="Team size" />
                </View>
              </View>
              <Text style={styles.hint}>
                {teamSizeCap - currentMembers} {teamSizeCap - currentMembers === 1 ? 'place' : 'places'} to fill. The post
                closes by itself when the team is full.
              </Text>
              <Text style={styles.label}>Roles needed ({roles.length}/{MAX_ROLES})</Text>
              <ChipInput values={roles} onChange={setRoles} max={MAX_ROLES} placeholder="e.g. Designer, then press enter" />
              <Text style={styles.label}>Skills ({skills.length}/{MAX_SKILLS})</Text>
              <ChipInput values={skills} onChange={setSkills} max={MAX_SKILLS} placeholder="e.g. Figma, then press enter" />
            </>
          ) : null}

          {hasChoices ? (
            <>
              <Text style={styles.label}>
                Options ({options.length}/{MAX_OPTIONS})
                {type === 'QUIZ' ? ' - tap the circle to mark the correct one' : ''}
              </Text>
              {options.map((option, index) => {
                const isCorrect = type === 'QUIZ' && correctKey === option.key;
                return (
                  <View key={option.key} style={styles.optionRow}>
                    {type === 'QUIZ' ? (
                      <TouchableOpacity
                        onPress={() => {
                          setCorrectKey(option.key);
                          setError(null);
                        }}
                        style={styles.correctToggle}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: isCorrect }}
                        accessibilityLabel={`Mark option ${index + 1} as correct`}
                        hitSlop={8}
                      >
                        {isCorrect ? <CircleCheck size={22} color={COLORS.successGreen} /> : <View style={styles.emptyCircle} />}
                      </TouchableOpacity>
                    ) : null}
                    <TextInput
                      style={[styles.optionInput, isCorrect && styles.optionInputCorrect]}
                      placeholder={`Option ${index + 1}`}
                      placeholderTextColor={COLORS.mutedText}
                      value={option.text}
                      onChangeText={(text) => setOptionText(option.key, text)}
                      maxLength={MAX_OPTION}
                      returnKeyType="done"
                    />
                    {options.length > MIN_OPTIONS ? (
                      <TouchableOpacity
                        onPress={() => removeOption(option.key)}
                        style={styles.removeOption}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove option ${index + 1}`}
                        hitSlop={8}
                      >
                        <X size={16} color={COLORS.mutedText} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}
              {options.length < MAX_OPTIONS ? (
                <TouchableOpacity style={styles.addOption} onPress={addOption} accessibilityRole="button">
                  <Plus size={15} color={COLORS.primaryBrown} />
                  <Text style={styles.addOptionText}>Add option</Text>
                </TouchableOpacity>
              ) : null}
              <Text style={styles.hint}>
                {type === 'POLL'
                  ? 'Everyone can vote once. Results show after voting.'
                  : 'Everyone gets one attempt. The answer is revealed only after they submit.'}
              </Text>
            </>
          ) : null}

          {showTags ? (
            <>
              <Text style={styles.label}>
                Tags ({tags.length}/{MAX_TAGS})
              </Text>
              <View style={styles.tagInputRow}>
                <TextInput
                  style={styles.tagInput}
                  placeholder="Add a tag and press enter"
                  placeholderTextColor={COLORS.mutedText}
                  value={tagDraft}
                  onChangeText={setTagDraft}
                  onSubmitEditing={addTag}
                  autoCapitalize="none"
                  returnKeyType="done"
                  maxLength={32}
                />
              </View>

              {tags.length > 0 && (
                <View style={styles.tagsRow}>
                  {tags.map((tag) => (
                    <TagPill key={tag} label={tag} onRemove={() => setTags(tags.filter((item) => item !== tag))} />
                  ))}
                </View>
              )}
            </>
          ) : null}

          {error && <Text style={styles.errorText}>{error}</Text>}

          <Text style={styles.footerNote}>
            {section === 'UNILEARN'
              ? `UniLearn posts are tagged with your department${department ? ` (${department.shortName})` : ''}. Photos can only be posted in UniLife.`
              : 'UniLife posts are seen by everyone at your university.'}
          </Text>
        </KeyboardAwareScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderBeige,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center', marginHorizontal: 8 },
  headerTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  headerSection: { fontSize: 11, fontWeight: FONTS.bold as any, marginTop: 1 },
  publishBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    minWidth: 72,
    alignItems: 'center',
  },
  publishBtnDisabled: { opacity: 0.45 },
  publishText: { color: COLORS.whiteText, fontWeight: FONTS.bold as any, fontSize: 13 },
  scroll: { padding: 16, paddingBottom: 60 },
  label: {
    fontSize: 12,
    fontWeight: FONTS.bold as any,
    color: COLORS.secondaryText,
    marginBottom: 8,
    marginTop: 14,
    letterSpacing: 0.3,
  },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  typeBtnAnnouncement: { backgroundColor: COLORS.facultyBlue, borderColor: COLORS.facultyBlue },
  typeText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.primaryBrown },
  typeTextActive: { color: COLORS.whiteText },
  guidelines: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.confessionSoft,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  guidelinesText: { flex: 1, fontSize: 12, color: COLORS.confessionInk, lineHeight: 17 },
  audienceRow: { gap: 8 },
  audienceCard: {
    borderWidth: 1.5,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 12,
  },
  audienceCardActive: { borderColor: COLORS.facultyBlue, backgroundColor: COLORS.facultyBlueSoft },
  audienceTitle: { fontSize: 13.5, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  audienceTitleActive: { color: COLORS.facultyBlue },
  audienceHint: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  disabled: { opacity: 0.5 },
  segment: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 40,
    borderRadius: 10,
  },
  segmentText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.primaryBrown },
  shapeIcon: { height: 16, borderWidth: 1.5, borderColor: COLORS.primaryBrown, borderRadius: 3 },
  shapeIconActive: { borderColor: COLORS.whiteText },
  photoFrame: {
    width: '100%',
    marginTop: 12,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.lightBeige,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  photoEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  photoEmptyText: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  photoHint: { fontSize: 11.5, color: COLORS.mutedText },
  progressOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    backgroundColor: 'rgba(37,26,20,0.65)',
  },
  progressText: { color: COLORS.whiteText, fontSize: 12, fontWeight: FONTS.bold as any, marginBottom: 6 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  progressFill: { height: 5, backgroundColor: COLORS.whiteText },
  changePhoto: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 10 },
  changePhotoText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.primaryBrown },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chipSpacing: { marginBottom: 8 },
  timeRow: { paddingVertical: 2 },
  clearLink: { fontSize: 12, color: COLORS.mutedText, marginTop: 8, textDecorationLine: 'underline' },
  titleInput: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    fontSize: 14,
    color: COLORS.darkText,
  },
  contentInput: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: COLORS.darkText,
    minHeight: 160,
    lineHeight: 20,
  },
  questionInput: { minHeight: 90 },
  counter: { fontSize: 11, color: COLORS.mutedText, textAlign: 'right', marginTop: 5 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
  },
  stepBtn: { width: 42, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 36, textAlign: 'center', fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  twoCol: { flexDirection: 'row', gap: 12 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  correctToggle: { width: 26, alignItems: 'center' },
  emptyCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: COLORS.borderBeige },
  optionInput: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    fontSize: 13.5,
    color: COLORS.darkText,
  },
  optionInputCorrect: { borderColor: `${COLORS.successGreen}90` },
  removeOption: { padding: 4 },
  addOption: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.lightBeige,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addOptionText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.primaryBrown },
  hint: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 8, lineHeight: 16 },
  tagInputRow: { flexDirection: 'row' },
  tagInput: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    fontSize: 13,
    color: COLORS.darkText,
  },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  errorText: { fontSize: 12, color: COLORS.errorRed, marginTop: 14 },
  footerNote: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 22,
    lineHeight: 16,
  },
});
