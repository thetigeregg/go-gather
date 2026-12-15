import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { CapacitorConfig } from '@capacitor/cli';

const LIVE_UPDATE_PUBLIC_KEY_PATH = resolve(process.cwd(), 'config/ios-live-update-public.pem');

function readLiveUpdatePublicKey(): string {
  return readFileSync(LIVE_UPDATE_PUBLIC_KEY_PATH, 'utf8').trim();
}

const config: CapacitorConfig = {
  appId: 'io.github.thetigeregg.gogather',
  appName: 'GO Gather',
  webDir: 'www',
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosIsEncryption: false,
      // v9 stopped excluding iosDatabaseLocation from iCloud backups by default;
      // keep the v8 behaviour.
      iosExcludeFromBackup: true,
    },
    LiveUpdate: {
      autoUpdateStrategy: 'none',
      readyTimeout: 10000,
      publicKey: readLiveUpdatePublicKey(),
    },
    FirebaseMessaging: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
