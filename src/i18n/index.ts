import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      brandTagline: 'Predict. Learn. Improve. Achieve.',
      signInGoogle: 'Continue with Google',
      signInFacebook: 'Continue with Facebook',
      orContinueWith: 'OR CONTINUE WITH',
      signingIn: 'Signing in...',
      signOut: 'Sign Out',
      ssoSoon: 'Campus SSO (Coming Soon)',
      demoPreviewNote: 'Enter your campus account details below, or continue with Google or Facebook.',
      estimateBadge: 'Estimate, not a guarantee',
      loading: 'Loading...',
      emptyStaff: 'No staff members match your filters.',
      errorStaff: 'Could not load staff directory right now.',
      liveDbTag: 'Live PostgreSQL Data',
      previewTag: 'Preview Data',
      signedInAs: 'Signed in as',
      roleLabel: 'Role',
    },
  },
  ta: {
    translation: {
      brandTagline: 'கணிக்க. கற்க. மேம்பட. அடைய.',
      signInGoogle: 'Google மூலம் தொடரவும்',
      signInFacebook: 'Facebook மூலம் தொடரவும்',
      orContinueWith: 'அல்லது இதன் மூலம் தொடரவும்',
      signingIn: 'உள்நுழைகிறது...',
      signOut: 'வெளியேறு',
      ssoSoon: 'வளாக SSO (விரைவில்)',
      demoPreviewNote: 'கீழே உங்கள் வளாக விவரங்களை உள்ளிடவும், அல்லது Google / Facebook மூலம் தொடரவும்.',
      estimateBadge: 'மதிப்பீடு மட்டுமே, உத்தரவாதம் அல்ல',
      loading: 'ஏற்றுகிறது...',
      emptyStaff: 'வடிகட்டலுக்குப் பொருந்தும் ஆசிரியர்கள் இல்லை.',
      errorStaff: 'ஆசிரியர் பட்டியலை ஏற்ற முடியவில்லை.',
      liveDbTag: 'நேரடி PostgreSQL தரவு',
      previewTag: 'முன்னோட்டத் தரவு',
      signedInAs: 'உள்நுழைந்தவர்',
      roleLabel: 'பங்கு',
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
