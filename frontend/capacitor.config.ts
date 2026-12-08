import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.qrevent.app',
  appName: 'QR Event',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    // Connexion Google native (Credential Manager) ; les autres fournisseurs ne sont pas embarqués
    SocialLogin: {
      providers: {
        google: true,
        facebook: false,
        apple: false,
        twitter: false
      }
    }
  }
};

export default config;
