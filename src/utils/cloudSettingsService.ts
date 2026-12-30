import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { NetworkState } from '../types/network';
import { buildCloudSettingsPayload, hydrateFromCloudDocument } from './cloudSettings';
import type { AppTheme } from './storage';

export interface CloudSettingsRecord {
  state: NetworkState;
  theme: AppTheme;
  settingsProtected: boolean;
}

export async function loadUserSettingsFromCloud(
  uid: string
): Promise<CloudSettingsRecord | null> {
  const path = `userSettings/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userSettings', uid));
    if (!snap.exists()) {
      return null;
    }
    return hydrateFromCloudDocument(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserSettingsToCloud(
  uid: string,
  state: NetworkState,
  theme: AppTheme,
  settingsProtected: boolean,
  hasExistingDoc: boolean
): Promise<void> {
  const path = `userSettings/${uid}`;
  const docRef = doc(db, 'userSettings', uid);
  const payload = buildCloudSettingsPayload(uid, state, theme, settingsProtected);

  if (!hasExistingDoc) {
    try {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  // Exclude immutable ownerId on update so affectedKeys().hasOnly(...) passes strictly
  const { ownerId: _ignoredOwnerId, ...mutableFields } = payload;
  try {
    await updateDoc(docRef, {
      ...mutableFields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
