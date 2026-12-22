// @ts-check
// Shared JSDoc shapes. Data contracts are described in docs/spec.md.

/**
 * @typedef {{ text: string, country?: string | null }} Location
 *
 * @typedef {{ id: string, type: 'followers' | 'active' | 'mentions' | 'link' | 'contact' | 'judge',
 *   level: 'must' | 'nice', label: string, min?: number | null, max?: number | null,
 *   days?: number, anyOf?: string[], allOf?: string[], kinds?: string[], notKinds?: string[],
 *   question?: string }} Check
 *
 * @typedef {{ version: 2, request?: string, subject: string, location: Location | null,
 *   languages: string[], searchTerms: string[], checks: Check[],
 *   exclude: { handles: string[], crmCsv: string | null }, limit: number, maxVisits?: number, remember: boolean,
 *   signals?: Signals }} Criteria
 *
 * Optional extra columns; absent means today's output, unchanged.
 * @typedef {{ reels?: boolean, cadence?: boolean, ratings?: boolean, contentGap?: boolean }} Signals
 *
 * @typedef {{ lang: string, name: string, countries: string[],
 *   groups: Record<string, { label: string, phrases: string[] }> }} HintPack
 *
 * @typedef {{ url: string, title: string, metaDescription: string, bioLinks: string[],
 *   posts: { href: string, alt: string }[], unavailable: boolean, loginWall: boolean }} RawExtraction
 *
 * @typedef {{ url: string, date: string | null, caption: string }} Post
 *
 * @typedef {{ handle: string, url: string, source: string, fetchedAt: string,
 *   status: 'ok' | 'unavailable' | 'blocked', followers: number | null, followersStep?: number, postCount: number | null, bio: string,
 *   bioLinks: string[], posts: Post[], lastPostDate: string | null }} ProfileRecord
 *
 * @typedef {{ handle: string, check: string, pass: boolean | null, evidence: string }} Judgement
 *
 * @typedef {{ id: string, type: string, level: 'must' | 'nice', label: string,
 *   pass: boolean | null, evidence: string, by: 'script' | 'agent', pending: boolean }} CheckResult
 *
 * @typedef {{ status: 'qualified' | 'unknown' | 'rejected' | 'unavailable',
 *   results: CheckResult[], pendingJudgements: string[], agentJudged: boolean,
 *   niceMet: number, niceTotal: number, linkKinds: string[],
 *   contacts: { emails: string[], phones: string[] } }} Evaluation
 *
 * @typedef {{ handle: string, score: number, note: string }} VisualRecord
 *
 * @typedef {{ handle: string, need?: number, pay?: number, fit?: number, gap?: number,
 *   note?: string }} RatingRecord
 */

export {};
