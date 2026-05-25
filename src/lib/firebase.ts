import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User 
} from "firebase/auth";
import { 
  getFirestore, 
  collection, 
  doc, 
  addDoc, 
  setDoc,
  deleteDoc, 
  updateDoc,
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp,
  getDocFromServer
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Firestore (Must supply db ID where applicable as noted under SKILL.md)
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
export const auth = getAuth(app);

// Google Auth provider
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account"
});

// Auth triggers
export const loginWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("Google Auth SignIn Failure:", error);
    throw error;
  }
};

export const logoutUser = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Auth SignOut Failure:", error);
    throw error;
  }
};

// --- Strict Error Handling as Mandatory Constraint in Skill.md Phase 3 ---
export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown, 
  operationType: OperationType, 
  path: string | null
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error("Firestore Policy Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Check initial Firestore network connection on app boot
export async function validateConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.warn("Firebase client reports as offline. Persistent features will sync once connection returns.");
    }
  }
}

// Interface for custom Hinglish Dictionary mappings
export interface DictionaryEntry {
  id: string;
  userId: string;
  originalWord: string;
  phoneticSub: string;
  description?: string;
  createdAt: any;
  updatedAt: any;
}

// Real-time listener for user's dictionary overrides
export function subscribeToDictionary(
  userId: string, 
  onUpdate: (entries: DictionaryEntry[]) => void, 
  onError: (err: any) => void
) {
  const path = `users/${userId}/dictionary_entries`;
  const q = query(collection(db, path), orderBy("originalWord", "asc"));
  
  return onSnapshot(q, (snapshot) => {
    const entries: DictionaryEntry[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      entries.push({
        id: docSnap.id,
        userId: data.userId,
        originalWord: data.originalWord,
        phoneticSub: data.phoneticSub,
        description: data.description || "",
        createdAt: data.createdAt,
        updatedAt: data.updatedAt
      });
    });
    onUpdate(entries);
  }, (error) => {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch (e) {
      onError(e);
    }
  });
}

// Add word override mapped by phonetic substitutions
export async function createDictionaryEntry(
  userId: string, 
  originalWord: string, 
  phoneticSub: string, 
  description: string
) {
  const path = `users/${userId}/dictionary_entries`;
  const normalizedWord = originalWord.trim().toLowerCase();
  const docId = normalizedWord.replace(/[^a-zA-Z0-9_\-]/g, "_"); // ValidId compliant safe slug key
  
  const docRef = doc(db, path, docId);
  try {
    await setDoc(docRef, {
      userId,
      originalWord: originalWord.trim(),
      phoneticSub: phoneticSub.trim(),
      description: description.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${docId}`);
  }
}

// Edit existing word mapping
export async function updateDictionaryEntry(
  userId: string, 
  entryId: string, 
  phoneticSub: string, 
  description: string
) {
  const path = `users/${userId}/dictionary_entries/${entryId}`;
  const docRef = doc(db, path);
  try {
    await updateDoc(docRef, {
      phoneticSub: phoneticSub.trim(),
      description: description.trim(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Remove dictionary custom mapping
export async function deleteDictionaryEntry(userId: string, entryId: string) {
  const path = `users/${userId}/dictionary_entries/${entryId}`;
  const docRef = doc(db, path);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Real-time listener for user's voice generations
export function subscribeToVoiceoverHistory(
  userId: string,
  onUpdate: (items: any[]) => void,
  onError: (err: any) => void
) {
  const path = `users/${userId}/voiceover_items`;
  const q = query(collection(db, path), orderBy("timestamp", "desc"));

  return onSnapshot(q, (snapshot) => {
    const items: any[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      items.push({
        id: docSnap.id,
        originalText: data.originalText,
        processedText: data.processedText,
        audioUrl: data.audioUrl,
        voice: data.voice,
        tone: data.tone,
        mode: data.mode,
        speed: data.speed,
        pitch: data.pitch,
        isFallback: data.isFallback || false,
        timestamp: data.timestamp?.toDate ? data.timestamp.toDate().toISOString() : new Date().toISOString()
      });
    });
    onUpdate(items);
  }, (error) => {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch (e) {
      onError(e);
    }
  });
}

// Save a voice generation securely in cloud state
export async function saveVoiceoverHistoryDoc(
  userId: string,
  voiceoverItem: {
    originalText: string;
    processedText: string;
    audioUrl: string;
    voice: string;
    tone: string;
    mode: string;
    speed: number;
    pitch: string;
    isFallback?: boolean;
  }
) {
  const path = `users/${userId}/voiceover_items`;
  const uniqueDocId = "v_" + Date.now() + "_" + Math.random().toString(36).substring(2, 8);
  const docRef = doc(db, path, uniqueDocId);
  try {
    await setDoc(docRef, {
      userId,
      ...voiceoverItem,
      timestamp: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${uniqueDocId}`);
  }
}

// Synchronize user profile
export async function syncUserProfile(user: User) {
  const path = `users/${user.uid}`;
  const docRef = doc(db, path);
  try {
    await setDoc(docRef, {
      email: user.email || "",
      displayName: user.displayName || "",
      photoURL: user.photoURL || "",
      createdAt: serverTimestamp()
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Remove single voice generation item from cloud history
export async function deleteVoiceoverHistoryDoc(userId: string, itemId: string) {
  const path = `users/${userId}/voiceover_items/${itemId}`;
  const docRef = doc(db, path);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

