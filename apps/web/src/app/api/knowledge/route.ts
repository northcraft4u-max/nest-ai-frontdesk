import { NextRequest, NextResponse } from "next/server";
import { loadWorkshopConfig } from "@/lib/config";
import { getSupabaseServerClient } from "@/lib/supabase";

function chunkMarkdownText(text: string, maxChars = 700): Array<{ section: string; content: string }> {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: Array<{ section: string; content: string }> = [];
  let currentSection = "Overview";
  let buffer = "";

  for (const para of paragraphs) {
    if (para.startsWith("#")) {
      if (buffer.trim()) {
        chunks.push({ section: currentSection, content: buffer.trim() });
        buffer = "";
      }
      currentSection = para.replace(/^#+\s*/, "").slice(0, 120) || "Section";
      buffer = `${para}\n\n`;
      continue;
    }

    if ((buffer + para).length > maxChars && buffer.trim()) {
      chunks.push({ section: currentSection, content: buffer.trim() });
      buffer = `${para}\n\n`;
    } else {
      buffer += `${para}\n\n`;
    }
  }

  if (buffer.trim()) {
    chunks.push({ section: currentSection, content: buffer.trim() });
  }

  return chunks.length > 0 ? chunks : [{ section: "Overview", content: text.slice(0, maxChars) }];
}

async function createEmbedding(input: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey && !apiKey.startsWith("your_")) {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "text-embedding-3-small",
        input
      })
    });

    if (res.ok) {
      const json = await res.json();
      const emb = json?.data?.[0]?.embedding;
      if (Array.isArray(emb) && emb.length === 1536) {
        return emb;
      }
    }
  }

  const vec = new Array<number>(1536).fill(0);
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    vec[(code * 17 + i * 31) % 1536] += (code % 13) / 13;
  }
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

export async function GET() {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ documents: [], unanswered: [] });
  }

  const [{ data: documents }, { data: unanswered }] = await Promise.all([
    supabase
      .from("knowledge_documents")
      .select("id, client_id, project, title, source_filename, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("unanswered_questions")
      .select("id, question, session_id, created_at")
      .order("created_at", { ascending: false })
      .limit(25)
  ]);

  return NextResponse.json({
    documents: documents || [],
    unanswered: unanswered || []
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const title: string = body.title;
    const sourceFilename: string = body.source_filename || `${title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.md`;
    const content: string = body.content;

    if (!title || !content) {
      return NextResponse.json({ error: "title and content are required" }, { status: 400 });
    }

    const config = loadWorkshopConfig();
    const supabase = getSupabaseServerClient();

    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase is not configured yet in apps/web/.env.local" },
        { status: 400 }
      );
    }

    const { data: doc, error: docError } = await supabase
      .from("knowledge_documents")
      .insert({
        client_id: config.client_id,
        project: config.project_key,
        title,
        source_filename: sourceFilename,
        content
      })
      .select("*")
      .single();

    if (docError || !doc) {
      return NextResponse.json({ error: docError?.message || "Failed to create document" }, { status: 500 });
    }

    const sections = chunkMarkdownText(content);
    const chunkRows = [];

    for (let idx = 0; idx < sections.length; idx++) {
      const sec = sections[idx];
      const embedding = await createEmbedding(`${title} - ${sec.section}\n${sec.content}`);
      chunkRows.push({
        document_id: doc.id,
        client_id: config.client_id,
        project: config.project_key,
        doc_title: title,
        section_title: sec.section,
        chunk_index: idx,
        chunk_text: sec.content,
        embedding
      });
    }

    const { error: chunkError } = await supabase.from("knowledge_chunks").insert(chunkRows);
    if (chunkError) {
      return NextResponse.json({ error: chunkError.message }, { status: 500 });
    }

    return NextResponse.json({
      document: doc,
      chunksCreated: chunkRows.length
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to index knowledge document";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
