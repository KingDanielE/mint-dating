export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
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

export type RecordedDisapprovalReason = {
  reason: string;
  createdAt: string;
  pairedUserId: string;
};

export type MatchesPageResponse = {
  pendingMatches: PendingMatch[];
  mutualMatches: MutualMatch[];
  recordedDisapprovalReasons: RecordedDisapprovalReason[];
};

export type MatchDecisionResponse = {
  outcome: "awaiting_other_user" | "mutual_match" | "disapproved";
  removedFromMatchesPage: boolean;
  sharedDetailsUnlocked: boolean;
  reasonRecorded?: string;
  disapprovalFeedbackCount?: number;
  pendingMatch?: PendingMatch;
  mutualMatch?: MutualMatch;
};

export type ChatTurnResponse = {
  assistantMessage: string;
  shouldAffectProfile?: boolean;
  profileUpdate: Record<string, unknown>;
  mergedProfile: Record<string, unknown>;
  profileSummary: string | null;
  onboarding: OnboardingState;
  modelAssessment: OnboardingState;
  conversationContext?: {
    longBreakDetected?: boolean;
    gapHours?: number | null;
    reengagementTopics?: string[];
  };
};

export type ReadinessResponse = {
  mergedProfile: Record<string, unknown>;
  onboarding: OnboardingState;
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

export type SavedSession = {
  userId: string;
  backendUrl: string;
  onboardingAnswers: Record<string, string>;
  profile: Record<string, unknown>;
  profileSummary: string | null;
  messages: ChatMessage[];
  onboarding: OnboardingState;
};
