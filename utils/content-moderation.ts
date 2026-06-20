const BLOCKED_KEYWORDS = [
  'nude', 'naked', 'sex', 'porn', 'xxx', 'nsfw', 'explicit',
  'adult', 'erotic', 'obscene', 'indecent', 'vulgar',
];

export interface ModerationResult {
  isAllowed: boolean;
  reason?: string;
  confidence: number;
}

export function checkTextContent(text: string): ModerationResult {
  const lowerText = text.toLowerCase().trim();

  for (const keyword of BLOCKED_KEYWORDS) {
    if (lowerText.includes(keyword)) {
      console.log('[Moderation] Blocked text content containing:', keyword);
      return {
        isAllowed: false,
        reason: 'Your text contains inappropriate content. Please keep it clean and respectful.',
        confidence: 1.0,
      };
    }
  }

  return { isAllowed: true, confidence: 1.0 };
}

export function checkBioContent(bio: string): ModerationResult {
  const textCheck = checkTextContent(bio);
  if (!textCheck.isAllowed) {
    return textCheck;
  }

  const urlPattern = /(https?:\/\/[^\s]+)/gi;
  const urls = bio.match(urlPattern) || [];
  const suspiciousDomains = ['onlyfans', 'fansly', 'chaturbate', 'pornhub', 'xvideos'];

  for (const url of urls) {
    const lowerUrl = url.toLowerCase();
    for (const domain of suspiciousDomains) {
      if (lowerUrl.includes(domain)) {
        console.log('[Moderation] Blocked bio containing suspicious URL:', domain);
        return {
          isAllowed: false,
          reason: 'Your bio contains a link to a restricted website. Please remove it.',
          confidence: 1.0,
        };
      }
    }
  }

  return { isAllowed: true, confidence: 1.0 };
}

export function checkProfileName(name: string): ModerationResult {
  if (!name || name.trim().length < 2) {
    return {
      isAllowed: false,
      reason: 'Name must be at least 2 characters long.',
      confidence: 1.0,
    };
  }

  if (name.trim().length > 30) {
    return {
      isAllowed: false,
      reason: 'Name must be 30 characters or less.',
      confidence: 1.0,
    };
  }

  const textCheck = checkTextContent(name);
  if (!textCheck.isAllowed) {
    return {
      isAllowed: false,
      reason: 'Your name contains inappropriate content. Please choose a different name.',
      confidence: 1.0,
    };
  }

  return { isAllowed: true, confidence: 1.0 };
}

export interface ImageModerationResult {
  isAllowed: boolean;
  reason?: string;
  flaggedCategories: string[];
}

const SUSPICIOUS_IMAGE_PATTERNS = [
  'nude', 'naked', 'nsfw', 'porn', 'xxx', 'sexy', 'hot_girl',
  'adult_content', 'explicit', 'erotic', 'bikini_extreme',
];

export function checkImageUrl(url: string): ImageModerationResult {
  const lowerUrl = url.toLowerCase();
  const flagged: string[] = [];

  for (const pattern of SUSPICIOUS_IMAGE_PATTERNS) {
    if (lowerUrl.includes(pattern)) {
      flagged.push(pattern);
    }
  }

  if (flagged.length > 0) {
    console.log('[Moderation] Blocked image URL with suspicious patterns:', flagged);
    return {
      isAllowed: false,
      reason: 'This image appears to contain inappropriate content and cannot be used.',
      flaggedCategories: flagged,
    };
  }

  return { isAllowed: true, flaggedCategories: [] };
}

export function validateProfilePhoto(uri: string): ImageModerationResult {
  const urlCheck = checkImageUrl(uri);
  if (!urlCheck.isAllowed) {
    return urlCheck;
  }

  const blockedExtensions = ['.gif'];
  const lowerUri = uri.toLowerCase();
  for (const ext of blockedExtensions) {
    if (lowerUri.endsWith(ext)) {
      return {
        isAllowed: false,
        reason: 'Animated images are not allowed as profile photos.',
        flaggedCategories: ['animated'],
      };
    }
  }

  console.log('[Moderation] Profile photo passed initial checks:', uri.substring(0, 80));
  return { isAllowed: true, flaggedCategories: [] };
}

export const CONTENT_GUIDELINES = [
  'No nudity or sexually explicit content',
  'No violent or graphic images',
  'No hate symbols or offensive imagery',
  'No impersonation of other users',
  'Profile must represent yourself authentically',
  'No spam or misleading content',
];

export const PHOTO_GUIDELINES = [
  'Must be a clear photo of yourself',
  'No nudity or sexually suggestive poses',
  'No offensive gestures or symbols',
  'No graphic violence or disturbing imagery',
  'No photos of minors in inappropriate contexts',
  'Images must be appropriate for all audiences',
];
