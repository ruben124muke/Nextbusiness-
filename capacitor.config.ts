import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nextbusiness.app',
  appName: 'NextBusiness',
  webDir: 'www',
  server: {
    url: 'https://nextbusiness-brown.vercel.app',
    cleartext: false,
  },
};

export default config;
