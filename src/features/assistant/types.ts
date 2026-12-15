import type { LanguageCode } from '../../i18n/languages';

export const MAX_QUESTION_LENGTH = 500;
export const MIN_QUESTION_LENGTH = 3;

export interface VerifiedChunk {
  chunkId: string;
  clauseId: string | null;
  versionId: string;
  instrumentId: string;
  instrumentSlug: string;
  instrumentTitle: string;
  versionLabel: string | null;
  clauseNumber: string | null;
  clauseHeading: string | null;
  content: string;
  pageStart: number | null;
  pageEnd: number | null;
  sourceUrl: string;
  sourceTitle: string;
}

export interface AssistantCitation {
  chunkId: string;
  clauseId: string | null;
  instrumentSlug: string;
  instrumentTitle: string;
  versionLabel: string | null;
  clauseNumber: string | null;
  clauseHeading: string | null;
  pageStart: number | null;
  sourceUrl: string;
  sourceTitle: string;
  excerpt: string;
}

export interface AssistantResponse {
  abstained: boolean;
  answer: string;
  citations: AssistantCitation[];
  translationNotice: boolean;
  municipalitySlug: string;
  language: LanguageCode;
}

export interface LlmGroundedResult {
  abstained: boolean;
  answer: string;
  citedChunkIds: string[];
}

export interface LlmProvider {
  readonly name: string;
  answerFromEvidence(params: {
    question: string;
    municipalityName: string;
    language: LanguageCode;
    evidence: VerifiedChunk[];
  }): Promise<LlmGroundedResult>;
}
