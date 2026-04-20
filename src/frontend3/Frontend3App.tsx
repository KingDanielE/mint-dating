import * as ImagePicker from "expo-image-picker";
import { Image as ExpoImage } from "expo-image";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { StatusBar } from "expo-status-bar";
import Ionicons from "expo/node_modules/@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "expo/node_modules/@expo/vector-icons/MaterialCommunityIcons";
import MaterialIcons from "expo/node_modules/@expo/vector-icons/MaterialIcons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  UIManager,
  View
} from "react-native";
import { AuthMode, calculateAge, COLORS, Screen } from "./data";
import {
  ChatHistoryMessage,
  createInitialMessages,
  generateChatTurn,
  getMatchesPage,
  getOnboardingQuestions,
  getReadinessAssessment,
  getStoredProfileSnapshot,
  getStoredUserSession,
  loginWithPassword,
  MatchDecisionResponse,
  MatchesPageResponse,
  MutualMatch,
  OnboardingQuestion,
  OnboardingState,
  PendingMatch,
  respondToMatch,
  signupWithPassword,
  syncMatchProfile,
  syncUserSession,
  uploadProfilePhoto
} from "./backend";
import {
  buildProfileFromAnswers,
  getStringArray,
  getStringValue,
  hasQuestionAnswer
} from "./profileHelpers";
import { clearSession, loadSession, saveSession } from "./session";
import { styles } from "./styles";

type AuthState = {
  userId: string;
  email: string | null;
  phoneNumber: string;
  cca2: string;
  sessionToken: string;
  sessionExpiresAt: string;
};

type MatchListItem =
  | { kind: "pending"; matchId: string; data: PendingMatch }
  | { kind: "mutual"; matchId: string; data: MutualMatch };

const EMPTY_ONBOARDING: OnboardingState = {
  missingFields: [],
  readinessScore: 0,
  onboardingComplete: false,
  matchReady: false
};

const EMPTY_MATCHES: MatchesPageResponse = {
  pendingMatches: [],
  mutualMatches: [],
  recordedDisapprovalReasons: []
};

const ENV_BACKEND_URL = process.env.EXPO_PUBLIC_API_URL?.trim() || "";
const DEFAULT_BACKEND_URL = ENV_BACKEND_URL || "https://api-5l36d4wteq-zf.a.run.app";
const LEGACY_BACKEND_URLS = new Map([["https://api-5l36d4wteq-uc.a.run.app", DEFAULT_BACKEND_URL]]);
const DEFAULT_PROFILE_IMAGE = "https://picsum.photos/seed/mint-me/1000/800";
const PROFILE_PHOTO_MAX_DIMENSION = 1400;
const PROFILE_PHOTO_UPLOAD_QUALITY = 0.82;
const MAX_HOBBIES = 20;
const FEEDBACK_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLScOzMY07X3eBh6Lc34Ol8WOzFvLKswfBZJ8Z05IKhu72HqsXg/viewform?usp=publish-editor";
const TERMS_LAST_UPDATED = "April 19, 2026";
const PRIVACY_LAST_UPDATED = "April 19, 2026";
const TERMS_SECTIONS = [
  {
    title: "ACCEPTANCE OF THESE TERMS",
    body:
      "By creating an account, accessing, or using Mint Dating (\"Mint\"), you agree to these Terms and Conditions and any in-app rules or policies made available to you. If you do not agree, do not use the service."
  },
  {
    title: "ELIGIBILITY",
    body:
      "You must be at least 18 years old and legally allowed to use a dating service where you live. You may only create an account for yourself, and you may not use Mint on behalf of anyone else."
  },
  {
    title: "YOUR ACCOUNT",
    body:
      "You agree to provide accurate information, keep your login details secure, and keep your account reasonably up to date. You are responsible for activity that happens through your account until you report unauthorized access."
  },
  {
    title: "PROFILES, PHOTOS, AND CONTENT",
    body:
      "You are responsible for the text, photos, prompts, and other content you upload or send through Mint. Do not post anything false, deceptive, abusive, sexually exploitative, illegal, infringing, or invasive of another person's privacy. By uploading content, you allow Mint to store, display, and process it as needed to operate and improve the service."
  },
  {
    title: "ACCEPTABLE USE",
    body:
      "You may not harass, threaten, impersonate, scam, spam, scrape, reverse engineer, or interfere with Mint. You also may not use the app to collect personal data from others, advertise unrelated services, or manipulate matching results."
  },
  {
    title: "MATCHING, CHAT, AND AI FEATURES",
    body:
      "Mint may use your onboarding answers, chats, profile details, photos, and match feedback to personalize your experience, improve compatibility suggestions, and generate AI-assisted summaries or prompts. These features are meant to assist the experience, but they are not guaranteed to be accurate, complete, or successful."
  },
  {
    title: "MATCH APPROVALS AND OFF-PLATFORM CONTACT",
    body:
      "Contact details are intended to be shared only after the relevant product flow unlocks them, including mutual approval where applicable. If you choose to interact off-platform or meet in person, you do so at your own risk, and Mint is not responsible for the conduct of other users in those interactions."
  },
  {
    title: "SAFETY",
    body:
      "Use common sense and caution when speaking with or meeting anyone from Mint. Never send money, financial credentials, or sensitive identity documents to someone you met through the service. If a user behaves fraudulently, abusively, or dangerously, stop engaging and report them through any support or feedback channel Mint makes available."
  },
  {
    title: "PRIVACY AND DATA USE",
    body:
      "Mint processes personal information to authenticate users, store profiles, support messaging and matching, improve recommendations, maintain security, and operate the app. By using Mint, you consent to that processing as part of the normal operation of the service."
  },
  {
    title: "SUSPENSION OR TERMINATION",
    body:
      "Mint may suspend, restrict, or terminate accounts that violate these terms, create safety risks, or harm the service or other users. You may stop using Mint at any time, but Mint may retain records when reasonably necessary for legal, security, operational, or abuse-prevention reasons."
  },
  {
    title: "DISCLAIMERS AND LIMITS",
    body:
      "Mint is provided on an \"as is\" and \"as available\" basis. We do not guarantee matches, responses, uninterrupted availability, or that every user will behave honestly. To the fullest extent allowed by law, Mint is not liable for indirect, incidental, special, consequential, or relationship-related losses arising from your use of the service."
  },
  {
    title: "CHANGES TO THESE TERMS",
    body:
      "Mint may update these Terms and Conditions from time to time. When that happens, the updated version will apply from the date it is posted in the app. If you continue using Mint after a change, you agree to the revised terms."
  }
];
const PRIVACY_SECTIONS = [
  {
    title: "INTRODUCTION",
    body:
      "This Privacy Policy explains how Mint Dating (\"Mint\", \"we\", \"us\", or \"our\") collects, uses, stores, and shares information when you use the Mint app, website, or related services.\n\nBy creating an account or using Mint, you acknowledge that your information will be handled as described in this Privacy Policy."
  },
  {
    title: "INFORMATION WE COLLECT",
    body:
      "We may collect the following categories of information:\n\n1. Account information\nThis may include your email address, phone number, country code, login credentials, and account identifiers.\n\n2. Profile and onboarding information\nThis may include information you choose to provide about yourself, such as your name, age or date of birth, gender, city, country, languages, occupation, religion or values, hobbies, preferences, relationship goals, and other profile details.\n\n3. Photos and uploaded content\nThis includes profile photos and any other content, text, or materials you upload or submit through Mint.\n\n4. Messages and interaction data\nThis includes messages you send through Mint, your conversations with Mint's AI-assisted features, and match decisions such as approvals, disapprovals, unmatches, and related feedback.\n\n5. Usage and technical information\nWe may collect technical and usage information needed to operate and secure the service, such as app activity, timestamps, device or session identifiers, diagnostic information, and log data."
  },
  {
    title: "HOW WE USE INFORMATION",
    body:
      "We may use your information to:\n\n- create and maintain your account\n- authenticate you and keep you signed in\n- build and display your profile\n- support onboarding, matching, and messaging\n- personalize recommendations and compatibility suggestions\n- generate AI-assisted summaries, prompts, and other product features\n- improve the quality, relevance, and safety of the service\n- detect abuse, fraud, unauthorized access, or policy violations\n- respond to support requests, feedback, and operational issues\n- comply with legal obligations and enforce our Terms and Conditions"
  },
  {
    title: "HOW PROFILES AND MATCHING WORK",
    body:
      "Mint uses the information you provide, including onboarding answers, profile details, conversations, photos, and match feedback, to help determine compatibility and improve future match suggestions. Some of this information may be shown to other users where that is part of the product experience."
  },
  {
    title: "AI-ASSISTED FEATURES",
    body:
      "Mint may use AI-assisted tools to analyze profile details, chats, and match feedback in order to generate summaries, suggestions, compatibility insights, prompts, and other app features. These tools are used to support the Mint experience and improve personalization, but they may not always be accurate or complete."
  },
  {
    title: "WHEN WE SHARE INFORMATION",
    body:
      "We may share information in the following situations:\n\n1. With other users\nInformation from your profile may be shown to other users as part of the matching and introduction process. If the product flow allows contact details to be shared after mutual approval or another unlocking step, those details may then become visible as part of that experience.\n\n2. With service providers\nWe may share information with vendors, contractors, hosting providers, storage providers, analytics providers, communications providers, and similar service providers who help us operate Mint.\n\n3. For legal or safety reasons\nWe may disclose information if we believe it is reasonably necessary to comply with the law, respond to lawful requests, protect users, investigate abuse, enforce our terms, or defend the rights, property, or safety of Mint or others.\n\n4. Business transfers\nIf Mint is involved in a merger, acquisition, financing, restructuring, sale of assets, or similar transaction, your information may be transferred as part of that process."
  },
  {
    title: "DATA RETENTION",
    body:
      "We keep information for as long as reasonably necessary to operate the service, maintain account functionality, improve matching, resolve disputes, enforce our agreements, and comply with legal, security, or recordkeeping obligations. We may retain some information after an account is closed where retention is reasonably necessary for these purposes."
  },
  {
    title: "YOUR CHOICES",
    body:
      "You can choose what profile information you provide, update certain information in the app, and stop using Mint at any time. If Mint makes account deletion or data access requests available, we may use reasonable steps to verify your identity before acting on those requests.\n\nDepending on where you live, you may also have legal rights regarding your personal information, such as rights to access, correct, delete, or restrict certain uses of your data, subject to applicable law."
  },
  {
    title: "CHILDREN",
    body:
      "Mint is not intended for anyone under 18 years old, and we do not knowingly allow minors to use the service."
  },
  {
    title: "SECURITY",
    body:
      "We use reasonable administrative, technical, and organizational measures to help protect personal information. However, no system can be guaranteed to be completely secure, and we cannot promise absolute security."
  },
  {
    title: "INTERNATIONAL PROCESSING",
    body:
      "Your information may be processed or stored in countries other than the one where you live, depending on how Mint and its service providers operate. By using Mint, you understand that your information may be transferred and processed across borders where allowed by law."
  },
  {
    title: "CHANGES TO THIS PRIVACY POLICY",
    body:
      "We may update this Privacy Policy from time to time. When we do, the updated version will apply from the date it is posted or otherwise made available through Mint. Your continued use of Mint after an update means the revised Privacy Policy will apply."
  },
  {
    title: "CONTACT",
    body:
      "If you have privacy questions or requests related to Mint, contact us through the support, feedback, or other contact channel made available within the Mint product experience."
  }
];

function resolveBackendUrl(candidate?: string | null) {
  const trimmedCandidate = candidate?.trim();

  if (!trimmedCandidate) {
    return DEFAULT_BACKEND_URL;
  }

  const migratedBackendUrl = LEGACY_BACKEND_URLS.get(trimmedCandidate);

  if (migratedBackendUrl) {
    return migratedBackendUrl;
  }

  if (
    ENV_BACKEND_URL &&
    /(^https?:\/\/localhost)|(^https?:\/\/127\.0\.0\.1)|(^https?:\/\/192\.168\.)|(^https?:\/\/10\.)/.test(
      trimmedCandidate
    )
  ) {
    return DEFAULT_BACKEND_URL;
  }

  return trimmedCandidate;
}

async function prepareProfilePhotoForUpload(asset: ImagePicker.ImagePickerAsset) {
  const width = Number(asset.width) || null;
  const height = Number(asset.height) || null;
  const maxDimension = width && height ? Math.max(width, height) : null;
  const resizeAction =
    maxDimension && maxDimension > PROFILE_PHOTO_MAX_DIMENSION
      ? width && height && width >= height
        ? [{ resize: { width: PROFILE_PHOTO_MAX_DIMENSION } }]
        : [{ resize: { height: PROFILE_PHOTO_MAX_DIMENSION } }]
      : [];
  const manipulated = await manipulateAsync(asset.uri, resizeAction, {
    compress: PROFILE_PHOTO_UPLOAD_QUALITY,
    format: SaveFormat.JPEG,
    base64: false
  });

  return {
    uri: manipulated.uri,
    fileName: `mint-profile-${Date.now()}.jpg`,
    mimeType: "image/jpeg",
    getBase64Data: async () => {
      const base64Version = await manipulateAsync(asset.uri, resizeAction, {
        compress: PROFILE_PHOTO_UPLOAD_QUALITY,
        format: SaveFormat.JPEG,
        base64: true
      });
      const base64Data = base64Version.base64?.trim();

      if (!base64Data) {
        throw new Error("We couldn't prepare that photo upload. Please try again.");
      }

      return base64Data;
    }
  };
}

function shouldRetryProfilePhotoUploadWithBase64(error: unknown) {
  const message = toErrorMessage(error).trim().toLowerCase();

  return (
    message.includes("couldn't read that photo upload") ||
    message.includes("couldnt read that photo upload") ||
    message.includes("unexpected end of form") ||
    message.includes("profile photo file is required")
  );
}

const HOBBY_GROUPS: Record<string, string[]> = {
  "Sports + Fitness": [
    "Running",
    "Walking",
    "Pilates",
    "Pickleball",
    "Volleyball",
    "Soccer",
    "Basketball",
    "Swimming",
    "Tennis",
    "Golf",
    "Bowling",
    "Skateboarding",
    "Weight lifting",
    "Kickboxing",
    "Table tennis",
    "Baseball",
    "Archery",
    "Yoga",
    "Zumba",
    "Hockey",
    "Rugby",
    "Boxing",
    "Gym",
    "Cricket",
    "Football",
    "Jogging",
    "Martial arts",
    "Crossfit",
    "Cycling",
    "Working out",
    "Padel",
    "Workout classes"
  ],
  "Creative + Arts": [
    "Photography",
    "Drawing",
    "Writing",
    "Musical instrument",
    "Blogging",
    "Fashion",
    "DIY",
    "Dancing",
    "Crocheting",
    "Knitting",
    "Embroidery",
    "Sewing",
    "Painting",
    "Watercolors",
    "Sketching",
    "Pottery",
    "Woodworking",
    "Singing",
    "Calligraphy",
    "Scrapbooking",
    "Candle making",
    "Poetry",
    "Jewelry making",
    "Bullet journaling",
    "Collaging",
    "Photo editing",
    "Video editing",
    "Origami",
    "Cross stitching",
    "Art galleries",
    "Content creation",
    "Thrifting",
    "Makeup"
  ],
  "Food + Drink": [
    "Foodie",
    "Street food",
    "Boba tea",
    "Mocktails",
    "Brunch",
    "Sushi",
    "Acai",
    "Ice cream",
    "Coffee",
    "Craft beer",
    "Wine",
    "Tea",
    "Sweet treats",
    "Baking",
    "Cooking",
    "Grilling",
    "Wine tasting",
    "Crafting cocktails",
    "Cooking classes",
    "Hosting dinner parties",
    "Picnicking",
    "Cafe hopping"
  ],
  "Entertainment + Pop Culture": [
    "Harry Potter",
    "Comics",
    "NBA",
    "MLB",
    "Marvel",
    "Disney",
    "E-sports",
    "PlayStation",
    "Xbox",
    "Nintendo",
    "Film",
    "Comedy",
    "Karaoke",
    "Live music",
    "Nightlife",
    "Concerts",
    "Rock music",
    "Pop music",
    "Rap music",
    "EDM",
    "Movies",
    "Action movies",
    "Watching sports",
    "Reality TV",
    "Sitcoms",
    "Documentaries",
    "Crime shows",
    "Binge-watching",
    "Gaming",
    "Video games",
    "Theatre",
    "Musical theatre"
  ],
  "Outdoors + Travel": [
    "Nature",
    "Travel",
    "Walking my dog",
    "Surfing",
    "Canoeing",
    "Road trips",
    "Snowboarding",
    "Rock climbing",
    "Sailing",
    "Hiking",
    "Mountains",
    "Backpacking",
    "Fishing",
    "Camping",
    "Gardening",
    "Sightseeing",
    "Birdwatching",
    "Scuba diving",
    "Horseback riding",
    "Skiing",
    "Star gazing",
    "Kayaking",
    "Foraging",
    "Aquarium",
    "Festivals",
    "Motorcycles",
    "Cars",
    "Trail walking"
  ],
  "Knowledge + Business": [
    "Freelancing",
    "Entrepreneurship",
    "Investing",
    "Learning languages",
    "Real estate",
    "Crypto",
    "Reading",
    "Researching",
    "Book club",
    "Studying film",
    "Public speaking",
    "Online classes",
    "Workshops",
    "Listening to podcasts",
    "Audiobooks",
    "Politics",
    "Activism",
    "Environmentalism",
    "Volunteering",
    "History",
    "Astronomy",
    "Tech",
    "Libraries",
    "Museums",
    "Self development",
    "Mental health awareness"
  ],
  "Social + Fun": [
    "Escape rooms",
    "Bars",
    "Clubs",
    "Shopping",
    "House parties",
    "Pubs",
    "Trivia",
    "Running clubs",
    "Hiking clubs",
    "Community gardening",
    "Board games",
    "Card games",
    "Poker",
    "Jigsaw puzzles",
    "Crossword puzzles",
    "Sudoku",
    "Chess",
    "Checkers",
    "Darts",
    "Pool",
    "Air hockey",
    "Bingo",
    "Role-playing games",
    "Collecting crystals",
    "Travel souvenirs",
    "Vintage clothing",
    "Houseplants",
    "Trading cards",
    "Antiques"
  ],
  "Wellness + Self-Care": [
    "Self love",
    "Self care",
    "Trying new things",
    "Skin care",
    "Mindfulness",
    "Meditation",
    "Sauna",
    "Sound baths",
    "Self-massage",
    "Astrology"
  ],
  Other: [
    "Coding",
    "Dance classes",
    "Journaling",
    "Listening to music",
    "Music",
    "Pets",
    "Watching documentaries",
    "Choir",
    "Acapella",
    "Raves",
    "Rollerskating"
  ]
};

function animate() {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}

function toErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function createAssistantChatMessage(content: string): ChatHistoryMessage {
  return {
    id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role: "assistant",
    content,
    createdAt: new Date().toISOString()
  };
}

function migrateInitialMessages(messages?: ChatHistoryMessage[] | null) {
  const latestInitialMessages = createInitialMessages();
  const latestInitialMessage = latestInitialMessages[0];

  if (!messages?.length) {
    return latestInitialMessages;
  }

  const [firstMessage, ...rest] = messages;
  const normalizedFirstMessage = firstMessage.content.replace(/\s+/g, " ").trim().toLowerCase();
  const isMintInitialMessage =
    firstMessage.role === "assistant" &&
    normalizedFirstMessage.startsWith(
      "hey! i'm mint. i am here to get to know you so that i can set you up with your ideal date."
    );

  if (!isMintInitialMessage || firstMessage.content === latestInitialMessage.content) {
    return messages;
  }


  return [
    {
      ...firstMessage,
      content: latestInitialMessage.content
    },
    ...rest
  ];
}

function Background({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.screen}>
      <View style={styles.blobTopLeft} />
      <View style={styles.blobBottomRight} />
      {children}
    </View>
  );
}

function DismissKeyboard({ children }: { children: React.ReactNode }) {
  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={styles.fill}>{children}</View>
    </TouchableWithoutFeedback>
  );
}

function Wordmark() {
  return (
    <View style={styles.wordmark}>
      <Image
        source={require("../../assets/branding/mint-wordmark.png")}
        style={styles.wordmarkImage}
        resizeMode="contain"
      />
    </View>
  );
}

function Button({
  label,
  onPress,
  tone = "primary",
  disabled = false
}: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "secondary" | "outline";
  disabled?: boolean;
}) {
  const buttonStyle =
    tone === "primary" ? styles.primaryButton : tone === "secondary" ? styles.secondaryButton : styles.outlineButton;
  const textStyle =
    tone === "primary" ? styles.buttonText : tone === "secondary" ? styles.secondaryButtonText : styles.outlineButtonText;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, buttonStyle, disabled ? localStyles.disabledButton : null]}
    >
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  );
}

function Banner({
  message,
  tone,
  onDismiss
}: {
  message: string;
  tone: "error" | "info";
  onDismiss: () => void;
}) {
  return (
    <Pressable
      onPress={onDismiss}
      style={[localStyles.banner, tone === "error" ? localStyles.bannerError : localStyles.bannerInfo]}
    >
      <Text style={localStyles.bannerText}>{message}</Text>
    </Pressable>
  );
}

function LoadingScreen({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <View style={localStyles.loadingWrap}>
          <View style={styles.card}>
            <Wordmark />
            <ActivityIndicator size="large" color={COLORS.mint500} style={{ marginTop: 24 }} />
            <Text style={[styles.title, { marginTop: 24, textAlign: "center" }]}>{title}</Text>
            <Text style={[styles.subtitle, { textAlign: "center" }]}>{subtitle}</Text>
          </View>
        </View>
      </SafeAreaView>
    </Background>
  );
}

function WelcomeScreen({
  onSelect,
  onOpenTerms,
  onOpenPrivacy
}: {
  onSelect: (mode: AuthMode) => void;
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
}) {
  return (
    <View style={styles.fill}>
      <ImageBackground source={{ uri: "https://picsum.photos/seed/mint-welcome/1200/2000" }} style={styles.fill}>
        <View style={styles.heroShade} />
        <SafeAreaView style={styles.safe}>
          <View style={styles.welcomePanel}>
            <Wordmark />
            <Text style={styles.leadText}>Find your fresh start in the dating world.</Text>
            <Button label="Create Account" onPress={() => onSelect("signup")} />
            <View style={{ height: 12 }} />
            <Button label="Log In" onPress={() => onSelect("login")} tone="secondary" />
            <Text style={styles.helperText}>By continuing, you agree to Mint's</Text>
            <View style={localStyles.welcomeLegalRow}>
              <Pressable accessibilityRole="link" hitSlop={8} onPress={onOpenTerms}>
                <Text style={localStyles.welcomeLegalLink}>Terms and Conditions</Text>
              </Pressable>
              <Text style={localStyles.welcomeLegalSeparator}>and</Text>
              <Pressable accessibilityRole="link" hitSlop={8} onPress={onOpenPrivacy}>
                <Text style={localStyles.welcomeLegalLink}>Privacy Policy</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

function AuthScreen({
  initialMode,
  initialBackendUrl,
  initialCca2,
  busy,
  onSubmit,
  onOpenTerms
}: {
  initialMode: AuthMode;
  initialBackendUrl: string;
  initialCca2: string;
  busy: boolean;
  onSubmit: (payload: {
    mode: AuthMode;
    backendUrl: string;
    email: string;
    cca2: string;
    phoneNumber: string;
    password: string;
  }) => void;
  onOpenTerms: () => void;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [cca2, setCca2] = useState(initialCca2 || "IL");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => setMode(initialMode), [initialMode]);
  useEffect(() => setCca2(initialCca2 || "IL"), [initialCca2]);

  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <DismissKeyboard>
          <KeyboardAvoidingView style={styles.fill} behavior={Platform.select({ ios: "padding", android: undefined })}>
            <View style={styles.authWrap}>
              <Wordmark />
              <View style={[styles.card, { marginTop: 24 }]}>
                <Text style={styles.title}>{mode === "login" ? "Welcome back" : "Create your account"}</Text>
                <Text style={styles.subtitle}>
                  {mode === "login"
                    ? "Sign in to continue your conversations and matches."
                    : "Set up your Mint account to start onboarding."}
                </Text>
                <View style={styles.stack}>
                  {mode === "signup" ? (
                    <View style={styles.inputWrap}>
                      <Text style={styles.inputPrefix}>EM</Text>
                      <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="Email"
                        placeholderTextColor={COLORS.slate400}
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="email-address"
                        style={styles.input}
                      />
                    </View>
                  ) : null}
                  <View style={localStyles.authRow}>
                    <View style={[styles.inputWrap, localStyles.authRowSmall]}>
                      <Text style={styles.inputPrefix}>CC</Text>
                      <TextInput
                        value={cca2}
                        onChangeText={(value) => setCca2(value.toUpperCase())}
                        placeholder="IL"
                        placeholderTextColor={COLORS.slate400}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        maxLength={2}
                        style={styles.input}
                      />
                    </View>
                    <View style={[styles.inputWrap, localStyles.authRowLarge]}>
                      <Text style={styles.inputPrefix}>PH</Text>
                      <TextInput
                        value={phoneNumber}
                        onChangeText={setPhoneNumber}
                        placeholder="Phone number"
                        placeholderTextColor={COLORS.slate400}
                        keyboardType="phone-pad"
                        style={styles.input}
                      />
                    </View>
                  </View>
                  <View style={styles.inputWrap}>
                    <Text style={styles.inputPrefix}>PW</Text>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Password"
                      placeholderTextColor={COLORS.slate400}
                      secureTextEntry
                      style={styles.input}
                    />
                  </View>
                </View>
                <Button
                  label={busy ? "Connecting..." : mode === "login" ? "Log In" : "Sign Up"}
                  disabled={busy}
                  onPress={() => onSubmit({ mode, backendUrl: initialBackendUrl, email, cca2, phoneNumber, password })}
                />
                {mode === "signup" ? (
                  <Text style={localStyles.authTermsNote}>
                    By signing up, you agree to Mint's{" "}
                    <Text style={localStyles.authTermsLink} onPress={onOpenTerms}>
                      Terms and Conditions
                    </Text>
                    .
                  </Text>
                ) : null}
                <Pressable
                  onPress={() => {
                    animate();
                    setMode((current) => (current === "login" ? "signup" : "login"));
                  }}
                  style={styles.authToggle}
                >
                  <Text style={styles.authToggleText}>
                    {mode === "login" ? "Don't have an account? Sign Up" : "Already have an account? Log In"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </DismissKeyboard>
      </SafeAreaView>
    </Background>
  );
}

function OnboardingScreen({
  questions,
  answers,
  onChangeAnswer,
  onComplete,
  busy
}: {
  questions: OnboardingQuestion[];
  answers: Record<string, string>;
  onChangeAnswer: (questionId: string, value: string) => void;
  onComplete: () => void;
  busy: boolean;
}) {
  const [index, setIndex] = useState(0);
  const question = questions[index];

  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(questions.length - 1, 0)));
  }, [questions.length]);

  if (!questions.length || !question) {
    return <LoadingScreen title="Loading onboarding" subtitle="Fetching your onboarding questions from the backend." />;
  }

  const answer = answers[question.id] || "";
  const selectedInterestSet = new Set(
    answer
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean)
  );
  const valid = hasQuestionAnswer(question, answers);

  const next = () => {
    if (!valid || busy) {
      return;
    }

    animate();

    if (index === questions.length - 1) {
      onComplete();
      return;
    }

    setIndex((current) => current + 1);
  };

  const previous = () => {
    if (index === 0) {
      return;
    }

    animate();
    setIndex((current) => current - 1);
  };

  const renderQuestion = () => {
    if (question.id === "gender") {
      return (
        <View>
          <View style={styles.genderRow}>
            {(["male", "female"] as Array<"male" | "female">).map((option) => {
              const active = answer.toLowerCase() === option;

              return (
                <Pressable
                  key={option}
                  style={[styles.genderCard, active ? styles.genderCardActive : null]}
                  onPress={() => onChangeAnswer(question.id, option)}
                >
                  <View style={[styles.genderBadge, active ? styles.genderBadgeActive : null]}>
                    <Text style={[styles.genderBadgeText, active ? styles.genderBadgeTextActive : null]}>
                      {option === "male" ? "M" : "F"}
                    </Text>
                  </View>
                  <Text style={[styles.genderLabel, active ? styles.genderLabelActive : null]}>
                    {option === "male" ? "Male" : "Female"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={localStyles.genderNote}>
            Note: we assume you will date someone of the opposite gender.
          </Text>
        </View>
      );
    }

    if (question.id === "interests") {
      return (
        <View style={localStyles.hobbiesQuestionWrap}>
          <View style={styles.hobbiesHeader}>
            <Text style={[styles.title, { flex: 1 }]}>{question.label}</Text>
            <Text style={styles.hobbiesCount}>{selectedInterestSet.size}/{MAX_HOBBIES}</Text>
          </View>
          <Text style={localStyles.hobbiesHint}>Pick up to 20 and scroll for more.</Text>
          <ScrollView
            style={localStyles.hobbiesScroll}
            contentContainerStyle={localStyles.hobbiesScrollContent}
            showsVerticalScrollIndicator
            persistentScrollbar
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            bounces
            alwaysBounceVertical
            overScrollMode="always"
          >
            {Object.entries(HOBBY_GROUPS).map(([category, hobbies]) => (
              <View key={category} style={styles.category}>
                <Text style={styles.categoryTitle}>{category}</Text>
                <View style={styles.chipWrap}>
                  {hobbies.map((hobby) => {
                    const active = selectedInterestSet.has(hobby);

                    return (
                      <Pressable
                        key={hobby}
                        style={[styles.chip, active ? styles.chipActive : null]}
                        onPress={() => {
                          const nextSet = new Set(selectedInterestSet);

                          if (active) {
                            nextSet.delete(hobby);
                          } else if (nextSet.size < MAX_HOBBIES) {
                            nextSet.add(hobby);
                          }

                          onChangeAnswer(question.id, Array.from(nextSet).join(", "));
                        }}
                      >
                        <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{hobby}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      );
    }

    if (question.type === "multivalue") {
      return (
        <TextInput
          autoFocus
          multiline
          value={answer}
          onChangeText={(value) => onChangeAnswer(question.id, value)}
          placeholder={question.placeholder || "Type your answer"}
          placeholderTextColor={COLORS.slate400}
          style={[styles.bigInput, styles.textArea]}
        />
      );
    }

    return (
      <TextInput
        autoFocus
        value={answer}
        onChangeText={(value) => onChangeAnswer(question.id, value)}
        placeholder={question.type === "date" ? "YYYY-MM-DD" : question.placeholder || "Type your answer"}
        placeholderTextColor={COLORS.slate400}
        keyboardType={question.type === "date" ? "numbers-and-punctuation" : "default"}
        maxLength={question.type === "date" ? 10 : undefined}
        style={styles.bigInput}
      />
    );
  };

  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <DismissKeyboard>
          <View style={styles.onboardingWrap}>
            <View style={styles.onboardingHeader}>
              <Pressable
                disabled={index === 0}
                style={[styles.backButton, index === 0 ? styles.backButtonHidden : null]}
                onPress={previous}
              >
                <Text style={styles.backButtonText}>{"<"}</Text>
              </Pressable>
              <View style={styles.dots}>
                {questions.map((_, dotIndex) => (
                  <View key={dotIndex} style={[styles.dot, dotIndex <= index ? styles.dotActive : null]} />
                ))}
              </View>
              <Text style={styles.stepCounter}>Step {index + 1}/{questions.length}</Text>
            </View>
            <View style={styles.stepCard}>
              {question.id !== "interests" ? <Text style={styles.title}>{question.label}</Text> : null}
              {question.type === "date" ? <Text style={styles.subtitle}>Use YYYY-MM-DD.</Text> : null}
              {renderQuestion()}
            </View>
            <View style={styles.footer}>
              <Button
                label={busy ? "Saving..." : index === questions.length - 1 ? "Finish Onboarding" : "Continue"}
                disabled={!valid || busy}
                onPress={next}
              />
            </View>
          </View>
        </DismissKeyboard>
      </SafeAreaView>
    </Background>
  );
}

function ChatScreen({
  messages,
  input,
  onChangeInput,
  onSend,
  busy,
  readinessScore,
  onKeyboardVisibilityChange
}: {
  messages: ChatHistoryMessage[];
  input: string;
  onChangeInput: (value: string) => void;
  onSend: () => void;
  busy: boolean;
  readinessScore: number;
  onKeyboardVisibilityChange?: (visible: boolean) => void;
}) {
  const composerLineHeight = 22;
  const composerVisibleLines = 4;
  const composerHeight = composerLineHeight * composerVisibleLines + 16;
  const scrollRef = useRef<ScrollView | null>(null);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 40);
    return () => clearTimeout(timer);
  }, [messages, busy]);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSubscription = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    onKeyboardVisibilityChange?.(isKeyboardVisible);

    return () => {
      onKeyboardVisibilityChange?.(false);
    };
  }, [isKeyboardVisible, onKeyboardVisibilityChange]);

  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.select({ ios: "padding", android: "height" })}
          keyboardVerticalOffset={Platform.select({ ios: 12, android: 28 })}
        >
          <View style={[styles.pagePad, isKeyboardVisible ? localStyles.chatPagePadKeyboardVisible : null]}>
            <View style={styles.panelHeader}>
              <View style={styles.panelBadge}>
                <Text style={styles.panelBadgeText}>M</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.panelTitle}>Mint Chat</Text>
                <Text style={styles.panelSubtitle}>Readiness {readinessScore}%</Text>
              </View>
            </View>
            <ScrollView
              ref={scrollRef}
              style={[styles.fill, { marginTop: 14 }]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            >
                {messages.map((message) => {
                  const isUser = message.role === "user";

                  return (
                    <View key={message.id} style={[styles.messageRow, isUser ? styles.messageRowUser : null]}>
                      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAi]}>
                        <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : null]}>{message.content}</Text>
                        <Text style={[styles.bubbleTime, isUser ? styles.bubbleTimeUser : null]}>
                          {new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </Text>
                      </View>
                    </View>
                  );
                })}
                {busy ? (
                  <View style={styles.typingBubble}>
                    <ActivityIndicator size="small" color={COLORS.slate400} />
                    <Text style={styles.typingText}>Mint is thinking...</Text>
                  </View>
                ) : null}
            </ScrollView>
            <View style={[styles.inputBar, isKeyboardVisible ? localStyles.chatInputBarRaised : null]}>
              <TextInput
                value={input}
                onChangeText={onChangeInput}
                placeholder="Chat with Mint."
                placeholderTextColor={COLORS.slate400}
                style={[
                  styles.input,
                  localStyles.chatComposerInput,
                  {
                    minHeight: composerHeight,
                    height: composerHeight
                  }
                ]}
                multiline
                numberOfLines={composerVisibleLines}
                scrollEnabled
                textAlignVertical="top"
                blurOnSubmit={false}
              />
              <Pressable style={styles.sendButton} onPress={onSend} disabled={busy}>
                <Text style={styles.sendButtonText}>{">"}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Background>
  );
}

function MatchesScreen({
  matches,
  selectedMatchId,
  onSelectMatch,
  onBackToList,
  onRefresh,
  onApprove,
  onDisapprove,
  onUnmatch,
  loading
}: {
  matches: MatchListItem[];
  selectedMatchId: string | null;
  onSelectMatch: (matchId: string) => void;
  onBackToList: () => void;
  onRefresh: () => void;
  onApprove: (targetUserId: string) => void;
  onDisapprove: (targetUserId: string) => void;
  onUnmatch: (targetUserId: string) => void;
  loading: boolean;
}) {
  const selected = matches.find((match) => match.matchId === selectedMatchId) || null;

  if (selected) {
    const preview = selected.kind === "mutual" ? selected.data.preview : selected.data;
    const matchProfile =
      (selected.kind === "mutual" ? selected.data.sharedDetails.profile : preview.profile) || {};
    const matchSummary = normalizeProfileNarration(
      preview.profileSummary ||
        getStringValue(matchProfile, "bioSummary") ||
        getStringValue(matchProfile, "lifestyleSummary") ||
        "No profile summary is available yet for this match."
    );
    const quickFacts = buildMatchQuickFacts(matchProfile);
    const { detailSections, interests, valueTags } = buildLearnedProfileDetails(matchProfile, {
      includeDatingSection: false
    });
    const detailParagraphSections = detailSections
      .map((section) => ({
        title: section.title,
        body: buildParagraphText(section.lines)
      }))
      .filter((section) => section.body);
    const quickFactsParagraph = buildParagraphText(
      quickFacts.map((fact) => `${fact.label}: ${fact.value}`)
    );
    const interestsParagraph = interests.length
      ? ensureSentence(`Hobbies and interests: ${interests.join(", ")}`)
      : "More details will appear as this profile fills in.";
    const valueTagsParagraph = valueTags.length
      ? ensureSentence(`Values and traits: ${valueTags.join(", ")}`)
      : "";
    const imageUrl = preview.profilePhotoUrl || DEFAULT_PROFILE_IMAGE;

    return (
      <Background>
        <SafeAreaView style={styles.safe}>
          <View style={styles.hero}>
            <ExpoImage
              source={{ uri: imageUrl }}
              style={styles.heroImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={100}
            />
            <View style={styles.heroDark} />
            <Pressable style={styles.heroClose} onPress={onBackToList}>
              <Text style={styles.heroCloseText}>x</Text>
            </Pressable>
            <View style={styles.heroText}>
              <Text style={styles.heroTitle}>
                {preview.displayName || "Match"}
                {preview.age ? `, ${preview.age}` : ""}
              </Text>
              <Text style={styles.heroLocationText}>{[preview.city, preview.country].filter(Boolean).join(", ")}</Text>
            </View>
          </View>
          <ScrollView style={styles.detailBody} contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
            <View style={localStyles.statusBadgeWrap}>
              <View style={[localStyles.statusBadge, selected.kind === "mutual" ? localStyles.statusBadgeMint : localStyles.statusBadgeSlate]}>
                <Text style={localStyles.statusBadgeText}>
                  {selected.kind === "mutual"
                    ? "Mutual Match"
                    : preview.state === "awaiting_other_user"
                      ? "Waiting for their answer"
                      : "Pending introduction"}
                </Text>
              </View>
            </View>
            <Text style={styles.sectionLabel}>SUMMARY</Text>
            <View style={localStyles.profileSectionCard}>
              <Text style={localStyles.profileSectionText}>{matchSummary}</Text>
            </View>
            {quickFactsParagraph ? (
              <>
                <Text style={styles.sectionLabel}>BEFORE YOU DECIDE</Text>
                <View style={localStyles.profileSectionCard}>
                  <Text style={localStyles.profileSectionText}>{quickFactsParagraph}</Text>
                </View>
              </>
            ) : null}
            {detailParagraphSections.length ? (
              detailParagraphSections.map((section) => (
                <View key={section.title} style={localStyles.profileSectionCard}>
                  <Text style={styles.sectionLabel}>{section.title}</Text>
                  <Text style={localStyles.profileSectionText}>{section.body}</Text>
                </View>
              ))
            ) : null}
            <Text style={styles.sectionLabel}>HOBBIES + INTERESTS</Text>
            <View style={[localStyles.profileSectionCard, localStyles.profileTagBlock]}>
              <Text style={localStyles.profileSectionText}>{interestsParagraph}</Text>
            </View>
            {valueTagsParagraph ? (
              <>
                <Text style={styles.sectionLabel}>VALUES + TRAITS</Text>
                <View style={[localStyles.profileSectionCard, localStyles.profileTagBlock]}>
                  <Text style={localStyles.profileSectionText}>{valueTagsParagraph}</Text>
                </View>
              </>
            ) : null}
            {selected.kind === "mutual" ? (
              <>
                <Text style={styles.sectionLabel}>CONTACT</Text>
                <View style={localStyles.contactCard}>
                  <Text style={localStyles.contactText}>
                    {selected.data.sharedDetails.contact
                      ? `${selected.data.sharedDetails.contact.cca2} ${selected.data.sharedDetails.contact.phoneNumber}`
                      : "No contact details available."}
                  </Text>
                </View>
                <Text style={styles.sectionLabel}>MATCH OPTIONS</Text>
                <View style={localStyles.matchFooterAction}>
                  <Button label="Unmatch" tone="outline" onPress={() => onUnmatch(preview.pairedUserId)} disabled={loading} />
                </View>
              </>
            ) : (
              <View style={styles.actionRow}>
                <Button label="Disapprove" tone="outline" onPress={() => onDisapprove(preview.pairedUserId)} disabled={loading} />
                <Button label="Approve" onPress={() => onApprove(preview.pairedUserId)} disabled={loading} />
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Background>
    );
  }

  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <View style={styles.pagePad}>
          <View style={[styles.panelHeader, { justifyContent: "space-between" }]}>
            <Text style={styles.mintTitle}>MINT</Text>
            <Pressable style={styles.rightBadge} onPress={onRefresh}>
              {loading ? <ActivityIndicator size="small" color={COLORS.mint500} /> : <Text style={styles.rightBadgeText}>M</Text>}
            </Pressable>
          </View>
          <ScrollView style={{ marginTop: 14 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 18 }}>
            {matches.length ? (
              matches.map((match, index) => {
                const preview = match.kind === "mutual" ? match.data.preview : match.data;

                return (
                  <Pressable
                    key={match.matchId}
                    style={[styles.matchCard, index > 0 ? localStyles.matchCardSpacing : null]}
                    onPress={() => onSelectMatch(match.matchId)}
                  >
                    <View style={styles.matchImagePane}>
                      <ExpoImage
                        source={{ uri: preview.profilePhotoUrl || DEFAULT_PROFILE_IMAGE }}
                        style={styles.matchImage}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={100}
                      />
                    </View>
                    <View style={styles.matchBody}>
                      <View style={localStyles.listBadgeRow}>
                        <View style={[localStyles.statusBadge, match.kind === "mutual" ? localStyles.statusBadgeMint : localStyles.statusBadgeSlate]}>
                          <Text style={localStyles.statusBadgeText}>{match.kind === "mutual" ? "Mutual" : "Pending"}</Text>
                        </View>
                      </View>
                      <Text style={styles.matchTitle}>
                        {preview.displayName || "Match"}
                        {preview.age ? `, ${preview.age}` : ""}
                      </Text>
                      <Text style={styles.matchLocation}>{[preview.city, preview.country].filter(Boolean).join(", ")}</Text>
                      <View style={{ marginTop: 12 }}>
                        <Text style={styles.sectionLabel}>SUMMARY</Text>
                        <Text numberOfLines={2} style={styles.sectionText}>
                          {normalizeProfileNarration(preview.profileSummary || "Tap to see the full profile.")}
                        </Text>
                      </View>
                      <Text style={styles.linkText}>View Full Profile {" >"}</Text>
                    </View>
                  </Pressable>
                );
              })
            ) : (
              <View style={localStyles.emptyCard}>
                <Text style={styles.title}>No matches yet</Text>
                <Text style={styles.subtitle}>
                  Keep chatting to improve readiness, upload a photo, and come back here to refresh the matches page.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Background>
  );
}

function formatProfileLine(label: string, value: string) {
  const trimmed = normalizeProfileNarration(value).trim();
  return trimmed ? `${label}: ${trimmed}` : "";
}

function formatProfileListLine(label: string, values: string[]) {
  const cleaned = Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
  return cleaned.length ? `${label}: ${cleaned.join(", ")}` : "";
}

function ensureSentence(value: string) {
  const trimmed = normalizeProfileNarration(value).trim();

  if (!trimmed) {
    return "";
  }

  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function buildParagraphText(lines: string[]) {
  return lines.map((line) => ensureSentence(line)).filter(Boolean).join(" ");
}

function normalizeProfileNarration(value: string) {
  return value
    .replace(/\b(\d{1,2}-year-old [^.,;!?]*?) man\b/gi, "$1 guy")
    .replace(/\b(\d{1,2}-year-old [^.,;!?]*?) woman\b/gi, "$1 girl")
    .replace(/\blooking for a woman\b/gi, "looking for a girl")
    .replace(/\blooking for a man\b/gi, "looking for a guy")
    .replace(/\bseeking a serious relationship with a woman\b/gi, "seeking a serious relationship with a girl")
    .replace(/\bseeking a serious relationship with a man\b/gi, "seeking a serious relationship with a guy")
    .replace(/\bwith a woman who\b/gi, "with a girl who")
    .replace(/\bwith a man who\b/gi, "with a guy who");
}

function getUniqueTags(...groups: unknown[][]) {
  return Array.from(
    new Set(
      groups
        .flat()
        .map((value) => String(value).trim())
        .filter(Boolean)
    )
  );
}

function buildMatchQuickFacts(profile: Record<string, unknown>) {
  const faithAndValues = [
    getStringValue(profile, "faithOrCulture"),
    getStringValue(profile, "religiousLevel"),
    getStringValue(profile, "spiritualityImportance")
  ]
    .filter(Boolean)
    .join(" | ");
  const jewishValues = getStringArray(profile.jewishValues).slice(0, 3).join(", ");
  const religiousValues = [faithAndValues, jewishValues].filter(Boolean).join(" | ");

  return [
    {
      label: "Doing in life",
      value: normalizeProfileNarration(
        getStringValue(profile, "currentFocus") || getStringValue(profile, "lifestyleSummary")
      )
    },
    {
      label: "Religious values",
      value: normalizeProfileNarration(religiousValues)
    },
    {
      label: "Relationship goal",
      value: normalizeProfileNarration(getStringValue(profile, "relationshipGoal"))
    },
    {
      label: "Ideal date",
      value: normalizeProfileNarration(getStringValue(profile, "idealDate"))
    },
    {
      label: "Learning background",
      value: normalizeProfileNarration(
        getStringValue(profile, "jewishLearningInstitution") ||
          getStringValue(profile, "jewishLearningFramework") ||
          getStringValue(profile, "jewishLearningHighlights")
      )
    },
    {
      label: "Service background",
      value: normalizeProfileNarration(
        getStringValue(profile, "israelServiceType") ||
          getStringValue(profile, "israelServiceImpact") ||
          getStringValue(profile, "partnerServicePreference")
      )
    }
  ].filter((fact) => fact.value);
}

function buildLearnedProfileDetails(
  profile: Record<string, unknown>,
  options: { includeDatingSection?: boolean } = {}
) {
  const includeDatingSection = options.includeDatingSection ?? true;
  const lifeDetails = [
    formatProfileLine("What they are doing right now", getStringValue(profile, "currentFocus")),
    formatProfileLine("Education", getStringValue(profile, "educationLevel")),
    formatProfileListLine("Career fields", getStringArray(profile.careerFields)),
    formatProfileLine("Future vision", getStringValue(profile, "futureVision")),
    formatProfileListLine("Languages", getStringArray(profile.languagesSpoken)),
    formatProfileListLine("Languages at home", getStringArray(profile.homeLanguages))
  ].filter(Boolean);
  const judaismDetails = [
    formatProfileLine("Judaism", getStringValue(profile, "faithOrCulture")),
    formatProfileLine("Religious level", getStringValue(profile, "religiousLevel")),
    formatProfileLine("Spiritual importance", getStringValue(profile, "spiritualityImportance")),
    formatProfileListLine("Jewish values", getStringArray(profile.jewishValues)),
    formatProfileLine("Learning framework", getStringValue(profile, "jewishLearningFramework")),
    formatProfileLine("Learning institution", getStringValue(profile, "jewishLearningInstitution")),
    formatProfileLine("Learning duration", getStringValue(profile, "jewishLearningDuration")),
    formatProfileLine("Learning highlights", getStringValue(profile, "jewishLearningHighlights")),
    formatProfileListLine("Learning mentors", getStringArray(profile.jewishLearningMentors))
  ].filter(Boolean);
  const backgroundDetails = [
    formatProfileLine("Army or service", getStringValue(profile, "israelServiceType")),
    formatProfileLine("Service location", getStringValue(profile, "israelServiceLocation")),
    formatProfileLine("Service impact", getStringValue(profile, "israelServiceImpact")),
    formatProfileLine("Israel", getStringValue(profile, "aliyahStatus")),
    formatProfileLine("Israel life stage", getStringValue(profile, "aliyahYearOrLifeStage"))
  ].filter(Boolean);
  const datingDetails = [
    formatProfileLine("Ideal date", getStringValue(profile, "idealDate")),
    formatProfileLine("Relationship goal", getStringValue(profile, "relationshipGoal")),
    formatProfileLine("Communication style", getStringValue(profile, "communicationStyle")),
    formatProfileLine("Affection style", getStringValue(profile, "affectionStyle")),
    formatProfileLine("Career preference in a partner", getStringValue(profile, "partnerCareerPreference")),
    formatProfileListLine(
      "Preferred partner career fields",
      getStringArray(profile.partnerCareerFieldPreferences)
    ),
    formatProfileLine("Friends would describe them as", getStringValue(profile, "friendDescription"))
  ].filter(Boolean);

  return {
    detailSections: [
      { title: "LIFE RIGHT NOW", lines: lifeDetails },
      { title: "JUDAISM + LEARNING", lines: judaismDetails },
      { title: "BACKGROUND + SERVICE", lines: backgroundDetails },
      ...(includeDatingSection ? [{ title: "DATING STYLE", lines: datingDetails }] : [])
    ].filter((section) => section.lines.length),
    interests: getUniqueTags(getStringArray(profile.interests)).slice(0, 16),
    valueTags: getUniqueTags(
      getStringArray(profile.values),
      getStringArray(profile.jewishValues),
      getStringArray(profile.personalityTraits),
      getStringArray(profile.partnerTraits)
    ).slice(0, 12)
  };
}

function ProfileScreen({
  profile,
  profileSummary,
  onboarding,
  uploading,
  onUploadPhoto,
  onLogout
}: {
  profile: Record<string, unknown>;
  profileSummary: string | null;
  onboarding: OnboardingState;
  uploading: boolean;
  onUploadPhoto: () => void;
  onLogout: () => void;
}) {
  const name = getStringValue(profile, "displayName") || "Alex";
  const city = [getStringValue(profile, "city"), getStringValue(profile, "country")]
    .filter(Boolean)
    .join(", ") || "Unknown location";
  const age =
    getStringValue(profile, "age") ||
    (calculateAge(getStringValue(profile, "dateOfBirth"))?.toString() || "25");
  const about = normalizeProfileNarration(
    profileSummary ||
      getStringValue(profile, "bioSummary") ||
      getStringValue(profile, "lifestyleSummary") ||
      getStringValue(profile, "currentFocus") ||
      "Keep chatting with Mint and your profile summary will become richer here."
  );
  const { detailSections, interests, valueTags } = buildLearnedProfileDetails(profile);
  const photoUrl = getStringValue(profile, "profilePhotoUrl") || DEFAULT_PROFILE_IMAGE;

  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <ScrollView style={styles.fill} showsVerticalScrollIndicator={false}>
          <View style={styles.profileHero}>
            <ExpoImage
              key={photoUrl}
              source={{ uri: photoUrl }}
              style={styles.heroImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={100}
            />
            <View style={styles.profileShade} />
            <Pressable style={styles.camera} onPress={onUploadPhoto} disabled={uploading}>
              {uploading ? <ActivityIndicator size="small" color={COLORS.mint600} /> : <Text style={styles.cameraText}>PHOTO</Text>}
            </Pressable>
          </View>
          <View style={styles.profileCard}>
            <View style={styles.topRow}>
              <View style={styles.profileHeaderBlock}>
                <Text style={styles.profileName}>
                  {name}, {age}
                </Text>
                <View style={[styles.readiness, styles.profileReadinessUnderName]}>
                  <Text style={styles.readinessText}>{onboarding.readinessScore}% Ready</Text>
                </View>
                <Text style={styles.profileLocation}>{city}</Text>
              </View>
            </View>
            <Text style={styles.sectionLabel}>MINT'S NOTES</Text>
            <View style={localStyles.profileSectionCard}>
              <Text style={localStyles.profileSectionText}>{about}</Text>
            </View>
            {detailSections.length ? (
              detailSections.map((section) => (
                <View key={section.title} style={localStyles.profileSectionCard}>
                  <Text style={styles.sectionLabel}>{section.title}</Text>
                  {section.lines.map((line) => (
                    <Text key={line} style={localStyles.profileDetailRow}>
                      - {line}
                    </Text>
                  ))}
                </View>
              ))
            ) : (
              <View style={localStyles.profileSectionCard}>
                <Text style={localStyles.profileMutedText}>
                  Keep chatting with Mint and this profile will fill in with richer details about life direction, Judaism,
                  education, service background, and personality.
                </Text>
              </View>
            )}
            <Text style={styles.sectionLabel}>HOBBIES + INTERESTS</Text>
            <View style={[styles.previewTags, localStyles.profileTagBlock]}>
              {(interests.length ? interests : ["Add more details in chat"]).map((interest) => (
                <View key={interest} style={styles.previewTag}>
                  <Text style={styles.previewTagText}>{interest}</Text>
                </View>
              ))}
            </View>
            {valueTags.length ? (
              <>
                <Text style={styles.sectionLabel}>TRAITS + VALUES</Text>
                <View style={[styles.previewTags, localStyles.profileTagBlock]}>
                  {valueTags.map((tag) => (
                    <View key={tag} style={styles.previewTag}>
                      <Text style={styles.previewTagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
            <View style={{ gap: 12 }}>
              <Pressable style={styles.logoutRow} onPress={onLogout}>
                <Text style={styles.logoutText}>Logout</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Background>
  );
}

function AboutScreen({
  onOpenTerms,
  onOpenPrivacy
}: {
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
}) {
  async function handleOpenFeedbackForm() {
    try {
      await Linking.openURL(FEEDBACK_FORM_URL);
    } catch {}
  }

  const aboutSections = [
    {
      title: "WHAT MINT DOES",
      body:
        "Mint is a relationship-focused dating app built to understand people more deeply before pushing them into matches. The goal is to learn who you are, what kind of life you want, and what kind of person would actually fit that life."
    },
    {
      title: "HOW IT WORKS",
      body:
        "You sign up, complete onboarding, and chat with Mint so the app can learn about your values, goals, religious background, lifestyle, personality, and preferences. Once your profile is strong enough and you add a clear photo, Mint can start showing you potential matches."
    },
    {
      title: "HOW MATCHES WORK",
      body:
        "Potential matches are shown as introductions first. You can review their profile and choose whether to approve or disapprove. Contact details are only unlocked if both people approve the match, so nobody is pushed into a connection they did not choose."
    },
    {
      title: "WHY FEEDBACK MATTERS",
      body:
        "If you disapprove a match or unmatch later, Mint asks for a reason. That feedback helps the AI understand your preferences better over time so future matches can improve instead of repeating the same mistakes."
    },
    {
      title: "WHAT MINT LEARNS",
      body:
        "Mint focuses on details that actually matter for long-term compatibility, like what you are doing in life, your relationship goals, religious values, background, communication style, hobbies, and the qualities you want in a partner."
    }
  ];
  const highlightPoints = [
    "One-question-at-a-time onboarding and chat",
    "Mutual approval before details are shared",
    "Reasons for disapprovals help improve future matches"
  ];

  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <View style={styles.pagePad}>
          <View style={styles.panelHeader}>
            <View style={styles.panelBadge}>
              <Text style={styles.panelBadgeText}>AB</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.panelTitle}>About Mint</Text>
              <Text style={styles.panelSubtitle}>How the app works and what it is for</Text>
            </View>
          </View>
          <ScrollView
            style={{ marginTop: 14 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 18 }}
          >
            <View style={localStyles.aboutHeroCard}>
              <Text style={localStyles.aboutHeroTitle}>Dating with more context and more intention</Text>
              <Text style={localStyles.aboutHeroBody}>
                Mint is designed to slow dating down just enough to make better matches. Instead of relying on a few
                photos and a short bio, the app builds a fuller picture of each person before asking both sides whether
                they want to connect.
              </Text>
            </View>
            <Text style={styles.sectionLabel}>AT A GLANCE</Text>
            <View style={localStyles.aboutHighlightsCard}>
              {highlightPoints.map((point) => (
                <Text key={point} style={localStyles.aboutHighlightText}>
                  - {point}
                </Text>
              ))}
            </View>
            {aboutSections.map((section) => (
              <View key={section.title} style={localStyles.aboutSectionCard}>
                <Text style={styles.sectionLabel}>{section.title}</Text>
                <Text style={localStyles.aboutSectionBody}>{section.body}</Text>
              </View>
            ))}
            <View style={localStyles.aboutFeedbackCard}>
              <Text style={styles.sectionLabel}>TERMS + CONDITIONS</Text>
              <Text style={localStyles.aboutSectionBody}>
                Read the rules, responsibilities, and service limits that apply when you use Mint.
              </Text>
              <Pressable style={localStyles.aboutFeedbackButton} onPress={onOpenTerms}>
                <Text style={localStyles.aboutFeedbackButtonText}>See terms and conditions</Text>
              </Pressable>
              <Text style={localStyles.aboutFeedbackCaption}>This opens the in-app terms page.</Text>
            </View>
            <View style={localStyles.aboutFeedbackCard}>
              <Text style={styles.sectionLabel}>PRIVACY POLICY</Text>
              <Text style={localStyles.aboutSectionBody}>
                Read how Mint collects, uses, stores, and shares account, profile, chat, and matching data.
              </Text>
              <Pressable style={localStyles.aboutFeedbackButton} onPress={onOpenPrivacy}>
                <Text style={localStyles.aboutFeedbackButtonText}>See privacy policy</Text>
              </Pressable>
              <Text style={localStyles.aboutFeedbackCaption}>This opens the in-app privacy page.</Text>
            </View>
            <View style={localStyles.aboutFeedbackCard}>
              <Text style={styles.sectionLabel}>USER FEEDBACK</Text>
              <Text style={localStyles.aboutSectionBody}>
                We would love to hear your feedback about the experience, any bugs you notice, or ideas for improving
                Mint. You can send it through the form below.
              </Text>
              <Pressable style={localStyles.aboutFeedbackButton} onPress={handleOpenFeedbackForm}>
                <Text style={localStyles.aboutFeedbackButtonText}>Open feedback form</Text>
              </Pressable>
              <Text style={localStyles.aboutFeedbackCaption}>This opens a Google Form in your browser.</Text>
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Background>
  );
}

function TermsScreen({ onBack }: { onBack: () => void }) {
  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <View style={styles.pagePad}>
          <View style={localStyles.termsHeaderRow}>
            <Pressable style={[styles.backButton, localStyles.termsBackButton]} onPress={onBack}>
              <Text style={styles.backButtonText}>{"<"}</Text>
            </Pressable>
            <View style={[styles.panelHeader, localStyles.termsHeaderPanel]}>
              <View style={styles.panelBadge}>
                <Text style={styles.panelBadgeText}>TC</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.panelTitle}>Terms and Conditions</Text>
                <Text style={styles.panelSubtitle}>Last updated {TERMS_LAST_UPDATED}</Text>
              </View>
            </View>
          </View>
          <ScrollView
            style={{ marginTop: 14 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 18 }}
          >
            <View style={localStyles.termsIntroCard}>
              <Text style={localStyles.termsIntroTitle}>Using Mint means playing by clear rules.</Text>
              <Text style={localStyles.aboutSectionBody}>
                These Terms and Conditions explain the core expectations for using Mint Dating, including account
                eligibility, acceptable behavior, AI-assisted features, safety expectations, and the limits of the
                service.
              </Text>
            </View>
            {TERMS_SECTIONS.map((section) => (
              <View key={section.title} style={localStyles.aboutSectionCard}>
                <Text style={styles.sectionLabel}>{section.title}</Text>
                <Text style={localStyles.aboutSectionBody}>{section.body}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Background>
  );
}

function PrivacyScreen({ onBack }: { onBack: () => void }) {
  return (
    <Background>
      <SafeAreaView style={styles.safe}>
        <View style={styles.pagePad}>
          <View style={localStyles.termsHeaderRow}>
            <Pressable style={[styles.backButton, localStyles.termsBackButton]} onPress={onBack}>
              <Text style={styles.backButtonText}>{"<"}</Text>
            </Pressable>
            <View style={[styles.panelHeader, localStyles.termsHeaderPanel]}>
              <View style={styles.panelBadge}>
                <Text style={styles.panelBadgeText}>PP</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.panelTitle}>Privacy Policy</Text>
                <Text style={styles.panelSubtitle}>Last updated {PRIVACY_LAST_UPDATED}</Text>
              </View>
            </View>
          </View>
          <ScrollView
            style={{ marginTop: 14 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 18 }}
          >
            <View style={localStyles.termsIntroCard}>
              <Text style={localStyles.termsIntroTitle}>Privacy should be readable, not hidden.</Text>
              <Text style={localStyles.aboutSectionBody}>
                This page explains what Mint collects, how it supports matching and messaging, where AI-assisted
                features fit in, and the main ways information may be shared, retained, and protected.
              </Text>
            </View>
            {PRIVACY_SECTIONS.map((section) => (
              <View key={section.title} style={localStyles.aboutSectionCard}>
                <Text style={styles.sectionLabel}>{section.title}</Text>
                <Text style={localStyles.aboutSectionBody}>{section.body}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Background>
  );
}

function BottomNav({
  activeScreen,
  onSelect
}: {
  activeScreen: Screen;
  onSelect: (screen: Screen) => void;
}) {
  const items: Array<{ key: Screen; label: string; badge: string }> = [
    { key: "chat", label: "Chat", badge: "MC" },
    { key: "matches", label: "Matches", badge: "MM" },
    { key: "profile", label: "Profile", badge: "ME" },
    { key: "about", label: "About", badge: "AB" }
  ];

  return (
    <View style={styles.bottomNav}>
      {items.map((item) => {
        const active = activeScreen === item.key;

        return (
          <Pressable key={item.key} style={styles.navItem} onPress={() => onSelect(item.key)}>
            <View style={[styles.navBadge, active ? styles.navBadgeActive : null]}>
              {item.key === "chat" ? (
                <Ionicons
                  name="chatbubble-outline"
                  size={18}
                  color={active ? COLORS.mint600 : COLORS.slate500}
                />
              ) : item.key === "matches" ? (
                <MaterialCommunityIcons
                  name="cards-playing-heart-multiple-outline"
                  size={18}
                  color={active ? COLORS.mint600 : COLORS.slate500}
                />
              ) : item.key === "profile" ? (
                <MaterialIcons
                  name="person"
                  size={18}
                  color={active ? COLORS.mint600 : COLORS.slate500}
                />
              ) : item.key === "about" ? (
                <MaterialIcons
                  name="info-outline"
                  size={18}
                  color={active ? COLORS.mint600 : COLORS.slate500}
                />
              ) : (
                <Text style={[styles.navBadgeText, active ? styles.navBadgeTextActive : null]}>{item.badge}</Text>
              )}
            </View>
            <Text style={[styles.navLabel, active ? styles.navLabelActive : null]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Frontend3App() {
  const [isRestoring, setIsRestoring] = useState(true);
  const [screen, setScreen] = useState<Screen>("welcome");
  const [termsReturnScreen, setTermsReturnScreen] = useState<Exclude<Screen, "terms">>("about");
  const [privacyReturnScreen, setPrivacyReturnScreen] = useState<Exclude<Screen, "privacy">>("about");
  const [isChatKeyboardVisible, setIsChatKeyboardVisible] = useState(false);
  const [initialAuthMode, setInitialAuthMode] = useState<AuthMode>("login");
  const [backendUrl, setBackendUrl] = useState(DEFAULT_BACKEND_URL);
  const [authState, setAuthState] = useState<AuthState | null>(null);
  const [questions, setQuestions] = useState<OnboardingQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [profile, setProfile] = useState<Record<string, unknown>>({});
  const [profilePhoto, setProfilePhoto] = useState<{
    photoUrl: string;
    fileName: string | null;
    mimeType: string | null;
    size: number | null;
    uploadedAt: string;
  } | null>(null);
  const [profileSummary, setProfileSummary] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState<OnboardingState>(EMPTY_ONBOARDING);
  const [messages, setMessages] = useState<ChatHistoryMessage[]>(createInitialMessages());
  const [messageInput, setMessageInput] = useState("");
  const [matchesPage, setMatchesPage] = useState<MatchesPageResponse>(EMPTY_MATCHES);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [busyState, setBusyState] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [disapprovalRequest, setDisapprovalRequest] = useState<{
    targetUserId: string;
    mode: "disapprove" | "unmatch";
  } | null>(null);
  const [disapprovalReason, setDisapprovalReason] = useState("");
  const sessionSyncTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      try {
        const saved = await loadSession();

        if (!saved || cancelled) {
          return;
        }

        const restoredBackendUrl = resolveBackendUrl(saved.backendUrl);
        let restoredRemoteSession = null;

        try {
          const [questionsResponse, remoteSessionResponse] = await Promise.all([
            getOnboardingQuestions(restoredBackendUrl),
            getStoredUserSession(restoredBackendUrl, {
              userId: saved.userId
            })
          ]);

          if (cancelled) {
            return;
          }

          restoredRemoteSession = remoteSessionResponse.session;
          setQuestions(questionsResponse.questions || []);
        } catch (nextError) {
          if (!cancelled) {
            try {
              const response = await getOnboardingQuestions(restoredBackendUrl);

              if (!cancelled) {
                setQuestions(response.questions || []);
              }
            } catch (questionError) {
              if (!cancelled) {
                setError(toErrorMessage(questionError));
              }
            }

            if (!cancelled) {
              setError((current) => current || toErrorMessage(nextError));
            }
          }
        }

        const restoredSession = restoredRemoteSession || saved;
        const restoredPhoneNumber =
          restoredRemoteSession?.auth?.phoneNumber || saved.phoneNumber || null;
        const restoredCca2 = restoredRemoteSession?.auth?.cca2 || saved.cca2 || null;
        const restoredSessionToken =
          restoredRemoteSession?.auth?.sessionToken || saved.sessionToken || null;
        const restoredSessionExpiresAt =
          restoredRemoteSession?.auth?.sessionExpiresAt || saved.sessionExpiresAt || null;

        if (!restoredPhoneNumber || !restoredCca2 || !restoredSessionToken || !restoredSessionExpiresAt) {
          await clearSession();

          if (!cancelled) {
            setError("We couldn't restore your saved sign-in session. Please log in again.");
          }

          return;
        }

        setBackendUrl(restoredBackendUrl);
        setAuthState({
          userId: saved.userId,
          email: restoredRemoteSession?.auth?.email || saved.email || null,
          phoneNumber: restoredPhoneNumber,
          cca2: restoredCca2,
          sessionToken: restoredSessionToken,
          sessionExpiresAt: restoredSessionExpiresAt
        });
        setAnswers(restoredSession.onboardingAnswers || {});
        setProfile(restoredSession.profile || {});
        setProfilePhoto(restoredSession.photo || null);
        setProfileSummary(restoredSession.profileSummary || null);
        setOnboarding(restoredSession.onboarding || EMPTY_ONBOARDING);
        setMessages(migrateInitialMessages(restoredSession.messages));
        setScreen("chat");
        setNotice("Restored your previous session.");
      } finally {
        if (!cancelled) {
          setIsRestoring(false);
        }
      }
    }

    restore();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!notice) {
      return;
    }

    const timeout = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timeout);
  }, [notice]);

  const seededProfile = useMemo(() => buildProfileFromAnswers(questions, answers), [questions, answers]);
  const currentProfile = useMemo(() => ({ ...profile, ...seededProfile }), [profile, seededProfile]);
  const matchItems = useMemo<MatchListItem[]>(
    () => [
      ...matchesPage.pendingMatches.map((entry) => ({ kind: "pending" as const, matchId: entry.matchId, data: entry })),
      ...matchesPage.mutualMatches.map((entry) => ({ kind: "mutual" as const, matchId: entry.matchId, data: entry }))
    ],
    [matchesPage]
  );

  function openTerms(returnScreen: Exclude<Screen, "terms">) {
    animate();
    setTermsReturnScreen(returnScreen);
    setScreen("terms");
    setError(null);
    setIsChatKeyboardVisible(false);
  }

  function openPrivacy(returnScreen: Exclude<Screen, "privacy">) {
    animate();
    setPrivacyReturnScreen(returnScreen);
    setScreen("privacy");
    setError(null);
    setIsChatKeyboardVisible(false);
  }

  useEffect(() => {
    if (!authState) {
      return;
    }

    saveSession({
      backendUrl: resolveBackendUrl(backendUrl),
      userId: authState.userId
    }).catch(() => {});
  }, [answers, authState, backendUrl, currentProfile, messages, onboarding, profilePhoto, profileSummary]);

  useEffect(() => {
    if (!authState || !backendUrl.trim()) {
      return;
    }

    if (sessionSyncTimeoutRef.current) {
      clearTimeout(sessionSyncTimeoutRef.current);
    }

    sessionSyncTimeoutRef.current = setTimeout(() => {
      syncUserSession(backendUrl, {
        userId: authState.userId,
        auth: {
          email: authState.email,
          phoneNumber: authState.phoneNumber,
          cca2: authState.cca2,
          sessionToken: authState.sessionToken,
          sessionExpiresAt: authState.sessionExpiresAt
        },
        onboardingAnswers: answers,
        profile: currentProfile,
        profileSummary,
        onboarding,
        messages,
        photo: profilePhoto
      }).catch(() => {});
    }, 400);

    return () => {
      if (sessionSyncTimeoutRef.current) {
        clearTimeout(sessionSyncTimeoutRef.current);
        sessionSyncTimeoutRef.current = null;
      }
    };
  }, [answers, authState, backendUrl, currentProfile, messages, onboarding, profilePhoto, profileSummary]);

  useEffect(() => {
    if (screen !== "matches" || !authState || !backendUrl) {
      return;
    }

    refreshMatches();
  }, [screen, authState?.userId, backendUrl]);

  async function refreshMatches(showBusy = true) {
    if (!authState || !backendUrl.trim()) {
      return;
    }

    try {
      setError(null);

      if (showBusy) {
        setBusyState("matches");
      }

      await syncMatchProfile(backendUrl, {
        userId: authState.userId,
        profile: currentProfile,
        profileSummary
      });

      const response = await getMatchesPage(backendUrl, {
        userId: authState.userId,
        limit: 8
      });

      setMatchesPage(response);

      if (
        selectedMatchId &&
        !response.pendingMatches.some((entry) => entry.matchId === selectedMatchId) &&
        !response.mutualMatches.some((entry) => entry.matchId === selectedMatchId)
      ) {
        setSelectedMatchId(null);
      }
    } catch (nextError) {
      setMatchesPage(EMPTY_MATCHES);
      setSelectedMatchId(null);
      setError(toErrorMessage(nextError));
    } finally {
      if (showBusy) {
        setBusyState(null);
      }
    }
  }

  async function handleAuthSubmit(payload: {
    mode: AuthMode;
    backendUrl: string;
    email: string;
    cca2: string;
    phoneNumber: string;
    password: string;
  }) {
    const trimmedBackendUrl = resolveBackendUrl(payload.backendUrl);
    const trimmedEmail = payload.email.trim().toLowerCase();
    const trimmedPhoneNumber = payload.phoneNumber.trim();
    const normalizedCca2 = payload.cca2.trim().toUpperCase();

    if (!trimmedBackendUrl) {
      setError("The app is not configured correctly. Please try again later.");
      return;
    }

    if (!/^[A-Z]{2}$/.test(normalizedCca2)) {
      setError("CCA2 must be a valid 2-letter country code.");
      return;
    }

    if (
      payload.mode === "signup" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      setError("Enter a valid email address to create your account.");
      return;
    }

    if (!trimmedPhoneNumber || payload.password.length < 8) {
      setError("Enter phone number, country code, and a password with at least 8 characters.");
      return;
    }

    try {
      setError(null);
      setBusyState("auth");

      const authResponse =
        payload.mode === "login"
          ? await loginWithPassword(trimmedBackendUrl, {
              phoneNumber: trimmedPhoneNumber,
              cca2: normalizedCca2,
              password: payload.password
            })
          : await signupWithPassword(trimmedBackendUrl, {
              email: trimmedEmail,
              phoneNumber: trimmedPhoneNumber,
              cca2: normalizedCca2,
              password: payload.password
          });

      const questionsResponse = await getOnboardingQuestions(trimmedBackendUrl);
      let storedSession = null;
      let storedSnapshot = null;

      if (payload.mode === "login") {
        try {
          const storedSessionResponse = await getStoredUserSession(trimmedBackendUrl, {
            userId: authResponse.user.userId
          });
          storedSession = storedSessionResponse.session;
        } catch {
          storedSession = null;
        }

        if (!storedSession) {
          try {
            const storedProfileResponse = await getStoredProfileSnapshot(trimmedBackendUrl, {
              userId: authResponse.user.userId
            });
            storedSnapshot = storedProfileResponse.snapshot;
          } catch {
            storedSnapshot = null;
          }
        }
      }

      const saved = await loadSession();
      const restored = saved?.userId === authResponse.user.userId ? saved : null;
      const nextMessages = migrateInitialMessages(storedSession?.messages || restored?.messages);
      const nextAnswers = storedSession?.onboardingAnswers || restored?.onboardingAnswers || {};
      const nextProfile = storedSession?.profile || storedSnapshot?.profile || restored?.profile || {};
      const nextPhoto = storedSession?.photo || restored?.photo || null;
      const nextProfileSummary =
        storedSession?.profileSummary !== undefined
          ? storedSession.profileSummary
          : storedSnapshot?.profileSummary !== undefined
          ? storedSnapshot.profileSummary
          : (restored?.profileSummary ?? null);
      const nextOnboarding =
        storedSession?.onboarding || storedSnapshot?.onboarding || restored?.onboarding || EMPTY_ONBOARDING;

      setBackendUrl(trimmedBackendUrl);
      setQuestions(questionsResponse.questions);
      setAuthState({
        userId: authResponse.user.userId,
        email: authResponse.user.email,
        phoneNumber: authResponse.user.phoneNumber,
        cca2: authResponse.user.cca2,
        sessionToken: authResponse.session.token,
        sessionExpiresAt: authResponse.session.expiresAt
      });
      setAnswers(nextAnswers);
      setProfile(nextProfile);
      setProfilePhoto(nextPhoto);
      setProfileSummary(nextProfileSummary);
      setOnboarding(nextOnboarding);
      setMessages(nextMessages);
      setMatchesPage(EMPTY_MATCHES);
      setSelectedMatchId(null);
      setScreen(payload.mode === "signup" ? "onboarding" : "chat");
      setNotice(
        payload.mode === "signup"
          ? "Account created. Finish onboarding to start using Mint."
          : storedSession || storedSnapshot || restored
            ? "Signed in and restored your profile."
            : "Signed in."
      );
    } catch (nextError) {
      setError(toErrorMessage(nextError));
    } finally {
      setBusyState(null);
    }
  }

  async function handleFinishOnboarding() {
    if (!authState) {
      setError("You need to be signed in first.");
      return;
    }

    try {
      setError(null);
      setBusyState("onboarding");

      const readiness = await getReadinessAssessment(backendUrl, seededProfile, authState.userId);

      setProfile(readiness.mergedProfile || {});
      setOnboarding(readiness.onboarding || EMPTY_ONBOARDING);
      setScreen("chat");
      setNotice("Onboarding saved. Mint is ready to chat.");

      await syncMatchProfile(backendUrl, {
        userId: authState.userId,
        profile: readiness.mergedProfile || seededProfile,
        profileSummary
      }).catch(() => {});
    } catch (nextError) {
      setError(toErrorMessage(nextError));
    } finally {
      setBusyState(null);
    }
  }

  async function handleSendMessage() {
    const trimmed = messageInput.trim();

    if (!trimmed || !backendUrl.trim() || busyState === "chat") {
      return;
    }

    const userMessage: ChatHistoryMessage = {
      id: `${Date.now()}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString()
    };

    const previousMessage = messages[messages.length - 1];
    const nextMessages = [...messages, userMessage];

    setMessages(nextMessages);
    setMessageInput("");
    setError(null);
    setBusyState("chat");

    try {
      const response = await generateChatTurn(backendUrl, {
        userId: authState?.userId || "anonymous-user",
        existingProfile: currentProfile,
        recentMessages: nextMessages.slice(-12).map((message) => ({
          role: message.role,
          content: message.content,
          createdAt: message.createdAt
        })),
        previousMessage: previousMessage
          ? {
              createdAt: previousMessage.createdAt
            }
          : undefined
      });

      const assistantMessage: ChatHistoryMessage = {
        id: `${Date.now()}-assistant`,
        role: "assistant",
        content: response.assistantMessage,
        createdAt: new Date().toISOString()
      };

      setMessages([...nextMessages, assistantMessage]);
      setProfile(response.mergedProfile || {});
      setProfileSummary(response.profileSummary || null);
      setOnboarding(response.onboarding || EMPTY_ONBOARDING);
    } catch (nextError) {
      setMessages(messages);
      setMessageInput(trimmed);
      setError(toErrorMessage(nextError));
    } finally {
      setBusyState(null);
    }
  }

  async function handleUploadPhoto() {
    if (!authState || !backendUrl.trim()) {
      setError("You need to be signed in before uploading a photo.");
      return;
    }

    try {
      setError(null);
      setBusyState("photo");

      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        setError("Photo library permission is required to upload a profile photo.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 1,
        base64: false
      });

      if (result.canceled || !result.assets.length) {
        return;
      }

      const asset = result.assets[0];
      const preparedPhoto = await prepareProfilePhotoForUpload(asset);
      let upload;

      try {
        upload = await uploadProfilePhoto(backendUrl, {
          userId: authState.userId,
          uri: preparedPhoto.uri,
          fileName: preparedPhoto.fileName,
          mimeType: preparedPhoto.mimeType
        });
      } catch (uploadError) {
        if (!shouldRetryProfilePhotoUploadWithBase64(uploadError)) {
          throw uploadError;
        }

        // Some iOS photo replacements fail during multipart parsing, so retry once
        // with the same optimized image encoded as base64.
        upload = await uploadProfilePhoto(backendUrl, {
          userId: authState.userId,
          uri: "",
          fileName: preparedPhoto.fileName,
          mimeType: preparedPhoto.mimeType,
          base64Data: await preparedPhoto.getBase64Data()
        });
      }

      const nextProfile = {
        ...(upload.mergedProfile || currentProfile),
        profilePhotoUrl: upload.photoUrl
      };

      setProfilePhoto({
        photoUrl: upload.photoUrl,
        fileName: upload.fileName,
        mimeType: upload.mimeType,
        size: upload.size,
        uploadedAt: new Date().toISOString()
      });
      setProfile(nextProfile);
      setOnboarding(upload.onboarding || EMPTY_ONBOARDING);
      setNotice("Profile photo uploaded.");
    } catch (nextError) {
      setError(toErrorMessage(nextError));
    } finally {
      setBusyState(null);
    }
  }

  async function handleApproveMatch(targetUserId: string) {
    if (!authState) {
      return;
    }

    try {
      setError(null);
      setBusyState("matchAction");

      const response: MatchDecisionResponse = await respondToMatch(backendUrl, {
        userId: authState.userId,
        targetUserId,
        decision: "approve"
      });

      await refreshMatches(false);

      setNotice(
        response.outcome === "mutual_match"
          ? "It's a mutual match. Contact details are unlocked."
          : "Approved. Waiting for the other person to respond."
      );
    } catch (nextError) {
      setError(toErrorMessage(nextError));
    } finally {
      setBusyState(null);
    }
  }

  async function handleConfirmDisapproval() {
    if (!authState || !disapprovalRequest) {
      return;
    }

    const mode = disapprovalRequest.mode;
    const targetUserId = disapprovalRequest.targetUserId;
    const trimmedReason = disapprovalReason.trim();

    if (!trimmedReason) {
      setError(
        mode === "unmatch"
          ? "Please enter a reason before unmatching."
          : "Please enter a reason before disapproving the match."
      );
      return;
    }

    try {
      setError(null);
      setBusyState("matchAction");

      const response = await respondToMatch(backendUrl, {
        userId: authState.userId,
        targetUserId,
        decision: "disapprove",
        reason: trimmedReason
      });

      setDisapprovalReason("");
      setDisapprovalRequest(null);
      setSelectedMatchId(null);
      await refreshMatches(false);

      if (response.mintFollowUp?.message) {
        setMessages((current) => [...current, createAssistantChatMessage(response.mintFollowUp!.message)]);
        animate();
        setScreen("chat");
        setNotice(
          response.mintFollowUp.kind === "needs_more_detail"
            ? "Mint asked a quick follow-up in chat so it can learn more from that match."
            : "Mint updated your preferences based on that feedback."
        );
      } else {
        setNotice(
          mode === "unmatch"
            ? "You unmatched. Your reason was saved to help improve future matches."
            : "Match removed and your reason was saved to help improve future matches."
        );
      }
    } catch (nextError) {
      setError(toErrorMessage(nextError));
    } finally {
      setBusyState(null);
    }
  }

  async function handleLogout() {
    await clearSession();
    setScreen("welcome");
    setInitialAuthMode("login");
    setBackendUrl(DEFAULT_BACKEND_URL);
    setAuthState(null);
    setQuestions([]);
    setAnswers({});
    setProfile({});
    setProfilePhoto(null);
    setProfileSummary(null);
    setOnboarding(EMPTY_ONBOARDING);
    setMessages(createInitialMessages());
    setMatchesPage(EMPTY_MATCHES);
    setSelectedMatchId(null);
    setMessageInput("");
    setError(null);
    setNotice(null);
    setDisapprovalReason("");
    setDisapprovalRequest(null);
  }

  if (isRestoring) {
    return <LoadingScreen title="Restoring Mint" subtitle="Loading your saved session." />;
  }

  return (
    <View style={styles.root}>
      <StatusBar style={screen === "welcome" ? "light" : "dark"} />
      {screen === "welcome" ? (
        <WelcomeScreen
          onSelect={(mode) => {
            animate();
            setInitialAuthMode(mode);
            setScreen("auth");
            setError(null);
          }}
          onOpenTerms={() => openTerms("welcome")}
          onOpenPrivacy={() => openPrivacy("welcome")}
        />
      ) : null}
      {screen === "auth" ? (
        <AuthScreen
          initialMode={initialAuthMode}
          initialBackendUrl={backendUrl}
          initialCca2={authState?.cca2 || "IL"}
          busy={busyState === "auth"}
          onSubmit={handleAuthSubmit}
          onOpenTerms={() => openTerms("auth")}
        />
      ) : null}
      {screen === "onboarding" ? (
        <OnboardingScreen
          questions={questions}
          answers={answers}
          onChangeAnswer={(questionId, value) =>
            setAnswers((current) => ({
              ...current,
              [questionId]: value
            }))
          }
          onComplete={handleFinishOnboarding}
          busy={busyState === "onboarding"}
        />
      ) : null}
      {screen === "chat" ? (
        <ChatScreen
          messages={messages}
          input={messageInput}
          onChangeInput={setMessageInput}
          onSend={handleSendMessage}
          busy={busyState === "chat"}
          readinessScore={onboarding.readinessScore}
          onKeyboardVisibilityChange={setIsChatKeyboardVisible}
        />
      ) : null}
      {screen === "matches" ? (
        <MatchesScreen
          matches={matchItems}
          selectedMatchId={selectedMatchId}
          onSelectMatch={setSelectedMatchId}
          onBackToList={() => setSelectedMatchId(null)}
          onRefresh={() => refreshMatches()}
          onApprove={handleApproveMatch}
          onDisapprove={(targetUserId) => {
            setDisapprovalReason("");
            setDisapprovalRequest({ targetUserId, mode: "disapprove" });
          }}
          onUnmatch={(targetUserId) => {
            setDisapprovalReason("");
            setDisapprovalRequest({ targetUserId, mode: "unmatch" });
          }}
          loading={busyState === "matches" || busyState === "matchAction"}
        />
      ) : null}
      {screen === "profile" ? (
        <ProfileScreen
          profile={currentProfile}
          profileSummary={profileSummary}
          onboarding={onboarding}
          uploading={busyState === "photo"}
          onUploadPhoto={handleUploadPhoto}
          onLogout={handleLogout}
        />
      ) : null}
      {screen === "about" ? (
        <AboutScreen onOpenTerms={() => openTerms("about")} onOpenPrivacy={() => openPrivacy("about")} />
      ) : null}
      {screen === "terms" ? (
        <TermsScreen
          onBack={() => {
            animate();
            setScreen(termsReturnScreen);
            setError(null);
          }}
        />
      ) : null}
      {screen === "privacy" ? (
        <PrivacyScreen
          onBack={() => {
            animate();
            setScreen(privacyReturnScreen);
            setError(null);
          }}
        />
      ) : null}
      {authState &&
      screen !== "onboarding" &&
      screen !== "welcome" &&
      screen !== "auth" &&
      screen !== "terms" &&
      screen !== "privacy" &&
      !(screen === "chat" && isChatKeyboardVisible) ? (
        <SafeAreaView style={styles.bottomSafe}>
          <BottomNav
            activeScreen={screen}
            onSelect={(nextScreen) => {
              animate();
              setScreen(nextScreen);
              setError(null);
              setIsChatKeyboardVisible(false);
            }}
          />
        </SafeAreaView>
      ) : null}
      {error ? (
        <View style={localStyles.bannerWrap}>
          <Banner message={error} tone="error" onDismiss={() => setError(null)} />
        </View>
      ) : notice ? (
        <View style={localStyles.bannerWrap}>
          <Banner message={notice} tone="info" onDismiss={() => setNotice(null)} />
        </View>
      ) : null}
      <Modal
        visible={Boolean(disapprovalRequest)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setDisapprovalRequest(null);
          setDisapprovalReason("");
        }}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={localStyles.modalBackdrop}>
            <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
              <View style={localStyles.modalCard}>
                <Text style={localStyles.modalTitle}>
                  {disapprovalRequest?.mode === "unmatch" ? "Unmatch" : "Disapprove match"}
                </Text>
                <Text style={localStyles.modalBody}>
                  {disapprovalRequest?.mode === "unmatch"
                    ? "Are you sure you want to unmatch? Give a short reason so the AI can help find better matches in the future."
                    : "Are you sure you want to disapprove? Give a short reason so the AI can help find better matches in the future."}
                </Text>
                <TextInput
                  value={disapprovalReason}
                  onChangeText={setDisapprovalReason}
                  placeholder={
                    disapprovalRequest?.mode === "unmatch"
                      ? "Reason for unmatching"
                      : "Reason for disapproving"
                  }
                  placeholderTextColor={COLORS.slate400}
                  multiline
                  style={localStyles.modalInput}
                />
                <View style={localStyles.modalButtons}>
                  <Button
                    label="Cancel"
                    tone="outline"
                    onPress={() => {
                      setDisapprovalRequest(null);
                      setDisapprovalReason("");
                    }}
                    disabled={busyState === "matchAction"}
                  />
                  <Button
                    label={
                      busyState === "matchAction"
                        ? "Saving..."
                        : disapprovalRequest?.mode === "unmatch"
                          ? "Unmatch"
                          : "Continue"
                    }
                    onPress={handleConfirmDisapproval}
                    disabled={busyState === "matchAction" || !disapprovalReason.trim()}
                  />
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const localStyles = StyleSheet.create({
  disabledButton: {
    opacity: 0.45
  },
  bannerWrap: {
    position: "absolute",
    left: 14,
    right: 14,
    top: 54
  },
  banner: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14
  },
  bannerError: {
    backgroundColor: "#7f1d1d"
  },
  bannerInfo: {
    backgroundColor: COLORS.mint600
  },
  bannerText: {
    color: COLORS.white,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700"
  },
  loadingWrap: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20
  },
  authRow: {
    flexDirection: "row",
    gap: 12
  },
  authTermsNote: {
    marginTop: 12,
    textAlign: "center",
    color: COLORS.slate400,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600"
  },
  authTermsLink: {
    color: COLORS.mint600,
    fontWeight: "800"
  },
  welcomeLegalRow: {
    marginTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 6
  },
  welcomeLegalLink: {
    color: COLORS.mint600,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "800",
    letterSpacing: 1,
    textDecorationLine: "underline"
  },
  welcomeLegalSeparator: {
    color: COLORS.slate400,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "700",
    letterSpacing: 1
  },
  authRowSmall: {
    flex: 0.8
  },
  authRowLarge: {
    flex: 2
  },
  chatComposerInput: {
    paddingTop: 8,
    paddingBottom: 8,
    paddingVertical: 8,
    lineHeight: 22
  },
  chatInputBarRaised: {
    marginBottom: 24
  },
  chatPagePadKeyboardVisible: {
    paddingBottom: 0
  },
  genderNote: {
    marginTop: 14,
    textAlign: "center",
    color: COLORS.slate400,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600"
  },
  hobbiesQuestionWrap: {
    flex: 1,
    marginTop: 12
  },
  hobbiesHint: {
    marginTop: 8,
    color: COLORS.slate400,
    fontSize: 12,
    fontWeight: "700"
  },
  hobbiesScroll: {
    flex: 1,
    marginTop: 12
  },
  hobbiesScrollContent: {
    paddingBottom: 20,
    paddingRight: 4
  },
  aboutHeroCard: {
    borderRadius: 28,
    backgroundColor: COLORS.white,
    padding: 22,
    marginBottom: 16
  },
  aboutHeroTitle: {
    color: COLORS.slate800,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800"
  },
  aboutHeroBody: {
    marginTop: 12,
    color: COLORS.slate600,
    fontSize: 15,
    lineHeight: 24
  },
  aboutHighlightsCard: {
    borderRadius: 22,
    backgroundColor: COLORS.mint50,
    borderWidth: 1,
    borderColor: COLORS.mint100,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16
  },
  aboutHighlightText: {
    color: COLORS.mint700,
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700"
  },
  aboutSectionCard: {
    borderRadius: 22,
    backgroundColor: COLORS.white,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 14
  },
  aboutSectionBody: {
    color: COLORS.slate600,
    fontSize: 15,
    lineHeight: 24
  },
  aboutFeedbackCard: {
    borderRadius: 22,
    backgroundColor: COLORS.white,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 14
  },
  aboutFeedbackButton: {
    marginTop: 14,
    alignSelf: "flex-start",
    borderRadius: 999,
    backgroundColor: COLORS.mint600,
    paddingHorizontal: 16,
    paddingVertical: 12
  },
  aboutFeedbackButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800"
  },
  aboutFeedbackCaption: {
    marginTop: 10,
    color: COLORS.slate400,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600"
  },
  termsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  termsBackButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.slate100
  },
  termsHeaderPanel: {
    flex: 1
  },
  termsIntroCard: {
    borderRadius: 22,
    backgroundColor: COLORS.mint50,
    borderWidth: 1,
    borderColor: COLORS.mint100,
    paddingHorizontal: 18,
    paddingVertical: 18,
    marginBottom: 14
  },
  termsIntroTitle: {
    color: COLORS.slate800,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
    marginBottom: 10
  },
  emptyCard: {
    borderRadius: 28,
    backgroundColor: COLORS.white,
    padding: 22,
    minHeight: 220,
    justifyContent: "center"
  },
  matchCardSpacing: {
    marginTop: 12
  },
  listBadgeRow: {
    marginBottom: 10
  },
  statusBadgeWrap: {
    marginBottom: 16
  },
  statusBadge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  statusBadgeMint: {
    backgroundColor: COLORS.mint50,
    borderWidth: 1,
    borderColor: COLORS.mint100
  },
  statusBadgeSlate: {
    backgroundColor: COLORS.slate100
  },
  statusBadgeText: {
    color: COLORS.slate700,
    fontSize: 11,
    fontWeight: "800"
  },
  contactCard: {
    borderRadius: 18,
    backgroundColor: COLORS.mint50,
    borderWidth: 1,
    borderColor: COLORS.mint100,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 20
  },
  contactText: {
    color: COLORS.mint700,
    fontSize: 15,
    fontWeight: "700"
  },
  profileSectionCard: {
    borderRadius: 22,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate100,
    paddingHorizontal: 16,
    paddingVertical: 15,
    marginBottom: 14
  },
  profileSectionText: {
    color: COLORS.slate700,
    fontSize: 15,
    lineHeight: 23
  },
  profileDetailRow: {
    color: COLORS.slate600,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 8
  },
  profileMutedText: {
    color: COLORS.slate500,
    fontSize: 14,
    lineHeight: 22
  },
  profileTagBlock: {
    marginBottom: 22
  },
  matchFactsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 18
  },
  matchFactCard: {
    width: "48%",
    borderRadius: 20,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate100,
    paddingHorizontal: 14,
    paddingVertical: 14
  },
  matchFactLabel: {
    color: COLORS.slate400,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2
  },
  matchFactValue: {
    marginTop: 8,
    color: COLORS.slate700,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600"
  },
  matchFooterAction: {
    marginTop: 4
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.52)",
    justifyContent: "center",
    paddingHorizontal: 20
  },
  modalCard: {
    borderRadius: 28,
    backgroundColor: COLORS.white,
    padding: 22
  },
  modalTitle: {
    color: COLORS.slate800,
    fontSize: 24,
    fontWeight: "800"
  },
  modalBody: {
    marginTop: 10,
    color: COLORS.slate600,
    fontSize: 15,
    lineHeight: 22
  },
  modalInput: {
    marginTop: 18,
    minHeight: 110,
    borderRadius: 18,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate100,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: COLORS.slate800,
    fontSize: 15,
    textAlignVertical: "top"
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 18
  }
});

