import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vite';
import siteConfig from '../../vite.config.ts';
import { PRICES } from './prices.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const nigerianDay = (offset) => new Date(Date.now() + 60 * 60 * 1000 + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const replaceAll = (code, pattern, value, id) => {
  if (!code.match(pattern)) throw new Error(`Test build: ${pattern} not found in ${id}`);
  return code.replace(pattern, value);
};

// Changes only the test build: made-up prices, Lagos and UK exams today, and the local Firebase emulators.
const testSite = {
  name: 'test-site',
  enforce: 'pre',
  transform(code, id) {
    if (id.endsWith('/src/data/cohorts.js')) {
      let result = code;
      for (const [name, price] of Object.entries(PRICES)) {
        const examDate = nigerianDay(name === 'Lagos' || name === 'UK' ? 0 : 30);
        result = replaceAll(result, new RegExp(`(name: '${name}'.*examDate: ')[^']+(.*price: )\\w+`), `$1${examDate}$2${price}`, id);
      }
      return result;
    }
    if (id.endsWith('/src/services/firebase.js')) {
      return `import { connectFirestoreEmulator } from 'firebase/firestore';
        import { connectAuthEmulator } from 'firebase/auth';
        ${code}
        connectFirestoreEmulator(db, '127.0.0.1', 8180);
        connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });`;
    }
  },
};

const env = {
  VITE_FIREBASE_API_KEY: 'test',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-fma.test',
  VITE_FIREBASE_PROJECT_ID: 'demo-fma',
  VITE_PAYSTACK_PUBLIC_KEY: 'pk_test',
  VITE_REGISTRATION_SHEET_URL: 'http://sheet.test/registration',
  VITE_GOOGLE_SHEETS_WEBHOOK_URL: 'http://sheet.test/result',
};

export default mergeConfig(siteConfig, defineConfig({
  plugins: [testSite],
  // This folder has no .env file, so the live keys and addresses are never read.
  envDir: here('.'),
  define: Object.fromEntries(Object.entries(env).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
  resolve: { alias: { 'react-paystack': here('./fake-paystack.js') } },
  build: { outDir: 'node_modules/.e2e-site', emptyOutDir: true, chunkSizeWarningLimit: 5000 },
  preview: { port: 4174, strictPort: true },
}));
