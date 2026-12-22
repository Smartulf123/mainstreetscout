// @ts-check
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { toCsv } from './csv.mjs';
import { daysBetween } from './dates.mjs';
import { MEMORY_FILE, rememberLeads } from './memory.mjs';
import { evaluateRun, readJsonl } from './run-store.mjs';
import { compareLeads, reachFor, scoreLead } from './score.mjs';
import { loadRatings, signalColumns, signalSummary, signalValues } from './signals.mjs';

/** @typedef {import('./types.mjs').Criteria} Criteria */
/** @typedef {import('./types.mjs').CheckResult} CheckResult */
/** @typedef {import('./types.mjs').VisualRecord} VisualRecord */

const COLUMNS = [
  'rank',
  'handle',
  'url',
  'status',
  'agent_judged',
  'score',
  'followers',
  'last_post',
  'days_since_post',
  'link_kinds',
  'bio_link',
  'emails',
  'phones',
  'bio',
  'nice_met',
  'visual_score',
  'visual_note',
  'checks',
];

/** @param {CheckResult} r */
const verdict = (r) => (r.pass === true ? 'pass' : r.pass === false ? 'fail' : 'unknown');

/**
 * Writes leads.csv, leads.md and links.txt into the run folder.
 * @param {string} runDir
 * @param {Criteria} criteria
 * @param {string} today
 */
export function exportRun(runDir, criteria, today) {
  /** @type {Map<string, VisualRecord>} */
  const visuals = new Map();
  for (const v of /** @type {VisualRecord[]} */ (readJsonl(path.join(runDir, 'visual.jsonl')))) {
    visuals.set(v.handle, v);
  }

  const evaluated = evaluateRun(runDir, criteria, today).map(({ handle, profile, evaluation }) => {
    const visual = visuals.get(handle) ?? null;
    const score = scoreLead(
      {
        lastPostDate: profile.lastPostDate,
        reach: reachFor(evaluation, profile.followers),
        niceMet: evaluation.niceMet,
        niceTotal: evaluation.niceTotal,
        visualScore: visual?.score ?? null,
      },
      today,
    );
    return { handle, profile, evaluation, visual, score, lastPostDate: profile.lastPostDate };
  });

  /** @param {string} status */
  const byStatus = (status) =>
    evaluated.filter((e) => e.evaluation.status === status).sort(compareLeads);
  const qualified = byStatus('qualified');
  const unknown = byStatus('unknown');
  const listed = [...qualified, ...unknown];

  // Optional signals add columns after the usual ones; without them this is a no-op.
  const signals = criteria.signals;
  const ratings = signals ? loadRatings(runDir) : new Map();
  /** @type {Map<string, Record<string, string | number | null>>} */
  const extras = new Map();
  if (signals) {
    for (const e of listed) {
      extras.set(e.handle, signalValues(signals, runDir, e.profile, ratings.get(e.handle)));
    }
  }

  const rows = listed.map((e, i) => ({
    rank: i + 1,
    handle: e.handle,
    url: e.profile.url,
    status: e.evaluation.status,
    agent_judged: e.evaluation.agentJudged ? 'yes' : 'no',
    score: e.score,
    followers: e.profile.followers,
    last_post: e.profile.lastPostDate,
    days_since_post:
      e.profile.lastPostDate === null ? null : daysBetween(e.profile.lastPostDate, today),
    link_kinds: e.evaluation.linkKinds,
    bio_link: e.profile.bioLinks,
    emails: e.evaluation.contacts.emails,
    phones: e.evaluation.contacts.phones,
    bio: e.profile.bio,
    nice_met:
      e.evaluation.niceTotal > 0 ? `${e.evaluation.niceMet} of ${e.evaluation.niceTotal}` : '',
    visual_score: e.visual?.score ?? null,
    visual_note: e.visual?.note ?? null,
    checks: e.evaluation.results
      .map((r) => `${r.label}: ${verdict(r)} (${r.evidence})`)
      .join(' | '),
    ...(extras.get(e.handle) ?? {}),
  }));

  const counts = {
    visited: evaluated.length,
    qualified: qualified.length,
    unknown: unknown.length,
    rejected: byStatus('rejected').length,
    unavailable: byStatus('unavailable').length,
  };

  const csv = path.join(runDir, 'leads.csv');
  const markdown = path.join(runDir, 'leads.md');
  const links = path.join(runDir, 'links.txt');
  writeFileSync(csv, toCsv(rows, [...COLUMNS, ...signalColumns(signals)]));
  writeFileSync(links, qualified.map((e) => `${e.profile.url}\n`).join(''));
  const memory = criteria.remember
    ? rememberLeads(
        path.dirname(runDir),
        path.basename(runDir),
        listed.map((e) => e.handle),
        today,
      )
    : null;
  let text = renderMarkdown(runDir, criteria, counts, qualified, unknown, byStatus('unavailable'));
  if (signals && signalColumns(signals).length > 0 && listed.length > 0) {
    text += '\n## Extra signals\n\n';
    for (const e of listed) {
      text += `- @${e.handle}: ${signalSummary(extras.get(e.handle) ?? {})}\n`;
    }
  }
  if (memory) {
    const leads = memory.added === 1 ? 'lead was' : 'leads were';
    text +=
      `\nMemory is on: ${memory.added} new ${leads} added to ${MEMORY_FILE} ` +
      `(${memory.total} in total). Later runs with memory on skip them.\n`;
  }
  writeFileSync(markdown, text);
  return { csv, markdown, links, counts, memory };
}

/**
 * Bios and search results are written by strangers, so none of it may turn into Markdown, HTML
 * or an automatic link.
 * @param {string} text
 */
function plain(text) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\|/g, '/')
    .replace(/[\\`*_[\]]/g, '\\$&')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/:\/\//g, '\\://')
    .replace(/www\./gi, (m) => `${m.slice(0, 3)}\\.`);
}

/**
 * @param {string} runDir
 * @param {Criteria} criteria
 * @param {Record<string, number>} counts
 * @param {any[]} qualified
 * @param {any[]} unknown
 * @param {any[]} unavailable
 */
function renderMarkdown(runDir, criteria, counts, qualified, unknown, unavailable) {
  const lines = [`# Leads: ${path.basename(runDir)}`, ''];
  const request = plain(String(criteria.request ?? criteria.subject).trim());
  const stop = /[.!?]$/.test(request) ? '' : '.';
  lines.push(
    `Request: ${request}${stop} Visited ${counts.visited}: ` +
      `${counts.qualified} qualified, ${counts.unknown} need a manual look, ` +
      `${counts.rejected} rejected, ${counts.unavailable} could not be read.`,
    '',
  );

  if (qualified.length > 0) {
    lines.push('| # | Account | Score | Followers | Last post | Agent judged | Evidence |');
    lines.push('|---|---|---|---|---|---|---|');
    qualified.forEach((e, i) => {
      const passed = e.evaluation.results.filter(
        (/** @type {CheckResult} */ r) => r.level === 'must' && r.pass === true,
      );
      // A judged quote says why the account fits; a follower count does not.
      const judged = passed.filter((/** @type {CheckResult} */ r) => r.by === 'agent');
      const evidence = (judged.length > 0 ? judged : passed)
        .map((/** @type {CheckResult} */ r) => r.evidence)
        .join('; ');
      lines.push(
        `| ${i + 1} | [@${e.handle}](${e.profile.url}) | ${e.score} | ` +
          `${e.profile.followers ?? '?'} | ${e.profile.lastPostDate ?? '?'} | ` +
          `${e.evaluation.agentJudged ? 'yes' : 'no'} | ${plain(evidence)} |`,
      );
    });
    lines.push('');
  } else {
    lines.push('No account met every must check.', '');
  }

  if (unknown.length > 0) {
    lines.push('## Needs a manual look', '');
    for (const e of unknown) {
      const open = e.evaluation.results
        .filter((/** @type {CheckResult} */ r) => r.level === 'must' && r.pass === null)
        .map((/** @type {CheckResult} */ r) => plain(r.label))
        .join(', ');
      lines.push(`- [@${e.handle}](${e.profile.url}): could not confirm ${open}`);
    }
    lines.push('');
  }

  if (unavailable.length > 0) {
    lines.push('## Could not be read', '');
    for (const e of unavailable) lines.push(`- @${e.handle}`);
    lines.push('');
  }

  if (qualified.length > 0) {
    lines.push('## Links to copy', '', '```');
    lines.push(qualified.map((e) => e.profile.url).join(', '));
    lines.push('```', '');
  }
  return lines.join('\n');
}
