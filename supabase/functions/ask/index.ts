// Supabase Edge Function for Milestone E civic assistant (matches /api/ask contract).
// Deploy with: supabase functions deploy ask --no-verify-jwt (rate-limited, read-only public endpoint).
// Required secrets: SUPABASE_URL, SUPABASE_ANON_KEY, GEMINI_API_KEY.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const MAX_QUESTION_LENGTH = 500;
const MIN_QUESTION_LENGTH = 3;
const ABSTENTION_MESSAGE =
  'I cannot find enough verified official information in the approved current-law library for this municipality to answer that question reliably.';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400 });
  }

  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const municipalityId = typeof body.municipalityId === 'string' ? body.municipalityId.trim() : '';
  const municipalitySlug =
    typeof body.municipalitySlug === 'string' ? body.municipalitySlug.trim() : '';
  const language = typeof body.language === 'string' ? body.language : 'en';

  if (
    question.length < MIN_QUESTION_LENGTH ||
    question.length > MAX_QUESTION_LENGTH ||
    !municipalityId ||
    !municipalitySlug
  ) {
    return new Response(JSON.stringify({ error: 'Invalid question or municipality' }), {
      status: 400,
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const geminiKey = Deno.env.get('GEMINI_API_KEY') ?? '';

  const db = createClient(supabaseUrl, supabaseKey);
  const { data: chunks, error } = await db.rpc('match_verified_chunks', {
    p_municipality_id: municipalityId,
    p_query: question,
    p_limit: 6,
  });

  if (error) {
    return new Response(JSON.stringify({ error: 'Retrieval error' }), { status: 502 });
  }
  if (!chunks || chunks.length === 0) {
    return new Response(
      JSON.stringify({
        abstained: true,
        answer: ABSTENTION_MESSAGE,
        citations: [],
        translationNotice: language !== 'en',
        municipalitySlug,
        language,
      }),
      { headers: { 'Content-Type': 'application/json' } },
    );
  }
  if (!geminiKey) {
    return new Response(JSON.stringify({ error: 'GEMINI_API_KEY secret missing' }), {
      status: 503,
    });
  }

  const evidenceBlock = chunks
    .map(
      (c: Record<string, unknown>) =>
        `[CHUNK_ID=${String(c.chunk_id)}] ${String(c.instrument_title)} | Clause ${String(c.clause_number ?? 'N/A')}\n${String(c.content)}`,
    )
    .join('\n\n');

  const geminiRes = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: 'Answer ONLY from the provided verified chunks. Cite exact CHUNK_ID values in citedChunkIds. If insufficient, set abstained=true.',
            },
          ],
        },
        contents: [{ parts: [{ text: `Question: ${question}\n\n${evidenceBlock}` }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    },
  );

  const geminiJson = await geminiRes.json();
  const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
  const parsed = JSON.parse(rawText) as {
    abstained?: boolean;
    answer?: string;
    citedChunkIds?: string[];
  };
  const byId = new Map(chunks.map((c: Record<string, unknown>) => [String(c.chunk_id), c]));
  const validCitations = (parsed.citedChunkIds ?? [])
    .map((id) => byId.get(id))
    .filter((c): c is Record<string, unknown> => Boolean(c))
    .map((c) => ({
      chunkId: String(c.chunk_id),
      clauseId: c.clause_id ? String(c.clause_id) : null,
      instrumentSlug: String(c.instrument_slug),
      instrumentTitle: String(c.instrument_title),
      versionLabel: c.version_label ? String(c.version_label) : null,
      clauseNumber: c.clause_number ? String(c.clause_number) : null,
      clauseHeading: c.clause_heading ? String(c.clause_heading) : null,
      pageStart: typeof c.page_start === 'number' ? c.page_start : null,
      sourceUrl: String(c.source_url),
      sourceTitle: String(c.source_title),
      excerpt: String(c.content).slice(0, 260),
    }));

  const abstained = Boolean(parsed.abstained) || validCitations.length === 0;
  return new Response(
    JSON.stringify({
      abstained,
      answer: abstained ? ABSTENTION_MESSAGE : String(parsed.answer ?? ''),
      citations: abstained ? [] : validCitations,
      translationNotice: language !== 'en',
      municipalitySlug,
      language,
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
});
