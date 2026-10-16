import React, { memo } from 'react';
import { View } from 'react-native';
import { useAdminContent } from '../../hooks/useAdminContent';
import { useDismissedBanners } from '../../lib/dismissedBanners';
import { showsIn, type AdminSection } from '../../lib/adminContent';
import { pickNotices } from '../../lib/notices';
import { AdminAnnouncementCard, AdminBanners, AdminNoticeCard } from './AdminBlocks';

/**
 * What the admin dashboard puts at the TOP of the feed, for this half of the home page.
 *
 * The order of the pinned part is fixed, by how hard each block is to get rid of:
 *
 *   1. NOTICES   - cannot be dismissed at all, so they sit above everything.
 *   2. BANNERS   - pinned, but each closable with its "x" (remembered per device).
 *   3. the rest  - in the dashboard's own `order`.
 *
 * The dashboard still decides whether each surface appears, where, and how many; what it no
 * longer decides is whether something a member can swipe away can sit above something they
 * cannot. Promotions are not here: they are interleaved between posts by priority, which
 * SectionFeed does.
 *
 * The whole thing renders nothing at all when there is no admin server configured, no content
 * live, or every surface switched off - so the feed looks exactly as it did before this
 * existed. That is the fallback, and it is the normal state rather than an error path.
 */
export const AdminFeedHeader = memo(function AdminFeedHeader({ section }: { section: AdminSection }) {
  const { config, notices, banners, announcements } = useAdminContent();
  const { dismissed, dismiss } = useDismissedBanners();

  // A notice carries its own sections, so the surface config is only the master switch and
  // the cap here. The rules live in lib/notices.ts, where they are tested.
  const liveNotices = pickNotices(config.surfaces.notices, notices, section);

  const liveBanners = showsIn(config, 'banners', section)
    ? banners.filter((banner) => !dismissed.has(banner.id)).slice(0, config.surfaces.banners.maxItems)
    : [];

  const liveAnnouncements = showsIn(config, 'announcements', section)
    ? announcements.slice(0, config.surfaces.announcements.maxItems)
    : [];

  if (liveNotices.length === 0 && liveBanners.length === 0 && liveAnnouncements.length === 0) {
    return null;
  }

  return (
    <View>
      {liveNotices.map((notice) => (
        <AdminNoticeCard key={notice.id} notice={notice} />
      ))}

      {liveBanners.length > 0 ? (
        <AdminBanners
          banners={liveBanners}
          autoplaySeconds={config.surfaces.banners.autoplaySeconds}
          onDismiss={dismiss}
        />
      ) : null}

      {liveAnnouncements.map((announcement) => (
        <AdminAnnouncementCard key={announcement.id} announcement={announcement} />
      ))}
    </View>
  );
});
