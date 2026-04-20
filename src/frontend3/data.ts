export type Screen = "welcome" | "auth" | "onboarding" | "chat" | "matches" | "profile" | "about" | "terms" | "privacy";
export type AuthMode = "login" | "signup";
export type Gender = "male" | "female" | "";

export type Message = {
  id: string;
  text: string;
  sender: "user" | "ai";
  timestamp: Date;
};

export type UserProfile = {
  id: string;
  name: string;
  age: number;
  bio: string;
  imageUrl: string;
  interests: string[];
  location: string;
};

export type OnboardingData = {
  name: string;
  dob: string;
  gender: Gender;
  city: string;
  country: string;
  languages: string;
  height: string;
  occupation: string;
  religion: string;
  hobbies: string[];
};

export const COLORS = {
  mint50: "#f1f7f3",
  mint100: "#B7D9BF",
  mint200: "#A3C9AE",
  mint500: "#549A67",
  mint600: "#3A874F",
  mint700: "#2F6E40",
  slate50: "#f8fafc",
  slate100: "#f1f5f9",
  slate200: "#e2e8f0",
  slate300: "#cbd5e1",
  slate400: "#94a3b8",
  slate500: "#64748b",
  slate600: "#475569",
  slate700: "#334155",
  slate800: "#1e293b",
  white: "#ffffff",
  rose50: "#fff1f2",
  rose500: "#f43f5e"
} as const;

export const HOBBIES_BY_CATEGORY: Record<string, string[]> = {
  "Sports + Fitness": ["Running", "Gym", "Yoga", "Pilates", "Tennis", "Swimming"],
  "Creative + Arts": ["Photography", "Painting", "Writing", "Film", "Fashion", "Design"],
  "Food + Drink": ["Coffee", "Brunch", "Cooking", "Baking", "Wine", "Cafe hopping"],
  "Outdoors + Travel": ["Travel", "Hiking", "Road trips", "Camping", "Sightseeing", "Beach walks"],
  "Learning + Culture": ["Reading", "Museums", "Podcasts", "Languages", "History", "Tech"],
  "Social + Fun": ["Board games", "Trivia", "Concerts", "Comedy", "Nightlife", "Karaoke"]
};

export const MOCK_PROFILES: UserProfile[] = [
  {
    id: "1",
    name: "Chloe",
    age: 24,
    bio: "Architect by day, salsa dancer by night. Looking for someone who can keep up with my energy.",
    imageUrl: "https://picsum.photos/seed/chloe/900/1200",
    interests: ["Architecture", "Dancing", "Travel"],
    location: "Brooklyn, NY"
  },
  {
    id: "2",
    name: "Marcus",
    age: 27,
    bio: "Chef specializing in Italian cuisine. I believe the way to a heart is through a perfectly cooked carbonara.",
    imageUrl: "https://picsum.photos/seed/marcus/900/1200",
    interests: ["Cooking", "Wine", "Jazz"],
    location: "Manhattan, NY"
  },
  {
    id: "3",
    name: "Elena",
    age: 26,
    bio: "Software engineer and amateur astronomer. Ask me about the stars or the code behind them.",
    imageUrl: "https://picsum.photos/seed/elena/900/1200",
    interests: ["Tech", "Astronomy", "Hiking"],
    location: "Jersey City, NJ"
  }
];

export const INITIAL_AI_MESSAGE: Message = {
  id: "0",
  text:
    "Hey, I'm Mint, your personal dating coach and companion. I'm here to help you find someone you'll genuinely connect with.\n\nBefore we start, are you ready to dive in?\n\nIf you'd like, you can ask me how everything works. Or, to make things faster, you can paste an existing profile about yourself and I'll take it from there.",
  sender: "ai",
  timestamp: new Date()
};

export const EMPTY_ONBOARDING_DATA: OnboardingData = {
  name: "",
  dob: "",
  gender: "",
  city: "",
  country: "",
  languages: "",
  height: "",
  occupation: "",
  religion: "",
  hobbies: []
};

export function calculateAge(dob: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());

  if (!match) {
    return null;
  }

  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const beforeBirthday =
    today.getMonth() < date.getMonth() ||
    (today.getMonth() === date.getMonth() && today.getDate() < date.getDate());

  if (beforeBirthday) {
    age -= 1;
  }

  return age > 0 ? age : null;
}

export function formatTime(timestamp: Date) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit"
  }).format(timestamp);
}

export function getMintReply(input: string) {
  const normalized = input.trim().toLowerCase();

  if (!normalized) {
    return "Say a little more and I'll help you sharpen it.";
  }

  if (normalized.includes("icebreaker") || normalized.includes("first message")) {
    return "Try this: I noticed you are into [their interest]. What's the story there? Clean, curious, and easy to answer.";
  }

  if (normalized.includes("profile")) {
    return "Lead with specifics. One strong line beats three generic ones. Show what your week actually looks like.";
  }

  if (normalized.includes("date")) {
    return "Pick something low-pressure and short. Coffee, a walk, or one drink works better than a big production.";
  }

  if (normalized.includes("text") || normalized.includes("reply")) {
    return "Match their energy, answer what they asked, then add one new thread so the conversation keeps moving.";
  }

  return "Make it specific, light, and easy to answer. If you want, paste the exact message and I'll rewrite it.";
}
