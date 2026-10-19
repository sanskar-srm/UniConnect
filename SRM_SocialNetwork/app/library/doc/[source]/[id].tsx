import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { LibraryDocumentSheet } from '../../../../components/LibraryDocumentSheet';
import { useLibraryDocument } from '../../../../hooks/useLibrary';
import type { LibrarySource } from '../../../../types';

/**
 * Where a shared library document lands: `<api>/l/<source>/<id>` and
 * `uniconnect://library/doc/<source>/<id>` both resolve here, and this screen opens the same
 * detail sheet a card does.
 *
 * It is a transparent screen (see `app/_layout.tsx`) holding nothing but the sheet, so a
 * shared link slides the document up over the app rather than replacing it. The root layout's
 * `anchor: '(tabs)'` is what puts the app underneath on a cold start, and what gives closing
 * somewhere to go.
 *
 * No Linking listener anywhere: expo-router maps the incoming URL onto this file by its path.
 * The one thing it does not do for us is survive the auth gate - a link opened by somebody who
 * is signed out is remembered in `app/_layout.tsx` and resumed once they are in.
 */

function isSource(value: unknown): value is LibrarySource {
  return value === 'exclutch' || value === 'upload';
}

export default function SharedLibraryDocumentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ source?: string; id?: string }>();

  const source = isSource(params.source) ? params.source : null;
  const id = typeof params.id === 'string' && params.id.length > 0 ? params.id : null;

  const document = useLibraryDocument(source, id);

  // Closing is two steps: the sheet slides down, and only when it has finished does this
  // screen leave. Navigating on the tap instead would unmount the sheet mid-slide, and the
  // document would blink out rather than slide away.
  const [open, setOpen] = useState(true);
  const close = useCallback(() => setOpen(false), []);
  const leave = useCallback(() => {
    // Back where they came from, or the shelf if this link was the cold start.
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/library/[kind]', params: { kind: 'notes' } });
  }, [router]);

  return (
    <View style={{ flex: 1 }}>
      <LibraryDocumentSheet
        visible={open}
        document={document.data ?? null}
        isLoading={document.isLoading}
        // A malformed link is treated exactly like one whose document is gone: the sheet says
        // so and offers a way out, rather than spinning for ever on a request never made.
        error={source === null || id === null ? new Error('Not a document link') : document.error}
        onClose={close}
        onClosed={leave}
      />
    </View>
  );
}
