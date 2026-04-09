import AsyncStorage from "@react-native-async-storage/async-storage";
import { SavedSession } from "../types";

const SESSIONS_KEY = "mint-dating-sessions";
const ACTIVE_USER_ID_KEY = "mint-dating-active-user-id";

type SessionMap = Record<string, SavedSession>;

async function readSessionMap() {
  const raw = await AsyncStorage.getItem(SESSIONS_KEY);

  if (!raw) {
    return {} as SessionMap;
  }

  return JSON.parse(raw) as SessionMap;
}

async function writeSessionMap(sessions: SessionMap) {
  await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

export async function loadSession() {
  const activeUserId = await AsyncStorage.getItem(ACTIVE_USER_ID_KEY);

  if (!activeUserId) {
    return null;
  }

  const sessions = await readSessionMap();
  return sessions[activeUserId] || null;
}

export async function loadSessionByUserId(userId: string) {
  const trimmedUserId = userId.trim();

  if (!trimmedUserId) {
    return null;
  }

  const sessions = await readSessionMap();
  return sessions[trimmedUserId] || null;
}

export async function saveSession(session: SavedSession) {
  const sessions = await readSessionMap();
  sessions[session.userId] = session;
  await writeSessionMap(sessions);
  await AsyncStorage.setItem(ACTIVE_USER_ID_KEY, session.userId);
}

export async function hasSavedSessions() {
  const sessions = await readSessionMap();
  return Object.keys(sessions).length > 0;
}

export async function setActiveSessionUserId(userId: string) {
  await AsyncStorage.setItem(ACTIVE_USER_ID_KEY, userId);
}

export async function clearSession(userId?: string) {
  if (!userId) {
    await AsyncStorage.multiRemove([SESSIONS_KEY, ACTIVE_USER_ID_KEY]);
    return;
  }

  const sessions = await readSessionMap();
  delete sessions[userId];
  await writeSessionMap(sessions);

  const activeUserId = await AsyncStorage.getItem(ACTIVE_USER_ID_KEY);
  if (activeUserId === userId) {
    await AsyncStorage.removeItem(ACTIVE_USER_ID_KEY);
  }
}
