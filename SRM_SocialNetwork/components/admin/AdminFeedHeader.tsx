import React, { memo } from 'react';
import { View } from 'react-native';
import { useAdminContent } from '../../hooks/useAdminContent';
import { showsIn, type AdminSection } from '../../lib/adminContent';
import { AdminAnnouncementCard, AdminBanners, AdminPromotionCard } from './AdminBlocks';

/**
 * Everything the admin dashboard puts above the feed, in the order the dashboard says, for
 * this half of the home page.
 *
 * The whole thing renders nothing at all when there is no admin server configured, no content
 * live, or every surface switched off - so the feed looks exactly as it did before this
 * existed. That is the fallback, and it is the normal state rather than an error path.
 */
export const AdminFeedHeader = memo(function AdminFeedHeader({ section }: { section: AdminSection }) {
  const { config, banners, promotions, announcements } = useAdminContent();

  const blocks = config.order
    .map((surface) => {
      if (!showsIn(config, surface, section)) return null;

      if (surface === 'banners') {
        const items = banners.slice(0, config.surfaces.banners.maxItems);
        if (items.length === 0) return null;
        return (
          <AdminBanners
            key="banners"
            banners={items}
            autoplaySeconds={config.surfaces.banners.autoplaySeconds}
          />
        );
      }

      if (surface === 'promotions') {
        const items = promotions.slice(0, config.surfaces.promotions.maxItems);
        if (items.length === 0) return null;
        return (
          <React.Fragment key="promotions">
            {items.map((promotion) => (
              <AdminPromotionCard key={promotion.id} promotion={promotion} />
            ))}
          </React.Fragment>
        );
      }

      const items = announcements.slice(0, config.surfaces.announcements.maxItems);
      if (items.length === 0) return null;
      return (
        <React.Fragment key="announcements">
          {items.map((announcement) => (
            <AdminAnnouncementCard key={announcement.id} announcement={announcement} />
          ))}
        </React.Fragment>
      );
    })
    .filter(Boolean);

  if (blocks.length === 0) return null;

  return <View>{blocks}</View>;
});
