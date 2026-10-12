import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../components/StateViews';
import { LegalDocumentScreen } from '../../components/LegalDocumentScreen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { isLegalDocumentId, LEGAL_DOCUMENTS } from '../../content/legal';

/**
 * /legal/privacy, /legal/terms, /legal/data, /legal/legal-notice. Reachable signed in (Settings)
 * and signed out (the sign-in consent checkbox), so it never depends on a session.
 */
export default function LegalDocumentRoute() {
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc: string }>();

  if (!isLegalDocumentId(doc)) {
    return (
      <SafeAreaView className="bg-background flex-1">
        <ScreenHeader title="Legal" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <EmptyState title="Document not found" subtitle="This legal document does not exist." />
      </SafeAreaView>
    );
  }

  return <LegalDocumentScreen document={LEGAL_DOCUMENTS[doc]} />;
}
