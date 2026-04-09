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

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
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
    const data = text ? JSON.parse(text) : null;

    if (!response.ok) {
      throw new Error(data?.message || `Request failed with status ${response.status}`);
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
  }
) {
  const formData = new FormData();
  formData.append("userId", payload.userId);
  formData.append("photo", {
    uri: payload.uri,
    name: payload.fileName || `mint-profile-${Date.now()}.jpg`,
    type: payload.mimeType || "image/jpeg"
  } as never);

  const response = await fetch(`${normalizeBaseUrl(baseUrl)}/api/chat/photo`, {
    method: "POST",
    body: formData
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(data?.message || `Request failed with status ${response.status}`);
  }

  return data as PhotoUploadResponse;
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
