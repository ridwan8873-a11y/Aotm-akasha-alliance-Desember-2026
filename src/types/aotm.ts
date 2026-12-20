import type { Timestamp } from 'firebase/firestore';

export const ALLIANCE_OPTIONS = [
  'Akasha alliance',
  'Ulr alliance',
  'Lanus',
] as const;

export type AllianceOption = (typeof ALLIANCE_OPTIONS)[number];

export const SUBMISSION_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED'] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const PRIMARY_ADMIN_EMAIL = 'ridwan8873@gmail.com';

export const LOGO_ASSET_PATH = '/assets/aistudio/Screenshot_20261220-223221_db7fe0ee.jpg';
export const HERO_IMAGE_PATH = '/src/assets/images/hero_aviation_terminal_1797781259618.jpg';
export const TROPHY_IMAGE_PATH = '/src/assets/images/winner_gold_trophy_1797781261436.jpg';
export const RUNWAY_IMAGE_PATH = '/src/assets/images/hall_of_fame_runway_1797781259965.jpg';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB per prompt
export const MAX_STORED_DATA_URL_LENGTH = 880_000; // safely below Firestore 1 MB doc limit

// December 2026 Official Schedule (WIB / UTC+07:00)
export const DEFAULT_DEADLINE_ISO = '2026-12-29T00:00:00+07:00';
export const DEFAULT_ANNOUNCEMENT_ISO = '2026-12-30T19:00:00+07:00';

export interface Competition {
  id: string;
  name: string;
  periodKey: string; // YYYY-MM
  status: 'OPEN' | 'CLOSED';
  isCurrent: boolean;
  openAt: Timestamp;
  deadlineAt: Timestamp;
  announcementAt?: Timestamp;
  currency: string;
  description: string;
  rules: string;
  weightOperatingProfit: number;
  weightRevenue: number;
  weightCostEfficiency: number;
  weightCodeshareProfit: number;
  weightFinancialPerformance: number;
  winnersPublished: boolean;
  showScoreOnAnnouncement: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Submission {
  id: string;
  submissionCode: string;
  competitionId: string;
  competitionName: string;
  airlineName: string;
  airlineNameNormalized: string;
  lockId: string;
  alliance: AllianceOption;
  currency: string;
  codeshareProfit: number;
  operatingProfit: number;
  revenue: number;
  operatingCost: number;
  hasProfitScreenshot: boolean;
  hasAirlineScreenshot: boolean;
  profitEvidenceId: string;
  airlineEvidenceId: string;
  confirmedAccurate: boolean;
  status: SubmissionStatus;
  adminNote: string;
  manualAdjustment: number;
  manualAdjustmentReason: string;
  anomalyFlag: boolean;
  anomalyReason: string;
  finalScore: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SubmissionEvidence {
  id: string;
  submissionId: string;
  competitionId: string;
  kind: 'profit' | 'airline';
  fileName: string;
  mimeType: AllowedImageMime;
  originalSizeBytes: number;
  storedSizeBytes: number;
  imageDataUrl: string;
  createdAt: Timestamp;
}

export interface WinnerAnnouncement {
  id: string;
  competitionId: string;
  competitionName: string;
  periodKey: string;
  published: boolean;
  showScore: boolean;
  announcedAt: Timestamp;
  firstPlaceName: string;
  firstPlaceAlliance: string;
  firstPlaceScore: number;
  firstPlaceImage: string;
  secondPlaceName: string;
  secondPlaceAlliance: string;
  secondPlaceScore: number;
  secondPlaceImage: string;
  thirdPlaceName: string;
  thirdPlaceAlliance: string;
  thirdPlaceScore: number;
  thirdPlaceImage: string;
  citation: string;
  updatedAt: Timestamp;
}

export interface HallOfFameEntry {
  id: string;
  competitionId: string;
  competitionName: string;
  periodKey: string;
  year: number;
  published: boolean;
  showScore: boolean;
  firstPlaceName: string;
  firstPlaceAlliance: string;
  firstPlaceScore: number;
  firstPlaceImage: string;
  secondPlaceName: string;
  secondPlaceAlliance: string;
  secondPlaceScore: number;
  secondPlaceImage: string;
  thirdPlaceName: string;
  thirdPlaceAlliance: string;
  thirdPlaceScore: number;
  thirdPlaceImage: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AdminMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: 'ADMIN';
  addedBy: string;
  createdAt: Timestamp;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: Timestamp;
}

export interface ScoreBreakdown {
  submission: Submission;
  operatingProfitMargin: number; // %
  costEfficiency: number; // %
  codeshareRatio: number; // %
  operatingProfitPoints: number;
  revenuePoints: number;
  costEfficiencyPoints: number;
  codesharePoints: number;
  financialPerformancePoints: number;
  baseScore: number;
  manualAdjustment: number;
  finalScore: number;
  rank: number;
  anomalyReasons: string[];
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'submit' }
  | { page: 'winners' }
  | { page: 'hall-of-fame' }
  | { page: 'about' }
  | { page: 'admin' }
  | { page: 'not-found' };

export type AdminSection =
  | 'overview'
  | 'submissions'
  | 'analysis'
  | 'scoring'
  | 'settings'
  | 'winners'
  | 'hall-of-fame'
  | 'admin-settings';
