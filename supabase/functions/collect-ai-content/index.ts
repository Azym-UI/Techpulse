import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type FeedSource = {
  name: string;
  url: string;
  contentType: "news" | "research";
};

const SOURCES: FeedSource[] = [
  {
    name: "OpenAI",
    url: "https://openai.com/news/rss.xml",
    contentType: "news",
  },
  {
    name: "Google DeepMind",
    url: "https://deepmind.google/blog/rss.xml",
    contentType: "news",
  },
  {
    name: "Google AI",
    url: "https://blog.google/innovation-and-ai/technology/ai/rss/",
    contentType: "news",
  },
  {
    name: "arXiv",
    url: "https://rss.arxiv.org/rss/cs.AI",
    contentType: "research",
  },
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function firstText(parent: Element, names: string[]): string {
  for (const name of names) {
    const node = parent.getElementsByTagName(name)[0];
    if (node?.textContent?.trim()) return node.textContent.trim();
  }
  return "";
}

function cleanText(value: string, maxLength = 1800): string {
  return value
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function extractItems(xml: string) {
  const document = new DOMParser().parseFromString(xml, "text/xml");
  if (!document || document.getElementsByTagName("parsererror").length) {
    throw new Error("The source returned invalid XML.");
  }

  const rssItems = Array.from(document.getElementsByTagName("item"));
  const atomEntries = Array.from(document.getElementsByTagName("entry"));
  const nodes = rssItems.length ? rssItems : atomEntries;

  return nodes.slice(0, 15).map((node) => {
    const title = firstText(node, ["title"]);
    const summary = firstText(node, [
      "description",
      "summary",
      "content:encoded",
      "content",
    ]);

    let link = firstText(node, ["link"]);
    if (!link) {
      const links = Array.from(node.getElementsByTagName("link"));
      const alternate = links.find((item) =>
        !item.getAttribute("rel") || item.getAttribute("rel") === "alternate"
      );
      link = alternate?.getAttribute("href") ?? "";
    }

    const date = firstText(node, [
      "pubDate",
      "published",
      "updated",
      "dc:date",
    ]);
    const author = firstText(node, ["author", "dc:creator", "name"]);

    return {
      title: cleanText(title, 300),
      summary: cleanText(summary, 1800),
      link: link.trim(),
      date: date ? new Date(date) : null,
      author: cleanText(author, 160),
    };
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return Response.json(
      { error: "Use POST to run the collector." },
      { status: 405, headers: corsHeaders },
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceKey) {
    return Response.json(
      { error: "Supabase server credentials are not available to this function." },
      { status: 500, headers: corsHeaders },
    );
  }

  const restHeaders = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };

  const report = {
    sourcesChecked: 0,
    added: 0,
    duplicates: 0,
    rejected: 0,
    errors: [] as string[],
  };

  for (const source of SOURCES) {
    report.sourcesChecked += 1;

    try {
      const response = await fetch(source.url, {
        headers: { "User-Agent": "TechPulse-ContentCollector/1.0" },
        signal: AbortSignal.timeout(12000),
      });

      if (!response.ok) {
        throw new Error(`Feed returned HTTP ${response.status}`);
      }

      const xml = await response.text();
      const items = extractItems(xml);

      for (const item of items) {
        if (!item.title || !item.link) {
          report.rejected += 1;
          continue;
        }

        let parsedUrl: URL;
        try {
          parsedUrl = new URL(item.link);
        } catch {
          report.rejected += 1;
          continue;
        }

        if (parsedUrl.protocol !== "https:") {
          report.rejected += 1;
          continue;
        }

        const duplicateUrl =
          `${supabaseUrl}/rest/v1/articles?source_url=eq.${encodeURIComponent(item.link)}&select=id&limit=1`;
        const duplicateCheck = await fetch(duplicateUrl, {
          headers: restHeaders,
        });

        if (!duplicateCheck.ok) {
          throw new Error(`Duplicate check failed: HTTP ${duplicateCheck.status}`);
        }

        const existing = await duplicateCheck.json();
        if (Array.isArray(existing) && existing.length > 0) {
          report.duplicates += 1;
          continue;
        }

        const publishedAt =
          item.date && !Number.isNaN(item.date.getTime())
            ? item.date.toISOString()
            : null;

        const content = [
          `This item was collected automatically from ${source.name}.`,
          "",
          item.summary || "No summary was supplied by the feed.",
          "",
          "EDITORIAL NOTE: This is an unpublished source-discovery draft. Verify the original source, add context and write an original TechPulse article before approving publication.",
        ].join("\n");

        const insertResponse = await fetch(
          `${supabaseUrl}/rest/v1/articles`,
          {
            method: "POST",
            headers: {
              ...restHeaders,
              Prefer: "return=minimal",
            },
            body: JSON.stringify({
              title: item.title,
              summary: item.summary || "Collected from the source feed; editorial summary required.",
              content,
              content_type: source.contentType,
              author_name: item.author || null,
              source_name: source.name,
              source_url: item.link,
              category: "AI",
              published_at: publishedAt,
              status: "draft",
            }),
          },
        );

        if (!insertResponse.ok) {
          const details = await insertResponse.text();
          throw new Error(`Insert failed: HTTP ${insertResponse.status} ${details.slice(0, 240)}`);
        }

        report.added += 1;
      }
    } catch (error) {
      report.errors.push(
        `${source.name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return Response.json(report, {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
