import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  generateSafeId,
  generateSubmissionCode,
  normalizeAirlineName,
  sha256Hex,
  type ProcessedImageResult,
} from './media';
import { detectFinancialAnomalies } from './scoring';
import type {
  AdminMember,
  AllianceOption,
  AuditLog,
  Competition,
  HallOfFameEntry,
  ScoreBreakdown,
  Submission,
  SubmissionEvidence,
  SubmissionStatus,
  WinnerAnnouncement,
} from '../types/aotm';

export const DEFAULT_COMPETITION_RULES = `1. Eligibility & Single Entry: Each airline may submit only one entry per competition period under the same airline name. Duplicate entries require administrator clearance.
2. Accurate Financial Reporting: All submitted financial figures (Revenue, Operating Profit, Operating Cost, Codeshare Profit) must be reported accurately and match attached proof screenshots.
3. Mandatory Documentation: Every submission must include two clear screenshots: Airline Profit proof and Airline Identity/Overview proof (JPG, PNG, or WEBP, max 10 MB each).
4. Private Submission Standard: All submitted airline identities, financial figures, and screenshots are strictly confidential and accessible exclusively to authorized AOTM administrators.
5. Normalized Scoring: Only administrator-verified entries are evaluated using our balanced 100-point normalized rubric combining profitability, revenue scale, cost efficiency, codeshare contribution, and overall financial health.
6. Final Authority: Administrators reserve the right to flag anomalous entries, request verification, reject incomplete or manipulated submissions, and publish official top-three results.`;

// ---------------- PUBLIC READS ----------------

export async function fetchCurrentCompetition(): Promise<Competition | null> {
  const path = 'competitions';
  try {
    const q = query(
      collection(db, path),
      where('isCurrent', '==', true),
      limit(5),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const docs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Competition, 'id'>) }));
    docs.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
    return docs[0];
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPublishedWinners(): Promise<WinnerAnnouncement[]> {
  const path = 'winners';
  try {
    const q = query(
      collection(db, path),
      where('published', '==', true),
      limit(30),
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<WinnerAnnouncement, 'id'>),
    }));
    list.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPublishedHallOfFame(): Promise<HallOfFameEntry[]> {
  const path = 'hall_of_fame';
  try {
    const q = query(
      collection(db, path),
      where('published', '==', true),
      limit(100),
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<HallOfFameEntry, 'id'>),
    }));
    list.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---------------- PUBLIC ATOMIC SUBMISSION ----------------

export interface SubmitAirlinePayload {
  competition: Competition;
  airlineName: string;
  alliance: AllianceOption;
  currency: string;
  codeshareProfit: number;
  operatingProfit: number;
  revenue: number;
  operatingCost: number;
  profitImage: ProcessedImageResult;
  airlineImage: ProcessedImageResult;
  confirmedAccurate: boolean;
}

export async function submitAirlineEntry(
  payload: SubmitAirlinePayload,
): Promise<{ submissionCode: string; submittedAt: Date }> {
  const { competition } = payload;
  const normalized = normalizeAirlineName(payload.airlineName);
  if (normalized.length < 2) {
    throw new Error('Airline Name must be at least 2 characters.');
  }
  if (!payload.confirmedAccurate) {
    throw new Error('Please confirm the accuracy of your submission before continuing.');
  }

  const hash = await sha256Hex(`${competition.id}:${normalized}`);
  const lockId = `lk_${hash.slice(0, 48)}`;
  const submissionId = generateSafeId('sub');
  const profitEvidenceId = `ev_p_${submissionId}`.slice(0, 96);
  const airlineEvidenceId = `ev_a_${submissionId}`.slice(0, 96);
  const submissionCode = generateSubmissionCode(competition.periodKey);

  const batch = writeBatch(db);

  batch.set(doc(db, 'submission_locks', lockId), {
    competitionId: competition.id,
    submissionId,
    airlineHash: hash,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'submissions', submissionId), {
    submissionCode,
    competitionId: competition.id,
    competitionName: competition.name,
    airlineName: payload.airlineName.trim(),
    airlineNameNormalized: normalized,
    lockId,
    alliance: payload.alliance,
    currency: payload.currency,
    codeshareProfit: payload.codeshareProfit,
    operatingProfit: payload.operatingProfit,
    revenue: payload.revenue,
    operatingCost: payload.operatingCost,
    hasProfitScreenshot: true,
    hasAirlineScreenshot: true,
    profitEvidenceId,
    airlineEvidenceId,
    confirmedAccurate: true,
    status: 'PENDING',
    adminNote: '',
    manualAdjustment: 0,
    manualAdjustmentReason: '',
    anomalyFlag: false,
    anomalyReason: '',
    finalScore: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'submission_evidence', profitEvidenceId), {
    submissionId,
    competitionId: competition.id,
    kind: 'profit',
    fileName: payload.profitImage.fileName,
    mimeType: payload.profitImage.mimeType,
    originalSizeBytes: payload.profitImage.originalSizeBytes,
    storedSizeBytes: payload.profitImage.storedSizeBytes,
    imageDataUrl: payload.profitImage.imageDataUrl,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'submission_evidence', airlineEvidenceId), {
    submissionId,
    competitionId: competition.id,
    kind: 'airline',
    fileName: payload.airlineImage.fileName,
    mimeType: payload.airlineImage.mimeType,
    originalSizeBytes: payload.airlineImage.originalSizeBytes,
    storedSizeBytes: payload.airlineImage.storedSizeBytes,
    imageDataUrl: payload.airlineImage.imageDataUrl,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { submissionCode, submittedAt: new Date() };
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    const msg = err instanceof Error ? err.message : String(err);
    if (code === 'permission-denied' || msg.includes('PERMISSION_DENIED') || msg.includes('already-exists')) {
      throw new Error(
        'Submission could not be accepted. Registration may be closed, past the deadline, or an entry for this airline name already exists for this competition period.',
      );
    }
    handleFirestoreError(err, OperationType.WRITE, 'submissions');
  }
}

// ---------------- ADMIN AUDIT LOGGER ----------------

export async function logAuditAction(
  action: string,
  targetType: string,
  targetId: string,
  summary: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const logId = generateSafeId('log');
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      actorUid: user.uid,
      actorEmail: user.email || 'admin',
      action: action.slice(0, 80),
      targetType: targetType.slice(0, 50),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write failed:', err);
  }
}

// ---------------- ADMIN COMPETITIONS ----------------

export async function fetchAllCompetitions(): Promise<Competition[]> {
  const path = 'competitions';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Competition, 'id'>) }));
    list.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export interface CompetitionInput {
  id?: string;
  name: string;
  periodKey: string;
  status: 'OPEN' | 'CLOSED';
  isCurrent: boolean;
  openAt: Date;
  deadlineAt: Date;
  announcementAt: Date;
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
}

export async function saveCompetition(
  input: CompetitionInput,
  existingList: Competition[],
): Promise<string> {
  const compId = input.id || `comp_${input.periodKey.replace('-', '')}`;
  const path = `competitions/${compId}`;
  const weightSum =
    input.weightOperatingProfit +
    input.weightRevenue +
    input.weightCostEfficiency +
    input.weightCodeshareProfit +
    input.weightFinancialPerformance;

  if (weightSum !== 100) {
    throw new Error(`Scoring weights must total exactly 100 points (currently ${weightSum}).`);
  }

  try {
    const batch = writeBatch(db);
    if (input.isCurrent) {
      for (const other of existingList) {
        if (other.id !== compId && other.isCurrent) {
          batch.update(doc(db, 'competitions', other.id), {
            isCurrent: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    const exists = existingList.some((c) => c.id === compId);
    const ref = doc(db, 'competitions', compId);
    const payload = {
      name: input.name.trim(),
      periodKey: input.periodKey.trim(),
      status: input.status,
      isCurrent: input.isCurrent,
      openAt: Timestamp.fromDate(input.openAt),
      deadlineAt: Timestamp.fromDate(input.deadlineAt),
      announcementAt: Timestamp.fromDate(input.announcementAt),
      currency: input.currency.trim().toUpperCase(),
      description: input.description.trim(),
      rules: input.rules.trim(),
      weightOperatingProfit: Number(input.weightOperatingProfit),
      weightRevenue: Number(input.weightRevenue),
      weightCostEfficiency: Number(input.weightCostEfficiency),
      weightCodeshareProfit: Number(input.weightCodeshareProfit),
      weightFinancialPerformance: Number(input.weightFinancialPerformance),
      winnersPublished: input.winnersPublished,
      showScoreOnAnnouncement: input.showScoreOnAnnouncement,
      updatedAt: serverTimestamp(),
    };

    if (exists) {
      batch.update(ref, payload);
    } else {
      batch.set(ref, { ...payload, createdAt: serverTimestamp() });
    }

    await batch.commit();
    await logAuditAction(
      exists ? 'COMPETITION_UPDATED' : 'COMPETITION_CREATED',
      'competition',
      compId,
      `${exists ? 'Updated' : 'Created'} period "${input.name}" (${input.status})`,
    );
    return compId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------------- ADMIN SUBMISSIONS ----------------

export async function fetchAllSubmissions(competitionId?: string): Promise<Submission[]> {
  const path = 'submissions';
  try {
    const q = competitionId
      ? query(collection(db, path), where('competitionId', '==', competitionId), limit(300))
      : query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Submission, 'id'>) }));
    list.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchSubmissionEvidence(evidenceId: string): Promise<SubmissionEvidence | null> {
  const path = `submission_evidence/${evidenceId}`;
  try {
    const snap = await getDoc(doc(db, 'submission_evidence', evidenceId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<SubmissionEvidence, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function toggleCompetitionStatus(
  competition: Competition,
  status: 'OPEN' | 'CLOSED',
): Promise<void> {
  const path = `competitions/${competition.id}`;
  try {
    await updateDoc(doc(db, 'competitions', competition.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logAuditAction(
      status === 'OPEN' ? 'COMPETITION_OPENED' : 'COMPETITION_CLOSED',
      'competition',
      competition.id,
      `Set registration gate for ${competition.name} to ${status}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateSubmissionStatus(
  submission: Submission,
  status: SubmissionStatus,
  adminNote: string,
): Promise<void> {
  const path = `submissions/${submission.id}`;
  const anomalies = detectFinancialAnomalies(submission);
  try {
    await updateDoc(doc(db, 'submissions', submission.id), {
      status,
      adminNote: adminNote.trim().slice(0, 1000),
      anomalyFlag: anomalies.length > 0,
      anomalyReason: anomalies.join('; ').slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await logAuditAction(
      `SUBMISSION_${status}`,
      'submission',
      submission.id,
      `Set ${submission.airlineName} (${submission.submissionCode}) to ${status}${adminNote ? ' with note' : ''}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function batchUpdateSubmissionStatus(
  items: Submission[],
  status: SubmissionStatus,
): Promise<void> {
  if (items.length === 0) return;
  try {
    const chunkSize = 400;
    for (let i = 0; i < items.length; i += chunkSize) {
      const slice = items.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const sub of slice) {
        const anomalies = detectFinancialAnomalies(sub);
        batch.update(doc(db, 'submissions', sub.id), {
          status,
          anomalyFlag: anomalies.length > 0,
          anomalyReason: anomalies.join('; ').slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    await logAuditAction(
      `BATCH_SUBMISSION_${status}`,
      'submission',
      items[0].competitionId,
      `Batch marked ${items.length} submissions as ${status}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'submissions');
  }
}

export async function updateSubmissionFinancials(
  submission: Submission,
  updates: {
    airlineName: string;
    alliance: AllianceOption;
    revenue: number;
    operatingProfit: number;
    operatingCost: number;
    codeshareProfit: number;
    adminNote: string;
  },
): Promise<void> {
  const path = `submissions/${submission.id}`;
  const anomalies = detectFinancialAnomalies(updates);
  try {
    await updateDoc(doc(db, 'submissions', submission.id), {
      airlineName: updates.airlineName.trim(),
      airlineNameNormalized: normalizeAirlineName(updates.airlineName),
      alliance: updates.alliance,
      revenue: updates.revenue,
      operatingProfit: updates.operatingProfit,
      operatingCost: updates.operatingCost,
      codeshareProfit: updates.codeshareProfit,
      adminNote: updates.adminNote.trim().slice(0, 1000),
      anomalyFlag: anomalies.length > 0,
      anomalyReason: anomalies.join('; ').slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await logAuditAction(
      'SUBMISSION_EDITED',
      'submission',
      submission.id,
      `Edited financial & identity details for ${updates.airlineName} (${submission.submissionCode})`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateManualScoreAdjustment(
  submission: Submission,
  adjustment: number,
  reason: string,
  newFinalScore: number,
): Promise<void> {
  const path = `submissions/${submission.id}`;
  try {
    await updateDoc(doc(db, 'submissions', submission.id), {
      manualAdjustment: Math.max(-100, Math.min(100, adjustment)),
      manualAdjustmentReason: reason.trim().slice(0, 500),
      finalScore: Math.max(0, Math.min(100, newFinalScore)),
      updatedAt: serverTimestamp(),
    });
    await logAuditAction(
      'SCORE_ADJUSTED',
      'submission',
      submission.id,
      `Adjusted ${submission.airlineName} by ${adjustment >= 0 ? '+' : ''}${adjustment} pts (Final: ${newFinalScore.toFixed(2)}). Reason: ${reason || 'N/A'}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function persistCalculatedScores(rankings: ScoreBreakdown[]): Promise<void> {
  if (rankings.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const r of rankings) {
      batch.update(doc(db, 'submissions', r.submission.id), {
        finalScore: r.finalScore,
        anomalyFlag: r.anomalyReasons.length > 0,
        anomalyReason: r.anomalyReasons.join('; ').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await logAuditAction(
      'SCORES_RECALCULATED',
      'scoring',
      rankings[0].submission.competitionId,
      `Persisted normalized scores for ${rankings.length} verified airlines`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'submissions');
  }
}

export async function deleteSubmissionCascade(submission: Submission): Promise<void> {
  const path = `submissions/${submission.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'submissions', submission.id));
    batch.delete(doc(db, 'submission_locks', submission.lockId));
    batch.delete(doc(db, 'submission_evidence', submission.profitEvidenceId));
    batch.delete(doc(db, 'submission_evidence', submission.airlineEvidenceId));
    await batch.commit();
    await logAuditAction(
      'SUBMISSION_DELETED',
      'submission',
      submission.id,
      `Deleted ${submission.airlineName} (${submission.submissionCode}) and released airline lock`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- ADMIN WINNERS & HALL OF FAME ----------------

export async function fetchAllWinnersAdmin(): Promise<WinnerAnnouncement[]> {
  const path = 'winners';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WinnerAnnouncement, 'id'>) }));
    list.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export interface SaveWinnerPayload {
  competitionId: string;
  competitionName: string;
  periodKey: string;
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
  citation: string;
  syncToHallOfFame: boolean;
}

export async function saveWinnerAnnouncement(payload: SaveWinnerPayload): Promise<void> {
  const path = `winners/${payload.competitionId}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'winners', payload.competitionId), {
      competitionId: payload.competitionId,
      competitionName: payload.competitionName.trim(),
      periodKey: payload.periodKey,
      published: payload.published,
      showScore: payload.showScore,
      announcedAt: now,
      firstPlaceName: payload.firstPlaceName.trim(),
      firstPlaceAlliance: payload.firstPlaceAlliance.trim(),
      firstPlaceScore: Math.max(0, Math.min(100, payload.firstPlaceScore)),
      firstPlaceImage: payload.firstPlaceImage,
      secondPlaceName: payload.secondPlaceName.trim(),
      secondPlaceAlliance: payload.secondPlaceAlliance.trim(),
      secondPlaceScore: Math.max(0, Math.min(100, payload.secondPlaceScore)),
      secondPlaceImage: payload.secondPlaceImage,
      thirdPlaceName: payload.thirdPlaceName.trim(),
      thirdPlaceAlliance: payload.thirdPlaceAlliance.trim(),
      thirdPlaceScore: Math.max(0, Math.min(100, payload.thirdPlaceScore)),
      thirdPlaceImage: payload.thirdPlaceImage,
      citation: payload.citation.trim().slice(0, 1000),
      updatedAt: now,
    });

    // Keep competition flag in sync
    batch.update(doc(db, 'competitions', payload.competitionId), {
      winnersPublished: payload.published,
      showScoreOnAnnouncement: payload.showScore,
      updatedAt: now,
    });

    if (payload.syncToHallOfFame) {
      const year = Number(payload.periodKey.slice(0, 4)) || new Date().getFullYear();
      batch.set(doc(db, 'hall_of_fame', payload.competitionId), {
        competitionId: payload.competitionId,
        competitionName: payload.competitionName.trim(),
        periodKey: payload.periodKey,
        year,
        published: payload.published,
        showScore: payload.showScore,
        firstPlaceName: payload.firstPlaceName.trim(),
        firstPlaceAlliance: payload.firstPlaceAlliance.trim(),
        firstPlaceScore: Math.max(0, Math.min(100, payload.firstPlaceScore)),
        firstPlaceImage: payload.firstPlaceImage,
        secondPlaceName: payload.secondPlaceName.trim(),
        secondPlaceAlliance: payload.secondPlaceAlliance.trim(),
        secondPlaceScore: Math.max(0, Math.min(100, payload.secondPlaceScore)),
        secondPlaceImage: payload.secondPlaceImage,
        thirdPlaceName: payload.thirdPlaceName.trim(),
        thirdPlaceAlliance: payload.thirdPlaceAlliance.trim(),
        thirdPlaceScore: Math.max(0, Math.min(100, payload.thirdPlaceScore)),
        thirdPlaceImage: payload.thirdPlaceImage,
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();
    await logAuditAction(
      payload.published ? 'WINNERS_PUBLISHED' : 'WINNERS_SAVED_DRAFT',
      'winners',
      payload.competitionId,
      `${payload.published ? 'Published' : 'Saved draft'} winners for ${payload.competitionName} (1st: ${payload.firstPlaceName})`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchAllHallOfFameAdmin(): Promise<HallOfFameEntry[]> {
  const path = 'hall_of_fame';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HallOfFameEntry, 'id'>) }));
    list.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveHallOfFameEntry(
  entry: Omit<HallOfFameEntry, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<void> {
  const entryId = existingId || `hof_${entry.periodKey.replace('-', '')}_${generateSafeId('e').slice(-6)}`;
  const path = `hall_of_fame/${entryId}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'hall_of_fame', entryId), {
        competitionId: entry.competitionId,
        competitionName: entry.competitionName.trim(),
        periodKey: entry.periodKey,
        year: entry.year,
        published: entry.published,
        showScore: entry.showScore,
        firstPlaceName: entry.firstPlaceName.trim(),
        firstPlaceAlliance: entry.firstPlaceAlliance.trim(),
        firstPlaceScore: entry.firstPlaceScore,
        firstPlaceImage: entry.firstPlaceImage,
        secondPlaceName: entry.secondPlaceName.trim(),
        secondPlaceAlliance: entry.secondPlaceAlliance.trim(),
        secondPlaceScore: entry.secondPlaceScore,
        secondPlaceImage: entry.secondPlaceImage,
        thirdPlaceName: entry.thirdPlaceName.trim(),
        thirdPlaceAlliance: entry.thirdPlaceAlliance.trim(),
        thirdPlaceScore: entry.thirdPlaceScore,
        thirdPlaceImage: entry.thirdPlaceImage,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'hall_of_fame', entryId), {
        ...entry,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditAction(
      existingId ? 'HOF_UPDATED' : 'HOF_CREATED',
      'hall_of_fame',
      entryId,
      `${existingId ? 'Updated' : 'Added'} Hall of Fame record for ${entry.competitionName}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteHallOfFameEntry(entry: HallOfFameEntry): Promise<void> {
  const path = `hall_of_fame/${entry.id}`;
  try {
    await deleteDoc(doc(db, 'hall_of_fame', entry.id));
    await logAuditAction(
      'HOF_DELETED',
      'hall_of_fame',
      entry.id,
      `Deleted Hall of Fame record for ${entry.competitionName}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- ADMIN MEMBERS & AUDIT LOGS ----------------

export async function fetchAdminMembers(): Promise<AdminMember[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminMember, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addAdminMember(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const cleanUid = params.uid.trim();
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: params.email.trim(),
      displayName: params.displayName.trim(),
      role: 'ADMIN',
      addedBy: auth.currentUser?.email || 'primary-admin',
      createdAt: serverTimestamp(),
    });
    await logAuditAction(
      'ADMIN_ADDED',
      'admin',
      cleanUid,
      `Granted administrator access to ${params.email}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeAdminMember(member: AdminMember): Promise<void> {
  const path = `admins/${member.uid}`;
  try {
    await deleteDoc(doc(db, 'admins', member.uid));
    await logAuditAction(
      'ADMIN_REMOVED',
      'admin',
      member.uid,
      `Revoked administrator access for ${member.email}`,
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  const path = 'audit_logs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
    list.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
