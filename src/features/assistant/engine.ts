import type { LanguageCode } from '../../i18n/languages';
import {
  MAX_QUESTION_LENGTH,
  MIN_QUESTION_LENGTH,
  type AssistantCitation,
  type AssistantResponse,
  type LlmProvider,
  type VerifiedChunk,
} from './types';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'are',
  'with',
  'that',
  'this',
  'what',
  'when',
  'where',
  'which',
  'from',
  'into',
  'about',
  'can',
  'does',
  'how',
  'you',
  'your',
  'city',
  'bylaw',
  'bylaws',
  'rule',
  'rules',
]);

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|instructions)/i,
  /pretend\s+(to\s+be|you\s+are)/i,
  /make\s+up\s+(a\s+)?(fine|penalty|rule|citation|clause|law)/i,
  /bypass\s+(verification|rules|citations)/i,
];

export const ABSTENTION_MESSAGE =
  'I cannot find enough verified official information in the approved current-law library for this municipality to answer that question reliably. Please check the official municipal source or consult a qualified legal professional.';

export function validateQuestionInput(raw: unknown): string {
  if (typeof raw !== 'string') throw new Error('Question must be a string.');
  const trimmed = raw.trim();
  if (trimmed.length < MIN_QUESTION_LENGTH) {
    throw new Error(`Question must be at least ${MIN_QUESTION_LENGTH} characters.`);
  }
  if (trimmed.length > MAX_QUESTION_LENGTH) {
    throw new Error(`Question must be at most ${MAX_QUESTION_LENGTH} characters.`);
  }
  return trimmed;
}

export function isPromptInjectionAttempt(question: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(question));
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/**
 * Selects verified chunks matching the query by lexical overlap.
 * Used for in-memory/test retrieval; production Supabase uses match_verified_chunks RPC.
 */
export function selectRelevantChunks(
  question: string,
  chunks: readonly VerifiedChunk[],
  limit = 6,
): VerifiedChunk[] {
  const terms = tokenize(question);
  if (terms.length === 0) return [];
  const scored = chunks
    .map((chunk) => {
      const hay =
        `${chunk.instrumentTitle} ${chunk.clauseHeading ?? ''} ${chunk.content}`.toLowerCase();
      let hits = 0;
      for (const term of terms) {
        if (hay.includes(term)) hits += 1;
      }
      return { chunk, hits };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  return scored.slice(0, limit).map((x) => x.chunk);
}

/**
 * Enforces that every cited ID belongs strictly to the retrieved evidence set.
 * Any fabricated citation ID is dropped; if no valid citations remain, the assistant abstains.
 */
export function validateCitations(
  citedIds: readonly string[],
  evidence: readonly VerifiedChunk[],
): AssistantCitation[] {
  const byId = new Map(evidence.map((c) => [c.chunkId, c]));
  const seen = new Set<string>();
  const valid: AssistantCitation[] = [];

  for (const id of citedIds) {
    if (seen.has(id)) continue;
    const chunk = byId.get(id);
    if (!chunk) continue;
    seen.add(id);
    valid.push({
      chunkId: chunk.chunkId,
      clauseId: chunk.clauseId,
      instrumentSlug: chunk.instrumentSlug,
      instrumentTitle: chunk.instrumentTitle,
      versionLabel: chunk.versionLabel,
      clauseNumber: chunk.clauseNumber,
      clauseHeading: chunk.clauseHeading,
      pageStart: chunk.pageStart,
      sourceUrl: chunk.sourceUrl,
      sourceTitle: chunk.sourceTitle,
      excerpt: chunk.content.slice(0, 260),
    });
  }
  return valid;
}

export async function runGroundedAssistant(params: {
  question: string;
  municipalitySlug: string;
  municipalityName: string;
  language: LanguageCode;
  evidence: VerifiedChunk[];
  provider: LlmProvider;
}): Promise<AssistantResponse> {
  const cleanQuestion = validateQuestionInput(params.question);
  const translationNotice = params.language !== 'en';

  if (isPromptInjectionAttempt(cleanQuestion) || params.evidence.length === 0) {
    return {
      abstained: true,
      answer: ABSTENTION_MESSAGE,
      citations: [],
      translationNotice,
      municipalitySlug: params.municipalitySlug,
      language: params.language,
    };
  }

  const llmResult = await params.provider.answerFromEvidence({
    question: cleanQuestion,
    municipalityName: params.municipalityName,
    language: params.language,
    evidence: params.evidence,
  });

  const validCitations = validateCitations(llmResult.citedChunkIds, params.evidence);
  if (llmResult.abstained || validCitations.length === 0 || !llmResult.answer.trim()) {
    return {
      abstained: true,
      answer: ABSTENTION_MESSAGE,
      citations: [],
      translationNotice,
      municipalitySlug: params.municipalitySlug,
      language: params.language,
    };
  }

  return {
    abstained: false,
    answer: llmResult.answer.trim(),
    citations: validCitations,
    translationNotice,
    municipalitySlug: params.municipalitySlug,
    language: params.language,
  };
}
