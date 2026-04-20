import {
  ChatMessage,
  ChatTurnResponse,
  MatchDecisionResponse,
  MatchesPageResponse,
  OnboardingQuestion,
  PhotoUploadResponse,
  ReadinessResponse
} from "../types";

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
): Promise<T> {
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

export async function getHealth(baseUrl: string) {
  return requestJson<{ status: string; model: string }>(
    `${normalizeBaseUrl(baseUrl)}/health`
  );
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

export async function generateChatTurn(
  baseUrl: string,
  payload: {
    userId: string;
    existingProfile: Record<string, unknown>;
    recentMessages: Array<Pick<ChatMessage, "role" | "content" | "createdAt">>;
    previousMessage?: Pick<ChatMessage, "createdAt">;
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
