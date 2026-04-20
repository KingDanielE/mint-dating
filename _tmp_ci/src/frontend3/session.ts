import AsyncStorage from "@react-native-async-storage/async-storage";
import { ChatHistoryMessage, OnboardingState } from "./backend";

const SESSION_KEY = "mint-dating-frontend3-session";

export type SavedSession = {
  backendUrl: string;
  userId: string;
  email?: string | null;
  phoneNumber?: string;
  cca2?: string;
  sessionToken?: string;
  sessionExpiresAt?: string;
  onboardingAnswers?: Record<string, string>;
  profile?: Record<string, unknown>;
  profileSummary?: string | null;
  onboarding?: OnboardingState;
  messages?: ChatHistoryMessage[];
  photo?: {
    photoUrl: string;
    fileName: string | null;
    mimeType: string | null;
    size: number | null;
    uploadedAt: string;
  } | null;
};

export async function loadSession() {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  return raw ? (JSON.parse(raw) as SavedSession) : null;
}

export async function saveSession(session: SavedSession) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function clearSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
}
