import { ShareLinkOpens } from '../../../analytics/domain/repositories/profile-view.repository';
import { ApplicationWithRefs } from '../../domain/repositories/application.repository';
import { isStale } from '../../domain/services/is-stale';
import { ApplicationOutput } from '../dto/application.output';

/** Postulación + referencias + aperturas de su enlace (si tiene) → salida del panel. */
export function toApplicationOutput(
  row: ApplicationWithRefs,
  opens: ShareLinkOpens | undefined,
  now: Date,
): ApplicationOutput {
  const { application, profileSlug, shareLink, jobPosting } = row;
  return {
    id: application.id,
    company: application.company,
    role: application.role,
    jobUrl: application.jobUrl,
    portal: application.portal,
    notes: application.notes,
    status: application.status,
    appliedAt: application.appliedAt,
    statusChangedAt: application.statusChangedAt.toISOString(),
    nextActionAt: application.nextActionAt,
    stale: isStale(application.status, application.statusChangedAt, now),
    curatedProfileId: application.curatedProfileId,
    profileSlug,
    shareLink: shareLink
      ? {
          id: shareLink.id,
          label: shareLink.label,
          code: shareLink.code,
          revoked: shareLink.revoked,
          opens: opens?.opens ?? 0,
          firstOpenedAt: opens?.firstOpenedAt?.toISOString() ?? null,
          lastOpenedAt: opens?.lastOpenedAt?.toISOString() ?? null,
        }
      : null,
    jobPosting: jobPosting ? { id: jobPosting.id, title: jobPosting.title } : null,
    sentSnapshot:
      application.sentSnapshotAt === null
        ? null
        : {
            takenAt: application.sentSnapshotAt.toISOString(),
            purgedAt: application.sentSnapshotPurgedAt?.toISOString() ?? null,
          },
    nextStatuses: [...application.nextStatuses()],
    createdAt: application.createdAt.toISOString(),
    updatedAt: application.updatedAt.toISOString(),
  };
}
