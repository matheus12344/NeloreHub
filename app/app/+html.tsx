import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

// This file is web-only and used to configure the root HTML for every
// web page during static rendering.
// The contents of this function only run in Node.js environments and
// do not have access to the DOM or browser APIs.
export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <title>NeloreHub • Genética & Gado de Elite</title>
        <meta name="description" content="O banco visual da raça Nelore. Catálogo completo, genealogia, biometria e informações dos animais." />
        <meta name="theme-color" content="#1D2E42" />

        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
        {/* Capture the browser's one-use prompt before React or the profile loads. */}
        <script dangerouslySetInnerHTML={{ __html: captureInstallPrompt }} />
        <ScrollViewStyleReset />

        {/* Global style reset and background */}
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const captureInstallPrompt = `
window.nelorePwaInstall = { prompt: null, installed: false };
window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();
  window.nelorePwaInstall.prompt = event;
});
window.addEventListener('appinstalled', function () {
  window.nelorePwaInstall.prompt = null;
  window.nelorePwaInstall.installed = true;
});
`;

const responsiveBackground = `
html, body {
  background-color: #1D2E42;
  margin: 0;
  padding: 0;
  overflow-x: hidden;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
`;

