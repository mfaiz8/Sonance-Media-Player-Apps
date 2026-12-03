import {FirebaseApp, initializeApp} from 'firebase/app';
import {Auth, getAuth, GoogleAuthProvider} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

interface FirebaseAppletConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

// Optional local-only config file (gitignored so real project IDs/keys are never pushed to GitHub)
const localConfigModules = import.meta.glob<{default?: FirebaseAppletConfig}>(
  '../firebase-applet-config.json',
  {eager: true}
);

function resolveFirebaseConfig(): FirebaseAppletConfig | null {
  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const envAppId = import.meta.env.VITE_FIREBASE_APP_ID;

  if (envApiKey && envProjectId && envAppId) {
    return {
      apiKey: envApiKey,
      authDomain:
        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket:
        import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || `${envProjectId}.firebasestorage.app`,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: envAppId,
      firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)',
    };
  }

  const localEntry = Object.values(localConfigModules)[0];
  const fileConfig = localEntry?.default ?? (localEntry as FirebaseAppletConfig | undefined);
  if (
    fileConfig?.apiKey &&
    fileConfig?.projectId &&
    fileConfig?.appId &&
    !fileConfig.apiKey.startsWith('YOUR_')
  ) {
    return fileConfig;
  }

  return null;
}

const resolvedConfig = resolveFirebaseConfig();

export const isFirebaseConfigured = Boolean(resolvedConfig);

const app: FirebaseApp | null = resolvedConfig ? initializeApp(resolvedConfig) : null;

function createOfflineCapableFirestore(
  firebaseApp: FirebaseApp,
  databaseId = '(default)'
): Firestore {
  try {
    return initializeFirestore(
      firebaseApp,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      databaseId
    );
  } catch {
    return getFirestore(firebaseApp, databaseId);
  }
}

export const db: Firestore | null =
  app && resolvedConfig
    ? createOfflineCapableFirestore(app, resolvedConfig.firestoreDatabaseId || '(default)')
    : null;
export const auth: Auth | null = app ? getAuth(app) : null;
export const googleProvider: GoogleAuthProvider | null = app
  ? new GoogleAuthProvider()
  : null;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface SafeFirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  authenticated: boolean;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  _path: string | null
): never {
  // Never emit emails, user IDs, or document paths in client logs or error payloads
  const safeInfo: SafeFirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    authenticated: Boolean(auth?.currentUser),
  };
  console.error('Cloud sync error:', JSON.stringify(safeInfo));
  throw new Error(safeInfo.error);
}

async function testConnection() {
  if (!db) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch {
    // Offline-first mode tolerates disconnected startup without blocking
  }
}

void testConnection();
