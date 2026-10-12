import { useRouter } from 'expo-router';
import { ChevronDown, ChevronRight, ExternalLink, ListTree } from 'lucide-react-native';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { DataItem, LegalBlock, LegalDocument, LegalSection } from '../content/legal/types';
import { formatLegalDate } from '../content/legal';
import { LEGAL_ENTITY } from '../content/legal/entity';
import { haptics } from '../lib/haptics';
import { useTheme } from '../theme';
import { ScreenHeader } from './ScreenHeader';

/** [UPPER_CASE] placeholders the owner still has to fill in (content/legal/entity.ts). */
const PLACEHOLDER_SPLIT = /(\[[A-Z][A-Z_/]+\])/;
const IS_PLACEHOLDER = /^\[[A-Z][A-Z_/]+\]$/;

/** Text with any unfilled placeholder highlighted, so a missing value can never go unnoticed. */
function RichText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(PLACEHOLDER_SPLIT);
  return (
    <Text className={cn('text-[13.5px] leading-[21px] text-subtle', className)}>
      {parts.map((part, index) =>
        IS_PLACEHOLDER.test(part) ? (
          <Text key={index} className="bg-notice text-notice-foreground text-[13px] font-semibold">
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <View className="gap-1.5">
      {items.map((item, index) => (
        <View key={index} className="flex-row items-start gap-2.5">
          <View className="bg-brand mt-[8px] h-[5px] w-[5px] rounded-full" />
          <View className="flex-1">
            <RichText text={item} />
          </View>
        </View>
      ))}
    </View>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="mt-2">
      <Text className="text-muted-foreground text-[10.5px] font-bold tracking-[0.6px]">{label.toUpperCase()}</Text>
      <RichText text={value} className="mt-0.5 text-[13px] leading-[19px]" />
    </View>
  );
}

const REQUIREMENT_STYLE: Record<DataItem['requirement'], string> = {
  Required: 'bg-secondary',
  Optional: 'bg-success-soft',
  Conditional: 'bg-notice',
};

function DataItemCard({ item }: { item: DataItem }) {
  return (
    <View
      className="border-border bg-background rounded-xl border p-3"
      accessible
      accessibilityLabel={`${item.name}. ${item.requirement}${item.requirementNote ? `, ${item.requirementNote}` : ''}.`}
    >
      <View className="flex-row items-start justify-between gap-2">
        <Text className="flex-1 text-[14px] font-bold leading-[19px]">{item.name}</Text>
        <View className={cn('rounded-full px-2 py-0.5', REQUIREMENT_STYLE[item.requirement])}>
          <Text className="text-foreground text-[10.5px] font-bold">{item.requirement}</Text>
        </View>
      </View>
      <Text className="text-muted-foreground mt-0.5 text-[11.5px]">{item.category}</Text>
      {item.requirementNote ? <RichText text={item.requirementNote} className="mt-1 text-[12px] leading-[17px]" /> : null}
      <DataRow label="Used for" value={item.purpose} />
      <DataRow label="Why we need it" value={item.why} />
      <DataRow label="Where it is stored" value={item.storage} />
      <DataRow label="Shared with" value={item.sharedWith} />
      <DataRow label="Kept for" value={item.retention} />
    </View>
  );
}

function Block({ block }: { block: LegalBlock }) {
  const { colors } = useTheme();
  switch (block.kind) {
    case 'paragraph':
      return <RichText text={block.text} />;
    case 'bullets':
      return <Bullets items={block.items} />;
    case 'callout':
      return (
        <View className="bg-brand-soft rounded-xl px-3 py-2.5">
          <RichText text={block.text} className="text-foreground font-semibold" />
        </View>
      );
    case 'definitions':
      return (
        <View className="gap-2">
          {block.rows.map((row) => (
            <View key={row.term}>
              <Text className="text-[12.5px] font-bold">{row.term}</Text>
              <RichText text={row.text} className="text-[13px] leading-[19px]" />
            </View>
          ))}
        </View>
      );
    case 'dataItems':
      return (
        <View className="gap-2.5">
          {block.items.map((item) => (
            <DataItemCard key={item.name} item={item} />
          ))}
        </View>
      );
    case 'packages':
      return (
        <View className="gap-1">
          {block.packages.map((pkg) => (
            <Pressable
              key={pkg.name}
              disabled={!pkg.url}
              onPress={() => (pkg.url ? void Linking.openURL(pkg.url) : undefined)}
              accessibilityRole={pkg.url ? 'link' : 'text'}
              accessibilityLabel={`${pkg.name} version ${pkg.version}, ${pkg.license} licence${pkg.url ? ', opens source' : ''}`}
              className="min-h-[36px] flex-row items-center gap-2 py-1 active:opacity-70"
            >
              <View className="flex-1">
                <Text className="text-[13px] font-semibold">{pkg.name}</Text>
                <Text className="text-muted-foreground text-[11.5px]">
                  {pkg.version} - {pkg.license}
                </Text>
              </View>
              {pkg.url ? <ExternalLink size={14} color={colors.mutedForeground} /> : null}
            </Pressable>
          ))}
        </View>
      );
    case 'licenseGroups':
      return (
        <View className="gap-3">
          {block.groups.map((group) => (
            <View key={group.license}>
              <Text className="text-[12.5px] font-bold">
                {group.license} ({group.packages.length})
              </Text>
              <Text className="text-muted-foreground mt-0.5 text-[11.5px] leading-[17px]">{group.packages.join(', ')}</Text>
            </View>
          ))}
        </View>
      );
  }
}

/** Long reference lists start collapsed; prose starts open. */
function startsCollapsed(section: LegalSection) {
  return section.blocks.some((block) => block.kind === 'packages' || block.kind === 'licenseGroups');
}

/**
 * One screen for every legal document: header, version and date, a table of contents that jumps
 * to (and opens) a section, and collapsible sections. Content comes from content/legal.
 */
export function LegalDocumentScreen({ document }: { document: LegalDocument }) {
  const router = useRouter();
  const { colors } = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef(new Map<string, number>());
  const [collapsed, setCollapsed] = useState<Set<string>>(
    () => new Set(document.sections.filter(startsCollapsed).map((section) => section.id)),
  );
  const [showContents, setShowContents] = useState(true);
  const allOpen = collapsed.size === 0;

  const toggle = useCallback((id: string) => {
    haptics.selection();
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const jumpTo = useCallback((id: string) => {
    haptics.selection();
    setCollapsed((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
    // Give a section that was just opened time to lay out (and update the offsets below it).
    setTimeout(() => {
      const y = offsets.current.get(id);
      if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
    }, 60);
  }, []);

  const lastUpdated = useMemo(() => formatLegalDate(document.lastUpdated), [document.lastUpdated]);

  return (
    <SafeAreaView className="bg-background flex-1" edges={['top', 'left', 'right']}>
      <ScreenHeader
        title={document.title}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
        titleClassName="text-secondary-foreground text-lg"
      />
      <ScrollView ref={scrollRef} contentContainerClassName="p-4 pb-16" showsVerticalScrollIndicator>
        <Text accessibilityRole="header" className="text-foreground text-[22px] font-extrabold tracking-tight">
          {document.title}
        </Text>
        <Text className="text-muted-foreground mt-1 text-[12px]">
          Version {document.version} · Last updated {lastUpdated}
        </Text>
        <RichText text={document.summary} className="mt-3" />

        <Card className="mt-4 gap-0 rounded-2xl p-3.5">
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={() => setShowContents((value) => !value)}
              className="min-h-[40px] flex-1 flex-row items-center gap-2 active:opacity-70"
              accessibilityRole="button"
              accessibilityState={{ expanded: showContents }}
              aria-expanded={showContents}
              accessibilityLabel="Contents"
            >
              <ListTree size={16} color={colors.brand} />
              <Text className="text-[13px] font-bold">Contents</Text>
              {showContents ? (
                <ChevronDown size={16} color={colors.mutedForeground} />
              ) : (
                <ChevronRight size={16} color={colors.mutedForeground} />
              )}
            </Pressable>
            <Pressable
              onPress={() => {
                haptics.selection();
                setCollapsed(allOpen ? new Set(document.sections.map((s) => s.id)) : new Set());
              }}
              className="min-h-[40px] justify-center px-1 active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel={allOpen ? 'Collapse all sections' : 'Expand all sections'}
            >
              <Text className="text-brand text-[12.5px] font-semibold">{allOpen ? 'Collapse all' : 'Expand all'}</Text>
            </Pressable>
          </View>
          {showContents ? (
            <View className="mt-1">
              {document.sections.map((section) => (
                <Pressable
                  key={section.id}
                  onPress={() => jumpTo(section.id)}
                  className="min-h-[36px] justify-center active:opacity-70"
                  accessibilityRole="link"
                  accessibilityLabel={`Go to ${section.title}`}
                >
                  <Text className="text-subtle text-[13px]">{section.title}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </Card>

        {document.sections.map((section) => {
          const open = !collapsed.has(section.id);
          return (
            <View
              key={section.id}
              className="mt-3"
              onLayout={(event) => offsets.current.set(section.id, event.nativeEvent.layout.y)}
            >
              <Card className="gap-0 rounded-2xl p-3.5">
                <Pressable
                  onPress={() => toggle(section.id)}
                  className="min-h-[40px] flex-row items-center justify-between gap-2 active:opacity-70"
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  aria-expanded={open}
                  accessibilityLabel={section.title}
                  accessibilityHint={open ? 'Collapses this section' : 'Expands this section'}
                >
                  <Text accessibilityRole="header" className="flex-1 text-[15px] font-bold leading-[20px]">
                    {section.title}
                  </Text>
                  {open ? (
                    <ChevronDown size={18} color={colors.mutedForeground} />
                  ) : (
                    <ChevronRight size={18} color={colors.mutedForeground} />
                  )}
                </Pressable>
                {open ? (
                  <View className="mt-2 gap-3">
                    {section.blocks.map((block, index) => (
                      <Block key={index} block={block} />
                    ))}
                  </View>
                ) : null}
              </Card>
            </View>
          );
        })}

        <RichText
          text={`Questions about this document? Contact ${LEGAL_ENTITY.contactEmail}.`}
          className="text-muted-foreground mt-6 text-center text-[11.5px] leading-[17px]"
        />
      </ScrollView>
    </SafeAreaView>
  );
}
