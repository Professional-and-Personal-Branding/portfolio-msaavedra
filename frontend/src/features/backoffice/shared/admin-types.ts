import type { components } from '@/shared/types/api';

type Schemas = components['schemas'];

export type LocalizedText = Schemas['LocalizedTextDto'];
export type LocalizedList = Schemas['LocalizedListDto'];

export type AdminExperience = Schemas['AdminExperienceResponse'];
export type CreateExperienceBody = Schemas['CreateExperienceDto'];
export type UpdateExperienceBody = Schemas['UpdateExperienceDto'];

export type AdminSkillCategory = Schemas['AdminSkillCategoryResponse'];
export type AdminSkill = Schemas['AdminSkillResponse'];
export type CreateSkillCategoryBody = Schemas['CreateSkillCategoryDto'];
export type CreateSkillBody = Schemas['CreateSkillDto'];
export type UpdateSkillBody = Schemas['UpdateSkillDto'];

export type AdminCuratedProfile = Schemas['AdminCuratedProfileResponse'];
export type CreateCuratedProfileBody = Schemas['CreateCuratedProfileDto'];
export type UpdateCuratedProfileBody = Schemas['UpdateCuratedProfileDto'];

// add-profile-content-admin: perfil base, idiomas, formación, proyectos y enlaces.
export type AdminProfile = Schemas['AdminProfileResponse'];
export type ReplaceProfileBody = Schemas['ReplaceProfileDto'];
export type ProfilePreview = Schemas['ProfileResponse'];
export type AdminLanguage = Schemas['AdminLanguageResponse'];
export type CreateLanguageBody = Schemas['CreateLanguageDto'];
export type UpdateLanguageBody = Schemas['UpdateLanguageDto'];
export type AdminEducation = Schemas['AdminEducationResponse'];
export type CreateEducationBody = Schemas['CreateEducationDto'];
export type UpdateEducationBody = Schemas['UpdateEducationDto'];
export type AdminCertification = Schemas['AdminCertificationResponse'];
export type CreateCertificationBody = Schemas['CreateCertificationDto'];
export type UpdateCertificationBody = Schemas['UpdateCertificationDto'];
export type AdminProject = Schemas['AdminProjectResponse'];
export type CreateProjectBody = Schemas['CreateProjectDto'];
export type UpdateProjectBody = Schemas['UpdateProjectDto'];
// add-featured-repositories: repositorios destacados de GitHub.
export type AdminRepository = Schemas['AdminFeaturedRepositoryResponse'];
export type CreateRepositoryBody = Schemas['CreateFeaturedRepositoryDto'];
export type UpdateRepositoryBody = Schemas['UpdateFeaturedRepositoryDto'];
export type AdminSocialLink = Schemas['AdminSocialLinkResponse'];
export type CreateSocialLinkBody = Schemas['CreateSocialLinkDto'];
export type UpdateSocialLinkBody = Schemas['UpdateSocialLinkDto'];

// add-share-links: enlaces de seguimiento de un perfil.
export type ShareLink = Schemas['ShareLinkResponse'];
export type CreateShareLinkBody = Schemas['CreateShareLinkDto'];

// add-application-tracking: postulaciones (CRM personal del panel).
export type Application = Schemas['ApplicationResponse'];
export type ApplicationStatus = Schemas['ApplicationStatus'];
export type ApplicationSummary = Schemas['ApplicationSummaryResponse'];
export type CreateApplicationBody = Schemas['CreateApplicationDto'];
export type RegisterApplicationBody = Schemas['RegisterApplicationDto'];
export type RegisterApplicationResult = Schemas['RegisterApplicationResponse'];
export type UpdateApplicationBody = Schemas['UpdateApplicationDto'];
// add-sent-profile-snapshot: versión enviada de una postulación y su comparación.
export type SentSnapshot = Schemas['SentSnapshotResponse'];
export type SentResumeSection = Schemas['SentResumeSection'];

// add-job-posting-intake: vacantes importadas y borrador de perfil desde una vacante.
export type JobPosting = Schemas['JobPostingResponse'];
export type JobPostingSuggestion = Schemas['JobPostingSuggestionResponse'];
export type ImportJobPostingBody = Schemas['ImportJobPostingDto'];
export type CreateFromJobPostingBody = Schemas['CreateCuratedProfileFromJobPostingDto'];
// add-intake-smart-defaults: perfiles base sugeridos para el borrador.
export type BaseProfileCandidate = Schemas['BaseProfileCandidateResponse'];
export type BaseProfileCandidates = Schemas['BaseProfileCandidatesResponse'];

// add-cv-consistency-rules: revisión de consistencia del CV.
export type CvConsistency = Schemas['CvConsistencyResponse'];
export type CvIssue = Schemas['CvIssueResponse'];
export type CvSeverity = Schemas['CvSeverity'];
export type CvEntityType = Schemas['CvEntityType'];

// add-curated-profile-health: salud «Antes de publicar» de cada perfil curado.
export type CuratedProfileHealth = Schemas['CuratedProfileHealthResponse'];
export type CuratedProfileHealthSummary = Schemas['CuratedProfileHealthSummaryResponse'];
export type CuratedProfileHealthCheck = Schemas['CuratedProfileHealthCheckResponse'];
export type CuratedProfileHealthLevel = Schemas['CuratedProfileHealthLevel'];
export type CuratedProfileHealthCheckCode = Schemas['CuratedProfileHealthCheckCode'];

// add-integrations-foundation: estado de las integraciones con terceros.
export type IntegrationsOverview = Schemas['IntegrationsOverviewResponse'];
export type IntegrationStatus = Schemas['IntegrationStatusResponse'];
export type EnqueueSyncResult = Schemas['EnqueueSyncResponse'];
export type SyncRunOutcome = Schemas['SyncRunOutcome'];

// add-ai-foundation: gasto de IA del mes y corridas recientes (solo lectura).
export type AiUsage = Schemas['AiUsageResponse'];
export type AiRun = Schemas['AiRunResponse'];
export type AiUsageState = Schemas['AiUsageState'];

export type AdminTheme = Schemas['ThemeResponse'];
export type ProfileViews = Schemas['ProfileViewsResponse'];
export type Visibility = AdminCuratedProfile['visibility'];

/** Texto localizado en español, con fallback al inglés (listados del panel). */
export function es(value: LocalizedText | undefined | null): string {
  return value?.es ?? value?.en ?? '';
}
