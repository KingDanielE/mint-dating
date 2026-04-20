import { Message } from "./data";

const DEFAULT_TIMEOUT_MS = 15000;
const CHAT_TIMEOUT_MS = 90000;
const PHOTO_UPLOAD_TIMEOUT_MS = 90000;
const CANONICAL_BACKEND_URL = "https://api-5l36d4wteq-zf.a.run.app";
const LEGACY_BACKEND_URLS = new Map([
  ["https://api-5l36d4wteq-uc.a.run.app", CANONICAL_BACKEND_URL]
]);

const extensionByMimeType: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/heic": ".heic",
  "image/heic-sequence": ".heic",
  "image/heif": ".heif",
  "image/heif-sequence": ".heif",
  "image/dng": ".dng",
  "image/x-adobe-dng": ".dng",
  "image/x-dng": ".dng",
  "application/dng": ".dng"
};

export type BackendUser = {
  userId: string;
  email: string | null;
  phoneNumber: string;
  cca2: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
};

export type BackendSession = {
  token: string;
  expiresAt: string;
};

export type AuthResponse = {
  message: string;
  user: BackendUser;
  session: BackendSession;
};

export type OnboardingQuestion = {
  id: string;
  label: string;
  type: "text" | "multivalue" | "date";
  required: boolean;
  placeholder?: string;
};

export type OnboardingState = {
  missingFields: string[];
  readinessScore: number;
  onboardingComplete: boolean;
  matchReady?: boolean;
};

export type ChatHistoryMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

export type ReadinessResponse = {
  mergedProfile: Record<string, unknown>;
  onboarding: OnboardingState;
};

export type ChatTurnResponse = {
  assistantMessage: string;
  mergedProfile: Record<string, unknown>;
  profileSummary: string | null;
  onboarding: OnboardingState;
  shouldAffectProfile?: boolean;
  profileUpdate?: Record<string, unknown>;
  conversationContext?: {
    longBreakDetected?: boolean;
    gapHours?: number | null;
    reengagementTopics?: string[];
  };
};

export type PhotoUploadResponse = {
  userId: string;
  photoUrl: string;
  fileName: string;
  mimeType: string;
  size: number;
  mergedProfile?: Record<string, unknown>;
  onboarding?: OnboardingState;
};

export type MatchDecisionState = "pending" | "approved" | "disapproved";
export type PendingMatchState = "pending_response" | "awaiting_other_user";

export type PendingMatch = {
  matchId: string;
  pairedUserId: string;
  displayName: string | null;
  age: string | null;
  city: string | null;
  country: string | null;
  profilePhotoUrl: string | null;
  profileSummary: string | null;
  profile: Record<string, unknown>;
  introducedAt: string;
  updatedAt: string;
  viewerDecision: MatchDecisionState;
  state: PendingMatchState;
  sharedDetailsUnlocked: false;
};

export type MutualMatch = {
  matchId: string;
  pairedUserId: string;
  matchedAt: string;
  updatedAt: string;
  sharedDetailsUnlocked: true;
  preview: PendingMatch;
  sharedDetails: {
    displayName: string | null;
    profilePhotoUrl: string | null;
    profileSummary: string | null;
    profile: Record<string, unknown>;
    contact: {
      phoneNumber: string;
      cca2: string;
    } | null;
  };
};

export type MatchesPageResponse = {
  pendingMatches: PendingMatch[];
  mutualMatches: MutualMatch[];
  recordedDisapprovalReasons: Array<{
    reason: string;
    createdAt: string;
    pairedUserId: string;
  }>;
};

export type StoredProfileSnapshot = {
  userId: string;
  createdAt: string;
  updatedAt: string;
  profile: Record<string, unknown>;
  profileSummary: string | null;
  onboarding: OnboardingState;
};

export type StoredUserSession = {
  userId: string;
  createdAt: string;
  updatedAt: string;
  auth: {
    email: string | null;
    phoneNumber: string | null;
    cca2: string | null;
    sessionToken: string | null;
    sessionExpiresAt: string | null;
  } | null;
  onboardingAnswers: Record<string, string>;
  profile: Record<string, unknown>;
  profileSummary: string | null;
  onboarding: OnboardingState;
  messages: ChatHistoryMessage[];
  photo: {
    photoUrl: string;
    fileName: string | null;
    mimeType: string | null;
    size: number | null;
    uploadedAt: string;
  } | null;
};

export type MatchDecisionResponse = {
  outcome: "awaiting_other_user" | "mutual_match" | "disapproved";
  removedFromMatchesPage: boolean;
  sharedDetailsUnlocked: boolean;
  reasonRecorded?: string;
  disapprovalFeedbackCount?: number;
  mintFollowUp?: {
    kind: "needs_more_detail" | "preference_updated";
    message: string;
    preferenceSignals: string[];
  };
  pendingMatch?: PendingMatch;
  mutualMatch?: MutualMatch;
};

function normalizeBaseUrl(baseUrl: string) {
  const normalized = baseUrl.trim().replace(/\/+$/, "");
  return LEGACY_BACKEND_URLS.get(normalized) || normalized;
}

function parseJsonResponseText(text: string) {
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function buildUnexpectedResponseError(response: Response, text: string) {
  const preview = text.trim().slice(0, 140);

  if (preview.startsWith("<")) {
    return new Error(
      `The server returned HTML instead of JSON (status ${response.status}). Check that the app is using the latest backend URL.`
    );
  }

  return new Error(preview || `Request failed with status ${response.status}`);
}

function inferMimeTypeFromUri(uri?: string | null) {
  const normalized = (uri || "").split("?")[0].toLowerCase();

  if (normalized.endsWith(".png")) {
    return "image/png";
  }

  if (normalized.endsWith(".webp")) {
    return "image/webp";
  }

  if (normalized.endsWith(".heic")) {
    return "image/heic";
  }

  if (normalized.endsWith(".heif")) {
    return "image/heif";
  }

  if (normalized.endsWith(".dng")) {
    return "image/x-adobe-dng";
  }

  if (normalized.endsWith(".jpg") || normalized.endsWith(".jpeg")) {
    return "image/jpeg";
  }

  return null;
}

function resolvePhotoMimeType(payload: {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}) {
  const normalizedMimeType = payload.mimeType?.trim().toLowerCase() || null;
  const inferredMimeType = inferMimeTypeFromUri(payload.fileName) || inferMimeTypeFromUri(payload.uri);

  return (
    (normalizedMimeType && extensionByMimeType[normalizedMimeType]
      ? normalizedMimeType
      : null) ||
    inferredMimeType ||
    "image/jpeg"
  );
}

function resolvePhotoFileName(payload: {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}) {
  const trimmedFileName = payload.fileName?.trim();

  if (trimmedFileName) {
    return trimmedFileName;
  }

  const mimeType = resolvePhotoMimeType(payload);
  const extension = extensionByMimeType[mimeType] || ".jpg";
  return `mint-profile-${Date.now()}${extension}`;
}

async function requestJson<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers || {})
      },
      signal: controller.signal
    });

    const text = await response.text();
    const data = parseJsonResponseText(text);

    if (!response.ok) {
      throw new Error(
        (typeof data?.message === "string" && data.message) ||
          buildUnexpectedResponseError(response, text).message
      );
    }

    if (text && !data) {
      throw buildUnexpectedResponseError(response, text);
    }

    return data as T;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Request timed out while reaching ${url}`);
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function createInitialMessages(): ChatHistoryMessage[] {
  const initialMessage: Message = {
    id: "initial-ai",
    text:
      "Hey, I'm Mint, your personal dating coach and companion. I'm here to help you find someone you'll genuinely connect with.\n\nBefore we start, are you ready to dive in?\n\nIf you'd like, you can ask me how everything works. Or, to make things faster, you can paste an existing profile about yourself and I'll take it from there.",
    sender: "ai",
    timestamp: new Date()
  };

  return [
    {
      id: initialMessage.id,
      role: "assistant",
      content: initialMessage.text,
      createdAt: initialMessage.timestamp.toISOString()
    }
  ];
}

export async function signupWithPassword(
  baseUrl: string,
  payload: { email: string; phoneNumber: string; cca2: string; password: string }
) {
  return requestJson<AuthResponse>(`${normalizeBaseUrl(baseUrl)}/api/auth/signup`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function loginWithPassword(
  baseUrl: string,
  payload: { phoneNumber: string; cca2: string; password: string }
) {
  return requestJson<AuthResponse>(`${normalizeBaseUrl(baseUrl)}/api/auth/login`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function getOnboardingQuestions(baseUrl: string) {
  return requestJson<{ questions: OnboardingQuestion[] }>(
    `${normalizeBaseUrl(baseUrl)}/api/chat/onboarding/questions`
  );
}

export async function getReadinessAssessment(
  baseUrl: string,
  existingProfile: Record<string, unknown>,
  userId?: string
) {
  return requestJson<ReadinessResponse>(`${normalizeBaseUrl(baseUrl)}/api/chat/readiness`, {
    method: "POST",
    body: JSON.stringify({
      userId,
      existingProfile
    })
  });
}

export async function generateChatTurn(
  baseUrl: string,
  payload: {
    userId: string;
    existingProfile: Record<string, unknown>;
    recentMessages: Array<Pick<ChatHistoryMessage, "role" | "content" | "createdAt">>;
    previousMessage?: Pick<ChatHistoryMessage, "createdAt">;
  }
) {
  return requestJson<ChatTurnResponse>(
    `${normalizeBaseUrl(baseUrl)}/api/chat/turn`,
    {
      method: "POST",
      body: JSON.stringify(payload)
    },
    CHAT_TIMEOUT_MS
  );
}

export async function uploadProfilePhoto(
  baseUrl: string,
  payload: {
    userId: string;
    uri: string;
    fileName?: string | null;
    mimeType?: string | null;
    base64Data?: string | null;
  }
) {
  const resolvedFileName = resolvePhotoFileName(payload);
  const resolvedMimeType = resolvePhotoMimeType(payload);
  if (payload.uri) {
    try {
      const formData = new FormData();
      formData.append("userId", payload.userId);
      formData.append("photo", {
        uri: payload.uri,
        name: resolvedFileName,
        type: resolvedMimeType
      } as never);

      const response = await fetch(`${normalizeBaseUrl(baseUrl)}/api/chat/photo`, {
        method: "POST",
        body: formData
      });

      const text = await response.text();
      const data = parseJsonResponseText(text);

      if (!response.ok) {
        throw new Error(
          (typeof data?.message === "string" && data.message) ||
            buildUnexpectedResponseError(response, text).message
        );
      }

      if (text && !data) {
        throw buildUnexpectedResponseError(response, text);
      }

      return data as PhotoUploadResponse;
    } catch (error) {
      if (!payload.base64Data?.trim()) {
        throw error;
      }
    }
  }

  if (!payload.base64Data?.trim()) {
    throw new Error("A photo file is required for upload.");
  }

  return requestJson<PhotoUploadResponse>(
    `${normalizeBaseUrl(baseUrl)}/api/chat/photo`,
    {
      method: "POST",
      body: JSON.stringify({
        userId: payload.userId,
        photoBase64: payload.base64Data.trim(),
        fileName: resolvedFileName,
        mimeType: resolvedMimeType
      })
    },
    PHOTO_UPLOAD_TIMEOUT_MS
  );
}

export async function syncMatchProfile(
  baseUrl: string,
  payload: {
    userId: string;
    profile: Record<string, unknown>;
    profileSummary?: string | null;
  }
) {
  return requestJson<{ message: string; snapshot: Record<string, unknown> }>(
    `${normalizeBaseUrl(baseUrl)}/api/matches/profile`,
    {
      method: "POST",
      body: JSON.stringify(payload)
    }
  );
}

export async function getStoredProfileSnapshot(
  baseUrl: string,
  payload: {
    userId: string;
  }
) {
  const query = new URLSearchParams({
    userId: payload.userId
  });

  return requestJson<{ snapshot: StoredProfileSnapshot | null }>(
    `${normalizeBaseUrl(baseUrl)}/api/matches/profile?${query.toString()}`
  );
}

export async function getStoredUserSession(
  baseUrl: string,
  payload: {
    userId: string;
  }
) {
  const query = new URLSearchParams({
    userId: payload.userId
  });

  return requestJson<{ session: StoredUserSession | null }>(
    `${normalizeBaseUrl(baseUrl)}/api/session?${query.toString()}`
  );
}

export async function syncUserSession(
  baseUrl: string,
  payload: {
    userId: string;
    auth?: {
      email?: string | null;
      phoneNumber?: string | null;
      cca2?: string | null;
      sessionToken?: string | null;
      sessionExpiresAt?: string | null;
    };
    onboardingAnswers?: Record<string, string>;
    profile?: Record<string, unknown>;
    profileSummary?: string | null;
    onboarding?: OnboardingState;
    messages?: ChatHistoryMessage[];
    photo?: {
      photoUrl: string;
      fileName?: string | null;
      mimeType?: string | null;
      size?: number | null;
      uploadedAt?: string | null;
    } | null;
  }
) {
  return requestJson<{ message: string; session: StoredUserSession }>(
    `${normalizeBaseUrl(baseUrl)}/api/session`,
    {
      method: "PUT",
      body: JSON.stringify(payload)
    }
  );
}

export async function getMatchesPage(
  baseUrl: string,
  payload: {
    userId: string;
    limit?: number;
  }
) {
  const query = new URLSearchParams({
    userId: payload.userId
  });

  if (payload.limit != null) {
    query.set("limit", String(payload.limit));
  }

  return requestJson<MatchesPageResponse>(
    `${normalizeBaseUrl(baseUrl)}/api/matches/page?${query.toString()}`
  );
}

export async function respondToMatch(
  baseUrl: string,
  payload: {
    userId: string;
    targetUserId: string;
    decision: "approve" | "disapprove";
    reason?: string;
  }
) {
  return requestJson<MatchDecisionResponse>(`${normalizeBaseUrl(baseUrl)}/api/matches/respond`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
