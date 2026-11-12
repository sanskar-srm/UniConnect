import { ScrollViewStyleReset } from 'expo-router/html';
import React, { type PropsWithChildren } from 'react';

/**
 * Root HTML template for Expo Router web output.
 * Configures Progressive Web App (PWA) meta tags, icons, manifest, and service worker registration.
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />

        {/* PWA Primary Metadata. The document title is set once, from the root layout's <Head>,
            so this file must not add a second <title> (two titles is invalid HTML). */}
        <meta name="description" content="Your university community, all in one place." />
        <meta name="theme-color" content="#AD0020" />
        <meta name="application-name" content="UniConnect" />
        {/* Tells Chrome/Edge the app is installable and opens without browser chrome. */}
        <meta name="mobile-web-app-capable" content="yes" />

        {/* Apple iOS Web App Metadata */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="UniConnect" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />

        {/* PWA Web Manifest & Favicon */}
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/icons/icon-512.png" />

        {/* Expo ScrollView Reset for Web */}
        <ScrollViewStyleReset />

        {/* Service Worker Registration */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js', { scope: '/' })
                    .catch(function(err) {
                      console.warn('Service worker registration failed:', err);
                    });
                });
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
