import { calculateAge } from "./data";
import { OnboardingQuestion } from "./backend";

function splitListValue(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function inferInterestedIn(gender: string) {
  const normalized = gender.trim().toLowerCase();

  if (normalized === "male") {
    return ["female"];
  }

  if (normalized === "female") {
    return ["male"];
  }

  return [];
}

export function getDateAnswerValue(value: string) {
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : "";
}

export function hasQuestionAnswer(question: OnboardingQuestion, answers: Record<string, string>) {
  if (!question.required) {
    return true;
  }

  if (question.type === "date") {
    return Boolean(getDateAnswerValue(answers[question.id] || ""));
  }

  return Boolean((answers[question.id] || "").trim());
}

export function buildProfileFromAnswers(
  questions: OnboardingQuestion[],
  answers: Record<string, string>
) {
  const profile: Record<string, unknown> = {};

  for (const question of questions) {
    const rawValue = answers[question.id] || "";

    if (question.type === "date") {
      const dateOfBirth = getDateAnswerValue(rawValue);

      if (!dateOfBirth) {
        continue;
      }

      profile[question.id] = dateOfBirth;

      if (question.id === "dateOfBirth") {
        const age = calculateAge(dateOfBirth);

        if (age != null) {
          profile.age = String(age);
        }
      }

      continue;
    }

    const trimmed = rawValue.trim();

    if (!trimmed) {
      continue;
    }

    profile[question.id] = question.type === "multivalue" ? splitListValue(trimmed) : trimmed;
  }

  const gender = typeof profile.gender === "string" ? profile.gender : "";
  const interestedIn = inferInterestedIn(gender);

  if (interestedIn.length) {
    profile.interestedIn = interestedIn;
  }

  if (!profile.relationshipGoal) {
    profile.relationshipGoal = "A serious relationship with clear intention.";
  }

  return profile;
}

export function getDisplayValue(value: unknown) {
  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (value == null) {
    return "";
  }

  return String(value);
}

export function getStringArray(value: unknown) {
  return Array.isArray(value) ? value.map((entry) => String(entry)) : [];
}

export function getStringValue(record: Record<string, unknown>, key: string) {
  if (!record || typeof record !== "object") {
    return "";
  }

  const value = record[key];
  return typeof value === "string" ? value : "";
}
