import type { CapacitorConfig } from "@capacitor/cli";

// Same appId as the Electron build (electron/package.json "build.appId"),
// for consistency across all Jarvis app packagings.
const config: CapacitorConfig = {
  appId: "com.jarvis.assistant",
  appName: "Jarvis",
  webDir: "dist",
  server: {
    // The app loads its own bundled UI from the APK (no remote dev server
    // URL here). It then talks to the user-configured Jarvis server purely
    // via fetch() to /api/... using client/src/config.ts's apiUrl() — the
    // same mechanism the web/PWA settings panel already uses. "https" is
    // Capacitor's recommended scheme for the app's own local origin.
    androidScheme: "https",
  },
};

export default config;
