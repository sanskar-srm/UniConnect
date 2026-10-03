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
import { Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { BackButton } from '../components/BackButton';
import { DateField } from '../components/DateField';
import { FilterChip } from '../components/FilterChip';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../components/KeyboardAwareScrollView';
import { useSectionMeta } from '../components/SectionSwitcher';
import { TagPill } from '../components/TagPill';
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
import { useTheme } from '../theme';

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

/** Inline equivalent of `shadow-sm shadow-black/10` for the selected type chip (see the chip's className). */
const SELECTED_SHADOW = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.1,
  shadowRadius: 2,
  elevation: 1,
} as const;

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

/** A section label above a field. */
function FieldLabel({ children }: { children: React.ReactNode }) {
  return <Text className="mb-2 mt-3.5 text-xs font-bold tracking-[0.3px] text-subtle">{children}</Text>;
}

function Hint({ children }: { children: React.ReactNode }) {
  return <Text className="text-muted-foreground mt-2 text-[11.5px] leading-4">{children}</Text>;
}

/** Shared look for the single-line inputs on this screen. */
const FIELD = 'bg-card h-12 rounded-xl px-3.5 text-sm shadow-none sm:h-12';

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
  const { colors } = useTheme();
  return (
    <View
      className="bg-card border-border flex-row items-center self-start rounded-xl border"
      accessibilityLabel={`${label}: ${value}`}
    >
      <Button
        variant="ghost"
        className="h-10 w-[42px] rounded-l-xl rounded-r-none px-0"
        onPress={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        accessibilityLabel={`Fewer ${label.toLowerCase()}`}
      >
        <Minus size={16} color={colors.primary} />
      </Button>
      <Text className="min-w-9 text-center text-[15px] font-bold">{value}</Text>
      <Button
        variant="ghost"
        className="h-10 w-[42px] rounded-l-none rounded-r-xl px-0"
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        accessibilityLabel={`More ${label.toLowerCase()}`}
      >
        <Plus size={16} color={colors.primary} />
      </Button>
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
  const { colors } = useTheme();
  const [draft, setDraft] = useState('');
  const add = () => {
    const value = draft.trim().replace(/^#/, '').slice(0, 32);
    setDraft('');
    if (!value || values.length >= max || values.some((item) => item.toLowerCase() === value.toLowerCase())) return;
    onChange([...values, value]);
  };
  return (
    <>
      <Input
        className={FIELD}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={add}
        onBlur={add}
        returnKeyType="done"
        maxLength={32}
      />
      {values.length > 0 ? (
        <View className="mt-2.5 flex-row flex-wrap">
          {values.map((value) => (
            <TagPill key={value} label={value} onRemove={() => onChange(values.filter((item) => item !== value))} />
          ))}
        </View>
      ) : null}
    </>
  );
}

/** Two or more equal options in a row (photo shape, hackathon mode). */
function Segment({ children }: { children: React.ReactNode }) {
  return (
    <View className="bg-card border-border flex-row gap-[3px] rounded-xl border p-[3px]" accessibilityRole="radiogroup">
      {children}
    </View>
  );
}

function SegmentOption({
  active,
  accent,
  onPress,
  label,
  accessibilityLabel,
  children,
}: {
  active: boolean;
  accent: string;
  onPress: () => void;
  label: string;
  accessibilityLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      // `active:` stays unconditional (adding it after mount remounts the view); the selected
      // option's inline background overrides it.
      className="active:bg-secondary min-h-10 flex-1 flex-row items-center justify-center gap-[7px] rounded-[10px]"
      style={active ? { backgroundColor: accent } : undefined}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {children}
      <Text className={cn('text-[12.5px] font-bold', active ? 'text-on-accent' : 'text-primary')}>{label}</Text>
    </Pressable>
  );
}

export default function CreatePostScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const { user } = useAuth();
  const { data: categories } = useCategories();
  const createPost = useCreatePost();
  // Opened from a deep link or a web reload there is no screen to go back to.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const section: PostSection = sectionFromParam(params.section) ?? getHomeSection();
  const sectionMeta = useSectionMeta(section);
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
    <SafeAreaView className="bg-background flex-1">
      <View className="bg-background border-border/70 min-h-[60px] flex-row items-center justify-between border-b px-4 py-2.5">
        <BackButton icon="close" onPress={leave} />

        <View className="mx-2 flex-1 items-center">
          <Text className="text-[15px] font-bold" numberOfLines={1}>
            {TYPE_META[type].label}
          </Text>
          <Text className="mt-px text-[11px] font-bold" style={{ color: sectionMeta.accent }}>
            in {sectionMeta.label}
          </Text>
        </View>

        <Button
          size="sm"
          onPress={() => void submit()}
          disabled={!ready && !busy}
          loading={busy}
          accessibilityLabel="Publish"
          className="h-9 min-w-[72px] rounded-full px-[18px]"
          style={{ backgroundColor: sectionMeta.accent }}
        >
          <Text className="text-on-accent text-[13px] font-bold">Post</Text>
        </Button>
      </View>

      <KeyboardAvoidingWrapper isModal>
        {/* contentContainerStyle, not contentContainerClassName: this is a custom wrapper, not a
            NativeWind-native ScrollView, so a *ClassName prop breaks its CSS interop (which surfaces
            as the misleading "Couldn't find a navigation context" crash). */}
        <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
          <FieldLabel>Type</FieldLabel>
          <View className="flex-row flex-wrap gap-2">
            {types.map((item) => {
              const TypeIcon = TYPE_META[item].icon;
              const active = type === item;
              const activeColor = item === 'ANNOUNCEMENT' ? colors.faculty : sectionMeta.accent;
              return (
                <Pressable
                  key={item}
                  className={cn(
                    // Only toggle plain styles here. Conditional `shadow-*` (which sets CSS variables) or
                    // pseudo-classes make css-interop "upgrade" the mounted component, and its dev warning
                    // crashes with "Couldn't find a navigation context". The selected shadow is inline instead.
                    'flex-row items-center gap-1.5 rounded-xl border px-3 py-[9px] bg-card border-border active:bg-secondary',
                  )}
                  style={active ? { backgroundColor: activeColor, borderColor: activeColor, ...SELECTED_SHADOW } : undefined}
                  onPress={() => switchType(item)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <TypeIcon size={16} color={active ? colors.onAccent : colors.primary} />
                  <Text className={cn('text-[12.5px] font-bold', active ? 'text-on-accent' : 'text-primary')}>
                    {TYPE_META[item].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {type === 'CONFESSION' ? (
            <View className="mt-3.5 flex-row gap-2 rounded-xl bg-confession-soft p-3" accessibilityRole="text">
              <VenetianMask size={16} color={colors.confession} />
              <Text className="flex-1 text-xs leading-[17px] text-confession">
                Your name is never shown to anyone - not in the app, not in what the server sends. Be kind: no names,
                no harassment, nothing that identifies someone else. You can post up to 5 confessions a day and delete
                yours at any time.
              </Text>
            </View>
          ) : null}

          {type === 'ANNOUNCEMENT' ? (
            <>
              <FieldLabel>Audience</FieldLabel>
              <View className="gap-2">
                {(['ALL', 'DEPARTMENT'] as const).map((item) => {
                  const active = audience === item;
                  const unavailable = item === 'DEPARTMENT' && !department;
                  return (
                    <Pressable
                      key={item}
                      className={cn(
                        'rounded-xl border-[1.5px] p-3 active:bg-secondary/60',
                        active ? 'border-faculty bg-faculty-soft active:bg-faculty-soft' : 'bg-card border-border',
                        unavailable && 'opacity-50',
                      )}
                      onPress={() => !unavailable && setAudience(item)}
                      disabled={unavailable}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active, disabled: unavailable }}
                    >
                      <Text className={cn('text-[13.5px] font-bold', active && 'text-faculty')}>
                        {item === 'ALL' ? 'All' : 'Department students'}
                      </Text>
                      <Text className="text-muted-foreground mt-0.5 text-[11.5px]">
                        {item === 'ALL'
                          ? 'Everyone at your university is notified'
                          : department
                            ? `Only ${audienceLabel('DEPARTMENT', department.name ?? department.shortName)} are notified`
                            : 'Add a department to your profile first'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {type === 'IMAGE' ? (
            <>
              <FieldLabel>Shape</FieldLabel>
              <Segment>
                {(['1:1', '4:5'] as const).map((item) => {
                  const active = aspect === item;
                  return (
                    <SegmentOption
                      key={item}
                      active={active}
                      accent={sectionMeta.accent}
                      label={item === '1:1' ? 'Square 1:1' : 'Portrait 4:5'}
                      accessibilityLabel={item === '1:1' ? 'Square, 1 to 1' : 'Portrait, 4 to 5'}
                      onPress={() => {
                        if (item === aspect) return;
                        setAspect(item);
                        // A photo cropped for the other shape has to be framed again.
                        if (Platform.OS === 'android' || (Platform.OS === 'ios' && item === '1:1')) setPhoto(null);
                      }}
                    >
                      <View
                        className={cn('h-4 rounded-[3px] border-[1.5px]', active ? 'border-on-accent' : 'border-primary')}
                        style={{ aspectRatio: ASPECT_RATIO[item] }}
                      />
                    </SegmentOption>
                  );
                })}
              </Segment>

              <View
                className="bg-secondary border-border mt-3 w-full overflow-hidden rounded-2xl border"
                style={{ aspectRatio: ASPECT_RATIO[aspect] }}
              >
                {photo ? (
                  <Image
                    source={{ uri: photo.uri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                    accessibilityLabel="Selected photo preview"
                  />
                ) : (
                  <Pressable
                    className="active:bg-border/40 flex-1 items-center justify-center gap-1.5"
                    onPress={() => void choosePhoto()}
                    accessibilityRole="button"
                  >
                    <View className="bg-card h-14 w-14 items-center justify-center rounded-full shadow-sm shadow-black/10">
                      <ImagePlus size={26} color={sectionMeta.accent} />
                    </View>
                    <Text className="mt-1 text-sm font-bold">Choose a photo</Text>
                    <Text className="text-muted-foreground text-[11.5px]">JPG, PNG or WebP, up to 5 MB</Text>
                  </Pressable>
                )}
                {uploadProgress !== null ? (
                  <View className="absolute bottom-0 left-0 right-0 bg-scrim/65 p-3" accessibilityLiveRegion="polite">
                    <Text className="mb-1.5 text-xs font-bold text-white">
                      Uploading {Math.round(uploadProgress * 100)}%
                    </Text>
                    <Progress
                      value={Math.round(uploadProgress * 100)}
                      className="h-[5px] bg-white/30"
                      indicatorClassName="bg-white"
                    />
                  </View>
                ) : null}
              </View>
              {photo ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="-ml-2 mt-1.5 self-start"
                  onPress={() => void choosePhoto()}
                  disabled={busy}
                >
                  <RefreshCw size={14} color={colors.primary} />
                  <Text className="text-primary text-[12.5px] font-bold">Choose another photo</Text>
                </Button>
              ) : null}
              <Hint>
                {Platform.OS === 'android'
                  ? 'Drag and zoom to frame it when the photo opens.'
                  : 'The preview shows exactly what will be posted (the centre of the photo).'}
              </Hint>
            </>
          ) : null}

          {type === 'MEETUP' ? (
            <>
              <FieldLabel>What kind?</FieldLabel>
              <View className="flex-row flex-wrap gap-y-2">
                {MEETUP_CATEGORY_OPTIONS.map((item) => (
                  <FilterChip
                    key={item}
                    label={meetupCategoryLabel(item)}
                    isActive={meetupCategory === item}
                    onPress={() => setMeetupCategory(item)}
                  />
                ))}
              </View>
            </>
          ) : null}

          {showCategory ? (
            <>
              <FieldLabel>Category</FieldLabel>
              <View className="flex-row flex-wrap gap-y-2">
                {(categories ?? []).map((item) => (
                  <FilterChip key={item} label={categoryLabel(item)} isActive={category === item} onPress={() => setCategory(item)} />
                ))}
              </View>
            </>
          ) : null}

          {showTitle ? (
            <>
              <FieldLabel>
                {type === 'MEETUP'
                  ? 'What are you up for?'
                  : type === 'TEAM'
                    ? 'Project title'
                    : type === 'HACKATHON'
                      ? 'Hackathon name'
                      : 'Title (optional)'}
              </FieldLabel>
              <Input
                className={FIELD}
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
                placeholderTextColor={colors.mutedForeground}
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  setError(null);
                }}
                maxLength={type === 'TEAM' || type === 'HACKATHON' ? 120 : 160}
              />
            </>
          ) : null}

          <FieldLabel>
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
          </FieldLabel>
          <Textarea
            className={cn(
              'bg-card rounded-xl p-3.5 text-sm leading-5 shadow-none',
              hasChoices || type === 'IMAGE' || type === 'MEETUP' ? 'min-h-[90px]' : 'min-h-40',
            )}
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
            placeholderTextColor={colors.mutedForeground}
            value={content}
            onChangeText={(text) => {
              setContent(text);
              setError(null);
            }}
            numberOfLines={Platform.OS === 'web' ? 6 : 12}
            maxLength={maxContent}
          />
          <Text className="text-muted-foreground mt-1 text-right text-[11px]">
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
                  <FieldLabel>Time</FieldLabel>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="py-0.5">
                    {TIMES.map((item) => (
                      <FilterChip key={item} label={timeLabel(item)} isActive={eventTime === item} onPress={() => setEventTime(item)} />
                    ))}
                  </ScrollView>
                  <Pressable onPress={() => setEventDate('')} accessibilityRole="button" className="mt-2 self-start">
                    <Text className="text-muted-foreground text-xs underline">Remove date</Text>
                  </Pressable>
                </>
              ) : null}
              <FieldLabel>Where (optional)</FieldLabel>
              <Input
                className={FIELD}
                placeholder="e.g. Main ground, Block A canteen"
                placeholderTextColor={colors.mutedForeground}
                value={location}
                onChangeText={setLocation}
                maxLength={120}
              />
              <FieldLabel>How many people can join? (0 = no limit)</FieldLabel>
              <Stepper value={spots} min={0} max={100} onChange={setSpots} label="Spots" />
            </>
          ) : null}

          {type === 'TEAM' ? (
            <>
              <FieldLabel>
                Skills you need ({skills.length}/{MAX_SKILLS})
              </FieldLabel>
              <ChipInput values={skills} onChange={setSkills} max={MAX_SKILLS} placeholder="e.g. React Native, then press enter" />
              <FieldLabel>Teammates needed</FieldLabel>
              <Stepper value={teammates} min={1} max={20} onChange={setTeammates} label="Teammates" />
              <DateField
                label="Deadline (optional)"
                value={eventDate}
                onChange={setEventDate}
                minDate={today}
                maxDate={inAYear}
                initialDate={today}
                className="mb-3.5 mt-3.5"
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
                className="mt-3.5"
              />
              <FieldLabel>Mode</FieldLabel>
              <Segment>
                {(['OFFLINE', 'ONLINE'] as const).map((item) => (
                  <SegmentOption
                    key={item}
                    active={mode === item}
                    accent={sectionMeta.accent}
                    label={item === 'ONLINE' ? 'Online' : 'Offline'}
                    onPress={() => setMode(item)}
                  />
                ))}
              </Segment>
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <FieldLabel>Already in the team</FieldLabel>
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
                <View className="flex-1">
                  <FieldLabel>Team size</FieldLabel>
                  <Stepper value={teamSizeCap} min={currentMembers + 1} max={20} onChange={setTeamSizeCap} label="Team size" />
                </View>
              </View>
              <Hint>
                {teamSizeCap - currentMembers} {teamSizeCap - currentMembers === 1 ? 'place' : 'places'} to fill. The post
                closes by itself when the team is full.
              </Hint>
              <FieldLabel>
                Roles needed ({roles.length}/{MAX_ROLES})
              </FieldLabel>
              <ChipInput values={roles} onChange={setRoles} max={MAX_ROLES} placeholder="e.g. Designer, then press enter" />
              <FieldLabel>
                Skills ({skills.length}/{MAX_SKILLS})
              </FieldLabel>
              <ChipInput values={skills} onChange={setSkills} max={MAX_SKILLS} placeholder="e.g. Figma, then press enter" />
            </>
          ) : null}

          {hasChoices ? (
            <>
              <FieldLabel>
                Options ({options.length}/{MAX_OPTIONS})
                {type === 'QUIZ' ? ' - tap the circle to mark the correct one' : ''}
              </FieldLabel>
              {options.map((option, index) => {
                const isCorrect = type === 'QUIZ' && correctKey === option.key;
                return (
                  <View key={option.key} className="mb-2 flex-row items-center gap-2">
                    {type === 'QUIZ' ? (
                      <Pressable
                        onPress={() => {
                          setCorrectKey(option.key);
                          setError(null);
                        }}
                        className="w-[26px] items-center"
                        accessibilityRole="radio"
                        accessibilityState={{ checked: isCorrect }}
                        accessibilityLabel={`Mark option ${index + 1} as correct`}
                        hitSlop={8}
                      >
                        {isCorrect ? (
                          <CircleCheck size={22} color={colors.success} />
                        ) : (
                          <View className="border-border h-5 w-5 rounded-full border-2" />
                        )}
                      </Pressable>
                    ) : null}
                    <Input
                      className={cn(
                        'bg-card h-11 flex-1 rounded-xl px-3 text-[13.5px] shadow-none sm:h-11',
                        isCorrect && 'border-success/60',
                      )}
                      placeholder={`Option ${index + 1}`}
                      placeholderTextColor={colors.mutedForeground}
                      value={option.text}
                      onChangeText={(text) => setOptionText(option.key, text)}
                      maxLength={MAX_OPTION}
                      returnKeyType="done"
                    />
                    {options.length > MIN_OPTIONS ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onPress={() => removeOption(option.key)}
                        accessibilityLabel={`Remove option ${index + 1}`}
                        hitSlop={8}
                        className="rounded-full"
                      >
                        <X size={16} color={colors.mutedForeground} />
                      </Button>
                    ) : null}
                  </View>
                );
              })}
              {options.length < MAX_OPTIONS ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="border-border h-9 self-start rounded-full border px-3"
                  onPress={addOption}
                >
                  <Plus size={15} color={colors.primary} />
                  <Text className="text-primary text-[12.5px] font-bold">Add option</Text>
                </Button>
              ) : null}
              <Hint>
                {type === 'POLL'
                  ? 'Everyone can vote once. Results show after voting.'
                  : 'Everyone gets one attempt. The answer is revealed only after they submit.'}
              </Hint>
            </>
          ) : null}

          {showTags ? (
            <>
              <FieldLabel>
                Tags ({tags.length}/{MAX_TAGS})
              </FieldLabel>
              <Input
                className={FIELD}
                placeholder="Add a tag and press enter"
                placeholderTextColor={colors.mutedForeground}
                value={tagDraft}
                onChangeText={setTagDraft}
                onSubmitEditing={addTag}
                autoCapitalize="none"
                returnKeyType="done"
                maxLength={32}
              />

              {tags.length > 0 && (
                <View className="mt-2.5 flex-row flex-wrap">
                  {tags.map((tag) => (
                    <TagPill key={tag} label={tag} onRemove={() => setTags(tags.filter((item) => item !== tag))} />
                  ))}
                </View>
              )}
            </>
          ) : null}

          {error && (
            <View className="mt-3.5 rounded-xl border border-destructive/30 bg-destructive-soft p-2.5">
              <Text className="text-destructive text-xs">{error}</Text>
            </View>
          )}

          <Text className="text-muted-foreground mt-5 text-[11px] leading-4">
            {section === 'UNILEARN'
              ? `UniLearn posts are tagged with your department${department ? ` (${department.shortName})` : ''}. Photos can only be posted in UniLife.`
              : 'UniLife posts are seen by everyone at your university.'}
          </Text>
        </KeyboardAwareScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
