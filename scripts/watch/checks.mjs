/**
 * The checks themselves. Each returns { findings, checked, skipped }.
 *
 * A finding means "a human should look at this". None of these ever edit data —
 * the whole design is that automation detects and proposes, and a person merges,
 * because the atlas's value is that a human decided each field was sourced.
 */
import { get, ogTitle, arxivId, isPdf, INCONCLUSIVE, systemic } from "./lib.mjs";

/**
 * Every outbound citation still resolves, and still points at what we said it did.
 * A dead report link is a small problem; a live link that now points somewhere else
 * is a much larger one, which is why the title is compared rather than the status.
 */
export async function checkLinks(maps) {
  const targets = [];
  for (const [model, r] of Object.entries(maps.REPORTS)) targets.push({ model, url: r.url, kind: "report" });
  for (const [model, repo] of Object.entries(maps.HF_LINKS))
    targets.push({ model, url: `https://huggingface.co/${repo}`, kind: "weights", repo });

  // Fetch each distinct URL once. Several models legitimately cite one page — the
  // three GPT-5.6 variants share an OpenAI announcement — and fetching it per model
  // both triples the requests and lets a rate-limiting host answer differently each
  // time: one run returned 404 twice and 403 once for that single URL, reported as
  // two dead links plus one unreachable target rather than one page nobody could
  // judge. One request, one verdict, all the models that share it named together.
  const byUrl = new Map();
  for (const t of targets) {
    if (!byUrl.has(t.url)) byUrl.set(t.url, []);
    byUrl.get(t.url).push(t);
  }

  const findings = [];
  let checked = 0, skipped = 0;
  const results = [];
  for (const [url, group] of byUrl) results.push({ t: group[0], group, res: await get(url) });

  const blocked = systemic(results.map((r) => r.res));
  if (blocked) return { findings: [], checked: 0, skipped: results.length, blocked };

  for (const { t, group, res } of results) {
    if (INCONCLUSIVE.has(res.status)) { skipped++; continue; }
    checked++;
    const title = ogTitle(res.body);
    const who = group.map((g) => g.model).join(", ");
    if (!res.ok) {
      findings.push({ subject: `${who} (${t.kind})`, url: t.url,
        detail: `HTTP ${res.status}` });
      continue;
    }
    // HF serves a 404 body under a 401 for missing repos; the title is the tell.
    if (t.kind === "weights") {
      const wanted = t.repo.split("/").pop().toLowerCase();
      if (!title || !title.toLowerCase().includes(wanted.slice(0, 8))) {
        findings.push({ subject: `${who} (weights)`, url: t.url,
          detail: `og:title is ${title ? `"${title}"` : "missing"}, which does not look like \`${t.repo}\` — the repo may have moved or been withdrawn` });
      }
    } else if (!title && !isPdf(res)) {
      findings.push({ subject: `${who} (report)`, url: t.url,
        detail: "page returned 200 but carries no title; may have become a redirect or a shell" });
    }
  }
  return { findings, checked, skipped };
}

/**
 * Resolve every arXiv id against the arXiv API and compare the paper's real title
 * with the label the atlas shows. A citation pointing at the wrong paper is worse
 * than no citation, and it is invisible on the page.
 */
/**
 * Words that appear in our labels because of how a label is written, not because of
 * what it cites. Matching on these would let any label pass against any paper.
 */
const LABEL_NOISE = new Set(["arxiv", "tech", "technical", "report", "paper", "preprint", "model", "card"]);

/**
 * Citations where the label and the title genuinely share nothing, and a human has
 * confirmed the pairing is right anyway. Mamba-2's paper is titled "Transformers are
 * SSMs"; no string comparison will ever reconcile those two, and re-reporting it
 * every morning is how a watcher gets muted. Each entry records who resolved it and
 * when, so a stale exemption can be re-checked rather than trusted forever.
 */
const RESOLVED = new Map([
  ["2405.21060", 'cited as Mamba-2; the paper is titled "Transformers are SSMs" (resolved by hand 2026-08-13)'],
]);

/** Distinctive tokens of a string: what is left once noise and version numbers go. */
const tokens = (s) =>
  s.toLowerCase().split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !LABEL_NOISE.has(w));

export async function checkCitations(maps) {
  const cites = new Map();
  const add = (label, url) => { const id = arxivId(url); if (id && !cites.has(id)) cites.set(id, label); };
  for (const v of Object.values(maps.REPORTS)) add(v.label, v.url);
  for (const v of Object.values(maps.ATTENTION_INFO)) if (v.paper) add(v.paper.label, v.paper.url);
  for (const arr of Object.values(maps.ARCH_PAPERS)) for (const p of arr) add(p.label, p.url);
  for (const p of maps.POSITIONAL_PAPERS) add(p.label, p.url);

  const findings = [];
  let checked = 0, skipped = 0;
  const results = [];
  for (const [id, label] of cites)
    // https, not http: the http endpoint 301s to it, costing a round trip per id.
    results.push({ id, label, res: await get(`https://export.arxiv.org/api/query?id_list=${id}`) });

  const blocked = systemic(results.map((r) => r.res));
  if (blocked) return { findings: [], checked: 0, skipped: results.length, blocked };

  for (const { id, label, res } of results) {
    if (INCONCLUSIVE.has(res.status)) { skipped++; continue; }
    checked++;
    const m = res.body.match(/<entry>[\s\S]*?<title>([\s\S]*?)<\/title>/);
    if (!m) {
      findings.push({ subject: `arXiv:${id}`, url: `https://arxiv.org/abs/${id}`,
        detail: `no such paper in the arXiv API — cited here as "${label}"` });
      continue;
    }
    const real = m[1].replace(/\s+/g, " ").trim();
    if (RESOLVED.has(id)) continue;
    // Compare in both directions. Matching only the title's long words against the
    // label missed the one token that identifies the paper — "GQA" is three letters,
    // "Kimi K3" is two short ones — so every correct-but-terse citation was reported:
    // the GQA, GLM-5 and Kimi K3 entries were all flagged while pointing at exactly
    // the right paper. A label is wrong only when nothing distinctive is shared
    // either way.
    const words = real.toLowerCase().split(/\W+/).filter((w) => w.length > 4);
    const lab = label.toLowerCase();
    const overlap = words.filter((w) => lab.includes(w)).length
      + tokens(label).filter((w) => real.toLowerCase().includes(w)).length;
    if (words.length && overlap === 0) {
      findings.push({ subject: `arXiv:${id}`, url: `https://arxiv.org/abs/${id}`,
        detail: `cited as "${label}" but the paper is titled "${real}" — no shared terms, so check this is the intended reference` });
    }
  }
  return { findings, checked, skipped };
}

/**
 * SPECS is meant to be regenerated from each model's config.json rather than typed.
 * This checks it still matches the file it came from — a lab can and does re-upload
 * a corrected config after release.
 */
export async function checkSpecs(maps) {
  const findings = [];
  let checked = 0, skipped = 0;
  const seen = [];
  const num = (s) => (s == null ? null : Number(String(s).replace(/[^\d.]/g, "")) || null);

  for (const [model, repo] of Object.entries(maps.HF_LINKS)) {
    const spec = maps.SPECS[model];
    if (!spec) continue;
    const res = await get(`https://huggingface.co/${repo}/raw/main/config.json`);
    seen.push(res);
    if (INCONCLUSIVE.has(res.status) || !res.ok) { skipped++; continue; }
    let cfg;
    try { cfg = JSON.parse(res.body); } catch { skipped++; continue; }
    checked++;

    const text = cfg.text_config || cfg;   // multimodal configs nest the LM
    const cmp = [
      ["vocab", num(spec.vocab), text.vocab_size],
      ["layers", num(spec.layers), text.num_hidden_layers],
      ["hidden", num(spec.hidden), text.hidden_size],
    ];
    for (const [field, ours, theirs] of cmp) {
      if (ours == null || theirs == null) continue;
      if (ours !== theirs) {
        findings.push({ subject: `${model}.${field}`,
          url: `https://huggingface.co/${repo}/blob/main/config.json`,
          detail: `atlas says ${ours}, config.json now says ${theirs}` });
      }
    }
    // Fields the atlas does not yet carry but the config publishes — the backlog.
    const missing = [];
    if (text.rms_norm_eps != null && !spec.norm) missing.push("norm type");
    if (text.hidden_act && !spec.activation) missing.push(`activation (${text.hidden_act})`);
    if (text.intermediate_size && !spec.ffn) missing.push(`FFN size (${text.intermediate_size})`);
    if (text.head_dim && !spec.headDim) missing.push(`head_dim (${text.head_dim})`);
    if (missing.length) {
      findings.push({ subject: `${model} (new fields available)`,
        url: `https://huggingface.co/${repo}/blob/main/config.json`,
        detail: `config.json publishes ${missing.join(", ")} — not yet recorded` });
    }
  }
  const blocked = systemic(seen);
  if (blocked) return { findings: [], checked: 0, skipped: seen.length, blocked };
  return { findings, checked, skipped };
}

/**
 * Where a lab sits, and where the line between the two tiers falls.
 *
 * The atlas already grades every row `Frontier`, `Mid` or `SLM`, and the two
 * scheduled runs are that same axis: the daily run watches the handful of labs
 * training at the frontier, the weekly one watches everyone else plus the small
 * models the frontier labs ship on the side. Splitting them is what keeps the
 * daily issue short enough to act on — one run over all eighteen orgs filed 35
 * leads on 2026-08-20 and a list that long gets skimmed, not worked.
 */
const FRONTIER_ORGS = [
  "Qwen", "deepseek-ai", "moonshotai", "zai-org", "meta-llama", "meta-models", "google", "openai", "xai-org",
  // meta-models is where Meta has published since the Muse line began. Muse Spark
  // Open, an 816B flagship, went up there on 15 October 2026 and the daily sweep did
  // not see it, because this list still named only meta-llama, which has been silent
  // since April 2025. The weekly sweep covers the org through Muse Glimmer's link, but
  // weekly is the wrong cadence for a frontier lab's flagship.
];

const OTHER_ORGS = [
  "nvidia", "mistralai", "microsoft", "CohereLabs", "MiniMaxAI", "sarvamai",
  "HuggingFaceTB", "allenai", "ibm-granite", "upstage", "inclusionAI",
  "Motif-Technologies", "LiquidAI", "Kwaipilot", "ornith-ai", "dots-studio",
];

/**
 * Any lab the atlas already links weights for is watched, whether or not someone
 * remembered to add it to the list above.
 *
 * Motif is why this exists. The table carried two Motif models for weeks while
 * `Motif-Technologies` was in neither array, so the org that shipped them was
 * never once polled — the GA release was caught by the leaderboard instead, and
 * only because Artificial Analysis happened to rate it. A curated list silently
 * stops covering the labs you actually track; deriving it from HF_LINKS cannot.
 */
const orgsFromAtlas = (maps) =>
  [...new Set(Object.values(maps.HF_LINKS).map((r) => r.split("/")[0]))];

/**
 * A frontier lab ships small models too — Gemma, Qwen's 27B, gpt-oss — and those
 * belong in the weekly pass, not the daily one. Total parameters is the only scale
 * signal Hugging Face publishes in a listing call, and 100B is where this table's
 * own `Frontier` rows start: the smallest is DeepSeek V4 Flash at 284B, the largest
 * `Mid` row is well under it.
 *
 * The threshold only ever *demotes*, never promotes. A 560B model from a lab outside
 * the frontier list is still the weekly run's business, not the daily one's — the
 * first cut of this gated on size alone and NVIDIA's 560B Nemotron teachers fell
 * through both runs, watched by neither. A repo that publishes no parameter count is
 * judged by its lab alone, because a missed frontier release costs more than a lead
 * that turns out to be a 7B checkpoint.
 */
const FRONTIER_MIN_PARAMS = 100e9;

/** Language models, including the natively multimodal ones. */
const LM_PIPELINES = new Set(["text-generation", "image-text-to-text"]);

/** Quantisations, repackaged builds and speculative-decoding drafts of a model. */
const REPACKAGED = /-(gguf|awq|gptq|mlx|int2|int4|int8|fp4|fp8|fp16|bf16|mxfp4|mxfp8|nvfp4|nvfp8|w4a16|w8a8|[248]bit|bnb|onnx|dspark|dflash|eagle)\b|-executorch|^(eagle3|dflash|dspark)_/i;

/**
 * The other half of a release, rather than a different model.
 *
 * Labs ship `-base` beside the instruct model and `-fp4` beside the bf16 one. The
 * old rule tried to spot these by splitting the id on its first hyphen, which for
 * `inclusionAI/Ling-3.0-flash-base` yields `inclusionai/ling` and matches nothing.
 * Stripping the suffix and asking whether what remains is a repo we already link
 * is the test that actually works.
 */
const VARIANT_SUFFIX = /-(base|instruct|chat|thinking|reasoning|preview|fp4|fp8|mxfp4|nvfp4)$/i;

/**
 * New releases from the labs already in the atlas. Hugging Face's model API is the
 * cheapest reliable signal: a lab that ships open weights lists them there long
 * before anyone writes it up.
 *
 * `expand[]=safetensors` returns the parameter count in the same listing request,
 * which is what makes the tier split free — no per-repo follow-up call.
 */
export async function watchReleases(maps, { tier = "frontier", sinceDays = 45 } = {}) {
  const curated = tier === "frontier" ? FRONTIER_ORGS : [...FRONTIER_ORGS, ...OTHER_ORGS];
  // Frontier stays exactly the named labs; the weekly pass also sweeps every org
  // the atlas links, so a lab cannot be carried here and unwatched at once.
  const orgs = tier === "frontier"
    ? curated
    : [...new Set([...curated, ...orgsFromAtlas(maps)].map((o) => o))];
  const known = new Set(Object.values(maps.HF_LINKS).map((r) => r.toLowerCase()));
  const cutoff = Date.now() - sinceDays * 864e5;
  const hits = [];
  let checked = 0, skipped = 0;
  const seen = [];

  for (const org of orgs) {
    const res = await get(
      `https://huggingface.co/api/models?author=${encodeURIComponent(org)}&sort=createdAt&direction=-1&limit=50`
      + `&expand[]=safetensors&expand[]=pipeline_tag&expand[]=createdAt&expand[]=downloads`,
      { headers: { accept: "application/json" } });
    seen.push(res);
    if (INCONCLUSIVE.has(res.status) || !res.ok) { skipped++; continue; }
    checked++;
    let list;
    try { list = JSON.parse(res.body); } catch { continue; }
    const frontierLab = FRONTIER_ORGS.includes(org);
    for (const m of list) {
      const id = String(m.modelId || m.id || "");
      if (!id || known.has(id.toLowerCase())) continue;
      const created = Date.parse(m.createdAt || m.lastModified || "");
      if (!created || created < cutoff) continue;
      // The atlas tracks language models; everything else is another site's job.
      // Without this the check reported embeddings, ASR, vision, DNA and music
      // models beside the LLMs. pipeline_tag is set by the lab, so it is the one
      // filter that does not guess from the name.
      if (!LM_PIPELINES.has(m.pipeline_tag)) continue;
      // Skip the long tail of quantisations, repackaged builds and finetunes of
      // things we already have: -NVFP4/-DSpark/-BF16 builds ship as separate
      // repos beside the model itself, and the model is the finding, not its
      // fifth container format.
      if (REPACKAGED.test(id)) continue;
      if (/-lora\b|-adapter\b/i.test(id)) continue;
      // `X-base` where `X` is already linked here is that model's other half.
      let stem = id;
      while (VARIANT_SUFFIX.test(stem)) stem = stem.replace(VARIANT_SUFFIX, "");
      if (stem !== id && known.has(stem.toLowerCase())) continue;
      // A dated snapshot of a repo the atlas already links is not a new model.
      // DeepSeek ships `DeepSeek-V4-Pro-0813` beside `DeepSeek-V4-Pro`, and filing
      // it every morning for the rest of the year is how a watcher gets muted. What
      // matters about a refreshed checkpoint is whether its numbers moved, and the
      // board check answers that from the score rather than from the repo name.
      if (known.has(id.replace(/-\d{4}$/, "").toLowerCase())) continue;
      // Which run this belongs to: a frontier lab's flagship is the daily pass,
      // everything else is the weekly one. A quantised repo's parameter total counts
      // tensors, not weights, so it is meaningless — but those are already gone.
    const params = m.safetensors?.total ?? null;
      const isFlagship = params == null || params >= FRONTIER_MIN_PARAMS;
      if ((tier === "frontier") !== (frontierLab && isFlagship)) continue;
      hits.push({ id, org, created, params, downloads: m.downloads ?? 0 });
    }
  }

  const blocked = systemic(seen);
  if (blocked) return { findings: [], checked: 0, skipped: seen.length, blocked };

  // Cap the list by what people are actually downloading, then present it in name
  // order. This used to sort by name and cut at the cap, which on 28 December 2026
  // kept 30 Ai2 and inclusionAI repos and silently dropped every org after "i":
  // Mistral 5, MiniCPM5 and Hy4.1 flash never appeared. Whatever is cut is now said.
  const cap = tier === "frontier" ? 15 : 30;
  const all = collapseSiblings(hits).sort((a, b) => b.downloads - a.downloads);
  const findings = all.slice(0, cap).sort((a, b) => a.subject.localeCompare(b.subject));
  if (all.length > cap) {
    findings.push({ subject: `${all.length - cap} more release(s) not listed`, url: "https://huggingface.co/models",
      detail: `the list is capped at ${cap} and keeps the most-downloaded; the rest were: ${all.slice(cap).map((f) => f.subject).join(", ")}` });
  }
  return { findings, checked, skipped };
}

/**
 * One release, one finding.
 *
 * A single launch lands as a row of near-identical repos — the five
 * `Nemotron-Labs-Teacher-{Chat,STEM,…}` variants published the same morning at the
 * same 560B — and filing one lead each buries the four other things the run found.
 * Siblings of a release share an exact parameter total and a publication day, which
 * no two genuinely different models do, so that pair is the grouping key; the
 * finding is named for what they have in common and names the rest.
 */
function collapseSiblings(hits) {
  const groups = new Map();
  for (const h of hits) {
    const day = new Date(h.created).toISOString().slice(0, 10);
    const key = `${h.org}|${h.params ?? "?"}|${day}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...h, day });
  }

  const out = [];
  for (const group of groups.values()) {
    group.sort((a, b) => a.id.localeCompare(b.id));
    const [first] = group;
    const size = first.params ? `${(first.params / 1e9).toFixed(0)}B params` : "parameter count not published";
    const downloads = group.reduce((n, g) => n + g.downloads, 0);
    const rest = group.length > 1
      ? ` — and ${group.length - 1} sibling repo(s) published the same day at the same size: ${group.slice(1).map((g) => g.id.split("/").pop()).join(", ")}`
      : "";
    out.push({
      downloads,
      subject: group.length > 1 ? `${commonPrefix(group.map((g) => g.id))}*` : first.id,
      url: `https://huggingface.co/${first.id}`,
      detail: `published ${first.day}, ${size}, ${downloads} downloads — not in the atlas${rest}`,
    });
  }
  return out;
}

/** The shared head of a group of repo ids, trimmed back to a separator. */
function commonPrefix(ids) {
  let i = 0;
  while (i < ids[0].length && ids.every((id) => id[i] === ids[0][i])) i++;
  return ids[0].slice(0, i).replace(/[-_ ]+$/, "") || ids[0];
}

/**
 * The hub itself, with no list of labs at all.
 *
 * Every other release check starts from a list of orgs somebody wrote down, which
 * means it can only ever find the labs already known. That is exactly backwards for
 * the question "who shipped something we have not heard of": Ling, Ornith, Liquid
 * AI, Kwaipilot and dots-studio were all invisible here on 2026-08-27 — not filtered
 * out, never queried — while community re-uploads of models the atlas already had
 * were the only thing the org sweep would have surfaced from those weeks.
 *
 * So this asks Hugging Face for the most-liked recent text models across the whole
 * hub and subtracts what we already know.
 *
 * Likes alone would be the wrong gate, and Ornith is why. Its 397B flagship had 84
 * likes against the 35B sibling's 486 — a big model is liked by the people who can
 * run it, which is not many, while its downloads ran to six figures. Ranking the
 * hub by approval systematically demotes exactly the frontier-scale releases this
 * table exists for. Either signal admits a model; downloads alone would let mirrors
 * and CI traffic in, so both gates are kept and neither is trusted on its own.
 */
const HUB_MIN_LIKES = 60;
const HUB_MIN_DOWNLOADS = 20000;

export async function discoverHub(maps, { tier = "frontier", sinceDays = 45 } = {}) {
  const known = new Set(Object.values(maps.HF_LINKS).map((r) => r.toLowerCase()));
  const cutoff = Date.now() - sinceDays * 864e5;
  const seen = new Map();
  const responses = [];

  // Three orderings because each surfaces a different slice: a model can be widely
  // liked, quietly downloaded at scale, or trending before either number catches up.
  for (const sort of ["likes", "trendingScore", "downloads"]) {
    const res = await get(
      `https://huggingface.co/api/models?sort=${sort}&direction=-1&limit=100&filter=text-generation`
      + `&expand[]=safetensors&expand[]=createdAt&expand[]=downloads&expand[]=likes&expand[]=pipeline_tag&expand[]=tags`,
      { headers: { accept: "application/json" } });
    responses.push(res);
    if (INCONCLUSIVE.has(res.status) || !res.ok) continue;
    let list;
    try { list = JSON.parse(res.body); } catch { continue; }
    for (const m of list) {
      const created = Date.parse(m.createdAt || "");
      if (created && created >= cutoff) seen.set(String(m.id), m);
    }
  }

  const blocked = systemic(responses);
  if (blocked) return { findings: [], checked: 0, skipped: responses.length, blocked };

  const derivative = derivativeOf(maps);
  const hits = [];
  for (const m of seen.values()) {
    const id = String(m.id);
    if (known.has(id.toLowerCase())) continue;
    if (REPACKAGED.test(id)) continue;
    if ((m.likes ?? 0) < HUB_MIN_LIKES && (m.downloads ?? 0) < HUB_MIN_DOWNLOADS) continue;
    // Somebody else's finetune, quantisation or distill of a model already here.
    // On an unfiltered hub these outnumber real releases several to one.
    if (derivative(id)) continue;
    // The stronger signal, and the lab's own word for it: a base_model tag naming
    // a repo in a different org. A lab listing its own base — Motif-3 on
    // Motif-3-Base — is a real release and stays; empero-ai listing Qwen/Qwen3.5-9B
    // is a distill of someone else's model and goes. This catches derivatives whose
    // names resemble nothing in the table, with no suffix list to maintain.
    const org = id.split("/")[0].toLowerCase();
    const borrowed = (m.tags || [])
      .filter((t) => t.startsWith("base_model:"))
      .map((t) => t.replace(/^base_model:(finetune:|quantized:|adapter:|merge:)?/, ""))
      .some((r) => r.includes("/") && r.split("/")[0].toLowerCase() !== org);
    if (borrowed) continue;
    const created = Date.parse(m.createdAt || "");
    const params = m.safetensors?.total ?? null;
    // Same tier rule as everywhere else, minus the lab half: nobody has decided
    // yet whether an unknown lab is a frontier one, so size decides alone.
    //
    // Unknown size goes to the weekly list here, the opposite of the org sweep.
    // There, an unknown count from a named frontier lab is worth a same-day look;
    // here it usually means a repo too small or too unusual to publish tensor
    // metadata. Needle 2 — 45M parameters in a 14MB binary — reached the daily
    // frontier list this way before this line said otherwise.
    const isBig = params != null && params >= FRONTIER_MIN_PARAMS;
    if ((tier === "frontier") !== isBig) continue;
    hits.push({ id, likes: m.likes ?? 0, downloads: m.downloads ?? 0, params, created, org });
  }

  // Rank on both, so a heavily-downloaded flagship is not buried under a smaller
  // sibling that more people could run.
  const reach = (h) => h.likes + h.downloads / 1000;
  hits.sort((a, b) => reach(b) - reach(a));
  // Whether the org is one we sweep changes what the finding means: an untracked
  // lab is a gap in coverage, a tracked one that only turns up here means the org
  // sweep saw it and something else — a tier rule, a filter — dropped it.
  const tracked = new Set([...FRONTIER_ORGS, ...OTHER_ORGS, ...orgsFromAtlas(maps)]
    .map((o) => o.toLowerCase()));
  const findings = hits.slice(0, tier === "frontier" ? 10 : 20).map((h) => ({
    subject: h.id,
    url: `https://huggingface.co/${h.id}`,
    detail: `published ${new Date(h.created).toISOString().slice(0, 10)}, `
      + `${h.params ? `${(h.params / 1e9).toFixed(0)}B params` : "parameter count not published"}, `
      + `${h.likes} likes, ${h.downloads} downloads — `
      + (tracked.has(h.org)
        ? `${h.org} is swept by the org check too, so this one is worth a second look at why that check did not raise it`
        : `from a lab no org sweep here covers`),
  }));
  return { findings, checked: seen.size, skipped: 0 };
}

/**
 * A test for "this is someone's repackaging of a model we already carry".
 *
 * The hub is full of `SomeUser/Qwen3.8-27B-OBLITERATED` and `z-lab/Qwen3.8-27B-DFlash2`
 * — different org, recognisable model name. Matching the repo name against the atlas's
 * own model names catches them without a list of suffixes to maintain, and without
 * suppressing a genuine release from a lab whose name merely resembles one.
 */
function derivativeOf(maps) {
  const flat = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
  const names = maps.MODELS
    .map((m) => ({ name: m.name, key: flat(m.name) }))
    .filter((n) => n.key.length >= 6)
    .sort((a, b) => b.key.length - a.key.length);
  return (id) => {
    const repo = flat(id.split("/").pop());
    const hit = names.find((n) => repo.includes(n.key));
    return hit ? hit.name : null;
  };
}

/**
 * The frontier leaderboard, against what the atlas carries.
 *
 * Hugging Face cannot see a closed model, and the labs the daily run cares about
 * most — OpenAI, Anthropic, Google, xAI — release their flagships nowhere near it.
 * Artificial Analysis publishes its own ranked board, embedded as JSON in the page,
 * and the atlas already sources `intel` from exactly there, so one request answers
 * both questions worth asking: which ranked frontier models are missing entirely,
 * and which scores we recorded have since moved.
 *
 * The board is the *only* place a closed release shows up automatically. Everything
 * else here would have reported a clean run the week Gemini shipped.
 */
const AA_BOARD = "https://artificialanalysis.ai/models";
const AA_HOME = "https://artificialanalysis.ai/";

/** How far an AA score may drift before it is worth re-reading the row. */
const INTEL_TOLERANCE = 2;

/**
 * AA slugs that are deliberately not rows, because another row covers them.
 *
 * Without this the daily issue re-files the same decision every morning, which is how
 * a watcher gets muted. Each entry says where the model is covered and when that was
 * decided, so a stale one can be re-checked rather than trusted forever.
 */
const COVERED_ELSEWHERE = new Map([
  ["muse-wonder-full", "a subscription-only variant of Muse Wonder, not on the API; its scores are in Muse Wonder's note (decided 2026-10-29)"],
]);

export async function checkFrontierBoard(maps, { tier = "frontier" } = {}) {
  const res = await get(AA_BOARD);
  if (INCONCLUSIVE.has(res.status) || !res.ok) {
    return { findings: [], checked: 0, skipped: 1,
      blocked: `artificialanalysis.ai answered HTTP ${res.status}.` };
  }

  // Two things are embedded in this one page, and the check needs both.
  //
  // The ranked board is a short list of labels against their index — AA's own
  // answer to "what is at the frontier", and the list the daily run reports as
  // missing. Behind it sits a full record per model AA has tested, and that is
  // where the scores actually live: the board carries ten or twenty labels, the
  // records carry every rating on the page. Reading only the board left scores AA
  // had already published sitting in blank columns here.
  //
  // The board's own JSON shape is not a stable thing to parse: AA rebuilt this
  // page once already, from {label, intelligenceIndex, detailsUrl} objects to
  // {id, label, color, logo, url, pattern, value, displayValue} ones, and the same
  // {id, label, ..., value} shape now repeats for every chart on the page — cost,
  // speed, tokens per task — each with its own array of models. Matching the shape
  // alone, as the old regex did, is an accident waiting to parse the wrong chart;
  // the first rebuild just happened to put Intelligence first. What does not move
  // between rebuilds is the chart's own English heading, so the region is bounded
  // by that heading on one side and the next chart's data array on the other.
  const body = res.body.replace(/\\"/g, '"');
  const introLabel = '"Artificial Analysis Intelligence Index · Higher is better"';
  const introAt = body.indexOf(introLabel);
  if (introAt < 0) {
    return { findings: [], checked: 0, skipped: 1,
      blocked: "the Intelligence Index chart's heading is no longer on the page in the shape this check looks for." };
  }
  const nextChartAt = body.indexOf('"data":[{"id":"', body.indexOf('"data":[{"id":"', introAt) + 1);
  const chartRegion = body.slice(introAt, nextChartAt > 0 ? nextChartAt : introAt + 20000);

  const ranked = new Map();
  // Each entry is read field by field rather than matched as one fixed shape. AA has
  // now changed the entry's shape twice — the second time only by inserting a
  // "hoverGroup" field — and an exact-shape regex read zero entries both times.
  for (const chunk of chartRegion.split('{"id":"').slice(1)) {
    const w = chunk.slice(0, 1500);
    const label = w.match(/"label":"([^"]+)"/);
    const url = w.match(/"url":"(\/models\/[^"]+)"/);
    const value = w.match(/"value":(-?[0-9.]+)/);
    if (label && url && value) ranked.set(url[1], { label: label[1], intel: +value[1], url: url[1] });
  }
  if (!ranked.size) {
    return { findings: [], checked: 0, skipped: 1,
      blocked: "the Intelligence Index chart's heading is on the page, but no model entries could be read from the region after it." };
  }

  // Records are split on their opening id and read one at a time. AA lists a model
  // once per reasoning effort, so the highest-scoring row for a slug wins — the
  // max-effort variant is what this table records everywhere else.
  const records = new Map();
  for (const chunk of body.split('{"id":"').slice(1)) {
    const w = chunk.slice(0, 6000);
    const head = w.match(/^[^"]*","slug":"([^"]+)","name":"([^"]+)"/);
    if (!head) continue;
    const num = (k) => {
      const m = w.match(new RegExp(`"${k}":(-?[0-9.]+|null)`));
      return m && m[1] !== "null" ? +m[1] : null;
    };
    // mmmuPro is a 0-1 accuracy where the two indexes are 0-100 points; the column
    // stores it as a percentage, so compare it as one.
    const mmmu = num("mmmuPro");
    const rec = { slug: head[1], label: head[2], intel: num("intelligenceIndex"),
      agentic: num("agenticIndex"), vision: mmmu == null ? null : mmmu * 100 };
    if (rec.intel == null && rec.agentic == null && rec.vision == null) continue;
    const prev = records.get(rec.slug);
    if (!prev || (rec.intel ?? -1) > (prev.intel ?? -1)) records.set(rec.slug, rec);
  }

  const byKey = new Map(maps.MODELS.map((m) => [boardKey(m.name), m]));
  const bySet = new Map();
  for (const m of maps.MODELS) {
    const k = tokenSet(m.name);
    bySet.set(k, [...(bySet.get(k) || []), m]);
  }
  const match = (label) => boardMatch(byKey, bySet, label);
  const findings = [];

  // Which models are *missing* is a question about tier. The ranked board is the
  // frontier by AA's own reckoning and belongs to the daily run; a scored record
  // that never reaches that board is a mid-size or small model and belongs to the
  // weekly one. Reporting both lists in both runs would file each finding twice.
  const rankedSlugs = new Set([...ranked.values()].map((e) => e.url.split("/").pop()));
  const missing = tier === "frontier"
    ? [...ranked.values()].map((e) => ({ ...e, url: `https://artificialanalysis.ai${e.url}` }))
    : [...records.values()].filter((r) => !rankedSlugs.has(r.slug))
        .map((r) => ({ ...r, url: `https://artificialanalysis.ai/models/${r.slug}` }));

  for (const entry of missing) {
    if (match(entry.label)) continue;
    if (COVERED_ELSEWHERE.has(entry.url.split("/").pop())) continue;
    findings.push({ subject: entry.label, url: entry.url,
      detail: `rated${entry.intel != null ? ` at ${entry.intel.toFixed(1)}` : ""} by Artificial Analysis, and no row here matches that name — either a release the atlas has not covered, or one it carries under a different name` });
  }

  // Scores are reconciled in the daily run only. A blank column AA has since filled
  // is maintenance of a row the table already has, which is daily work like the
  // link and citation checks — not a question about which tier a model belongs to.
  if (tier !== "frontier") return { findings, checked: records.size, skipped: 0 };

  // A field AA has stopped publishing reconciles as "no drift" on every row, which
  // is the quietest way for a column to go stale: nothing looks wrong because
  // nothing is compared. The Agentic Index went this way at the v4.3 re-base — the
  // page now carries its component evaluations and no composite. Said once, as a
  // finding, because it is a real editorial event rather than a blocked request:
  // the atlas holds a column its source no longer maintains.
  const intelDrift = [];
  const agenticLive = [...records.values()].some((r) => r.agentic != null);
  if (!agenticLive && records.size) {
    // The withdrawal itself is known, and the table says so on the column, so
    // repeating it every morning would be the cry-wolf failure this file is
    // otherwise careful about. What is still worth catching is the other reading
    // of the same silence: that AA renamed the field rather than dropping it, and
    // the check is reconciling nothing while a live figure sits under a new name.
    const renamed = [...new Set([...res.body.matchAll(/"([a-zA-Z0-9_]*[aA]gentic[a-zA-Z0-9_]*)":/g)]
      .map((m) => m[1]))].filter((k) => k !== "agenticIndex");
    if (renamed.length) {
      findings.push({
        subject: "Agentic Index — the field may have come back under a new name",
        url: AA_BOARD,
        detail: `no record carries \`agenticIndex\` any more, which is why the agentic column is not being reconciled, but the page does carry ${renamed.map((k) => "`" + k + "`").join(", ")}. If one of those is the composite renamed, this check should read it instead; otherwise the recorded figures stay AA's last published ones.`,
      });
    }
  }

  for (const entry of records.values()) {
    const ours = match(entry.label);
    if (!ours) continue;
    const url = `https://artificialanalysis.ai/models/${entry.slug}`;
    for (const [field, mine, theirs] of [["intelligence index", ours.intel, entry.intel],
                                         ["agentic index", ours.agentic, agenticLive ? entry.agentic : null],
                                         ["vision score", ours.vision, entry.vision]]) {
      if (theirs == null) continue;
      if (mine == null) {
        findings.push({ subject: `${ours.name} — ${field} blank here`, url,
          detail: `AA rates "${entry.label}" at ${theirs.toFixed(1)} and this row records nothing — check the variant matches before filling it in` });
      } else if (Math.abs(theirs - mine) >= INTEL_TOLERANCE) {
        if (field === "intelligence index") intelDrift.push(theirs - mine);
        findings.push({ subject: `${ours.name} — ${field}`, url,
          detail: `atlas records ${mine}, AA now shows ${theirs.toFixed(1)} for "${entry.label}" — AA re-tests, so confirm which run the row should quote` });
      }
    }
  }

  // Drift on one model is a re-test. Drift on most of them, all the same way, is a
  // re-based index — AA adds evaluations and every score moves, without any model
  // having changed. The two need opposite responses: a re-test is a row to edit, a
  // re-base is a decision about the whole column, and working down the list row by
  // row quietly mixes two scales in one column. This says which one is in front of
  // you before the first edit, because the per-row findings below cannot.
  const sameWay = intelDrift.length >= 5
    && (intelDrift.every((d) => d < 0) || intelDrift.every((d) => d > 0));
  if (sameWay) {
    const lo = Math.min(...intelDrift.map(Math.abs)), hi = Math.max(...intelDrift.map(Math.abs));
    findings.unshift({
      subject: `Intelligence index — ${intelDrift.length} models drifted the same way, which looks like a re-base`,
      url: AA_BOARD,
      detail: `every one of them moved ${intelDrift[0] < 0 ? "down" : "up"}, by ${lo.toFixed(1)}-${hi.toFixed(1)} points. Models do not move in step, so read the index version on AA's page before editing anything: if it has changed, these are one decision about the whole column rather than ${intelDrift.length} separate corrections, and updating only the re-rated rows would leave the column holding two scales at once. The per-model findings below are listed anyway, since the version may well be unchanged.`,
    });
  }

  const intelVersion = indexVersionFinding(body, /Intelligence Index v(\d+(?:\.\d+)*)/g, maps.MODELS,
    "intelVersion", "Intelligence Index", AA_BOARD);
  if (intelVersion) findings.unshift(intelVersion);

  const coding = await checkCodingAgents(match, maps);
  return { findings: [...findings, ...coding.findings],
    checked: records.size + coding.checked, skipped: coding.skipped };
}

/**
 * The third AA column, which lives on a different page and in a different shape.
 *
 * The Coding Agent Index pairs a harness with a model — "Claude Code - Opus 5
 * (xhigh)" — and the page carries the per-evaluation rewards it is computed from
 * rather than the number itself. So this reports the *row*, never a value: working
 * the weighted mean out here and writing it into `codingAgent` would put this
 * project's arithmetic in a column that holds AA's published figures, which is the
 * one thing the derived/sourced split exists to prevent.
 *
 * As of 22 August 2026 it finds nothing, and that is the useful part: every blank
 * coding-agent cell in the table is blank because AA has not rated that pairing,
 * not because nobody looked. This is what will say so when that stops being true.
 */
/**
 * Has AA moved an index to a version newer than any figure the atlas records?
 *
 * Drift alone does not say. The v4.3 re-base added harder evaluations and moved every
 * score down, which the same-direction test above catches; the v5.0 re-base swapped
 * evaluations in and out, moved models both ways, and that test stayed silent while
 * twenty rows changed. The version string on the page is the direct signal, so this
 * compares it — major.minor only, since AA ships patch versions like v4.3.2 that keep
 * the same evaluations — with the newest version recorded on any row.
 */
function indexVersionFinding(body, pattern, models, field, label, url) {
  const mm = (v) => { const [a, b = "0"] = String(v).split("."); return parseFloat(`${a}.${b}`); };
  const onPage = [...body.matchAll(pattern)].map((m) => mm(m[1]));
  if (!onPage.length) return null;
  const live = Math.max(...onPage);
  const recorded = Math.max(...models.map((m) => (m[field] ? mm(m[field]) : 0)));
  if (!(live > recorded)) return null;
  return {
    subject: `${label} — AA has moved to v${live}, the atlas is on v${recorded}`,
    url,
    detail: `this is a re-based index, not ${label === "Intelligence Index" ? "twenty" : "a handful of"} separate re-tests: read the new version's evaluation list, take v${live} figures wherever AA publishes them, keep the rest tagged with their old version, and update the column's live version, tooltip and legend. Editing the drift findings below one row at a time would mix scales in the column.`,
  };
}

async function checkCodingAgents(match, maps) {
  const res = await get(AA_HOME);
  if (INCONCLUSIVE.has(res.status) || !res.ok) return { findings: [], checked: 0, skipped: 1 };
  const body = res.body.replace(/\\"/g, '"');

  // Every leaderboard row on the page, with no section marker and no fixed window.
  //
  // This used to anchor on a `"title":"Coding Agent Index"` string and read the next
  // 200,000 characters. Both were wrong in ways that looked like findings. The
  // leaderboard is 42 rows spread over about 300,000 characters, so the window
  // dropped a third of them, and *which* third changed whenever AA reordered the
  // list. A model's best row would fall outside it and the check would report its
  // second-best as drift: Sonnet 5.5 as 62.9 one day and 45.9 the next, Haiku 5.5 as
  // 36.5, against recorded figures of 68 and 41 that were right all along. The title
  // marker was absent from some renderings of the page altogether. Row labels are
  // unique on the page, and each row is bounded by the next label, so reading all of
  // them needs neither.
  const region = body;

  // AA now publishes the index itself, per row, as `indexScore` on a 0-1 scale —
  // it used to carry only the per-evaluation rewards it is computed from. That
  // changes what this check can honestly say. Reading a figure AA publishes is
  // exactly what the rule asked for; it was working the weighted mean out here
  // that would have put this project's arithmetic in a column of AA's numbers.
  // So the check now reports the figure, and the rule it was protecting is intact.
  //
  // The score is read from the row's own slice of the page: each row runs from its
  // displayLabel to the next one, so an indexScore can never be attributed to the
  // row above or below it.
  const marks = [...region.matchAll(/"displayLabel":"([^"]+)"/g)];
  const rows = new Map();
  for (let i = 0; i < marks.length; i++) {
    const slice = region.slice(marks[i].index,
      i + 1 < marks.length ? marks[i + 1].index : marks[i].index + 40000);
    const raw = slice.match(/"indexScore":(-?[0-9.eE+-]+|null)/);
    const label = marks[i][1];
    const [harness, ...rest] = label.split(" - ");
    const ours = match(rest.join(" - "));
    if (!ours) continue;
    // AA scores 0-1 where this column stores 0-100, as it does for MMMU-Pro.
    const score = raw && raw[1] !== "null" ? +raw[1] * 100 : null;
    // One model appears once per reasoning effort under the same harness; keep the
    // highest, which is the pairing this table records everywhere else.
    const prev = rows.get(ours.name);
    if (!prev || (score ?? -1) > (prev.score ?? -1)) rows.set(ours.name, { ours, harness, score });
  }

  const findings = [];
  for (const [name, { ours, harness, score }] of rows) {
    const url = "https://artificialanalysis.ai/#coding-agents";
    if (score == null) {
      if (ours.codingAgent == null) {
        findings.push({ subject: `${name} — coding-agent index blank here`, url,
          detail: `AA runs it under ${harness} and this row records nothing, but publishes no index figure for the pairing — read it off the leaderboard by hand, and set codingAgentVia to the harness it came from.` });
      }
      continue;
    }
    if (ours.codingAgent == null) {
      findings.push({ subject: `${name} — coding-agent index blank here`, url,
        detail: `AA rates it ${score.toFixed(1)} under ${harness} and this row records nothing — check the harness and the reasoning-effort variant match before filling it in, and set codingAgentVia to ${harness}.` });
    } else if (Math.abs(score - ours.codingAgent) >= INTEL_TOLERANCE) {
      findings.push({ subject: `${name} — coding-agent index`, url,
        detail: `atlas records ${ours.codingAgent} via ${ours.codingAgentVia}, AA now shows ${score.toFixed(1)} under ${harness}. If most of this column moved at once it is a re-based index rather than a re-test — check the version on AA's page before editing rows one by one.` });
    } else if (ours.codingAgentVia && harness !== ours.codingAgentVia) {
      findings.push({ subject: `${name} — coding-agent harness changed`, url,
        detail: `the score still matches, but AA now publishes this pairing under ${harness} where this row credits ${ours.codingAgentVia}. The harness is part of the figure, so one of the two is wrong.` });
    }
  }
  const codingVersion = maps && indexVersionFinding(body, /Coding Agent Index v(\d+(?:\.\d+)*)/g, maps.MODELS,
    "codingAgentVersion", "Coding Agent Index", "https://artificialanalysis.ai/#coding-agents");
  return { findings: [...(codingVersion ? [codingVersion] : []), ...findings].slice(0, 10), checked: rows.size, skipped: 0 };
}

/**
 * A board label reduced to the part that identifies the model.
 *
 * The two sides write the same model differently and neither is wrong: AA prefixes
 * the vendor ("Claude Opus 5"), suffixes the reasoning effort it measured ("(max)",
 * "(with fallback)") and pins the snapshot it tested ("DeepSeek V4 Pro 0813"), while
 * the atlas names the model. Matching is exact on what is left, never on a prefix:
 * "GLM-5.3" starts with "GLM-5", and quietly resolving a new release to the old row
 * is the one failure this check exists to prevent.
 */
const VENDOR_PREFIX = /^(claude|openai|google|meta|anthropic|alibaba|deepseek ai|zhipu|moonshot|upstage|nvidia|mistral|microsoft|cohere|ibm)\s+/i;

/**
 * A "+" is a model name, not punctuation. Cohere's Command A+ is a different and
 * larger model than Command A, and flattening both to "commanda" reported the
 * newer one's score as drift on the older one's row — a 7 that had become a 23.
 * Spelling it out keeps the two apart and matches how this table already writes
 * the same idea elsewhere ("Qwen3.6 Plus").
 */
const spellPlus = (s) => s.replace(/\+/g, " plus ");
/**
 * A trailing parenthesis means one of two opposite things, and stripping both broke
 * the check the first time: AA appends the reasoning effort it measured — "(max)",
 * "(with fallback)" — while this table parenthesises a size, "Qwen3.8 (27B)". Drop
 * the qualifier, keep the size, and the two sides meet at "qwen3827b".
 */
const dropQualifier = (s) => {
  // Repeatedly, not once. The coding leaderboard labels a row "GPT-6.1 Sol (xhigh)
  // ({'reasoning_effort': 'xhigh'})" — two qualifiers — and stripping only the last
  // left "(xhigh)" behind, so the highest-effort rows, which are the ones this table
  // records, matched no model at all and the next-best row was reported as drift.
  let prev;
  do {
    prev = s;
    s = s.replace(/\s*\(([^)]*)\)\s*$/, (whole, inner) => (/\d\s*[bmt]\b/i.test(inner) ? whole : ""));
  } while (s !== prev);
  return s;
};
const boardKey = (label) =>
  spellPlus(dropQualifier(String(label)))
    .replace(VENDOR_PREFIX, "")
    .replace(/\s+\d{4}$/, "")            // AA's snapshot stamp: "… V4 Pro 0813"
    .toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The same name, written in a different order or with the size spelled out.
 *
 * AA writes "Claude 4.5 Haiku" where this table writes "Haiku 4.5", and
 * "Nemotron 3 Ultra 550B A55B (Reasoning)" for a row called "Nemotron 3 Ultra".
 * Comparing the *set* of distinctive words catches both without the looseness of a
 * prefix match: "GLM-5.3" and "GLM-5" still differ, because 5.3 is not 5.
 *
 * Sizes and the words AA uses for reasoning effort are dropped, which can make two
 * rows share a set — "Qwen3.5 (9B)" and "Qwen3.5 (0.8B)" both reduce to {qwen3.5}.
 * A set that is not unique in the table is therefore not a match at all; guessing
 * which of two sizes a score belongs to is exactly the error worth avoiding.
 */
const EFFORT_WORDS = new Set(["reasoning", "thinking", "max", "high", "xhigh", "low", "medium",
  "minimal", "standard", "with", "fallback", "preview", "instruct", "chat", "effort"]);
const SIZE_TOKEN = /^\d+(\.\d+)?[bmt]$/i;

const tokenSet = (label) => {
  const words = spellPlus(String(label))
    .replace(VENDOR_PREFIX, "")
    .toLowerCase()
    .split(/[^a-z0-9.]+/)
    .filter((w) => w && !EFFORT_WORDS.has(w) && !SIZE_TOKEN.test(w) && !/^a\d+(\.\d+)?b$/.test(w));
  return [...new Set(words)].sort().join("|");
};

/** An atlas row for an AA label, or null. Exact key, then size-trimmed, then words. */
function boardMatch(byKey, bySet, label) {
  const exact = byKey.get(boardKey(label))
    ?? byKey.get(boardKey(label.replace(/\s+\d+(\.\d+)?\s*[bmt]\s*$/i, "")));
  if (exact) return exact;
  const set = bySet.get(tokenSet(label));
  return set && set.length === 1 ? set[0] : null;
}

/**
 * The architecture gallery's changelog feed.
 *
 * The diagrams on this site are hot-linked from Sebastian Raschka's LLM
 * Architecture Gallery, so when he publishes a card we may have a diagram to add,
 * and when he publishes a card for something we do not carry at all, that is a
 * release worth looking at from someone who has already read the architecture.
 *
 * Two kinds of finding, deliberately separated, because they cost a reviewer very
 * different amounts of work:
 *
 *   1. A card whose model is already in the atlas but has no DIAGRAMS entry. This
 *      is a five-minute job: confirm the image resolves, mirror it, add the entry.
 *   2. A card for a model the atlas does not have. This is a research pass, and
 *      the check says so rather than pretending the two are the same task.
 *
 * The slug is guessed from the changelog anchor and then *verified* against the
 * gallery's own structured data rather than trusted, because a guessed slug that
 * 404s would send a reviewer to add a broken image — the exact failure the
 * verify-every-link rule exists to prevent.
 */
const GALLERY = "https://sebastianraschka.com/llm-architecture-gallery";

export async function checkGallery(maps, sinceDays = 45) {
  const feed = await get(`${GALLERY}/rss.xml`);
  const index = await get(`${GALLERY}/`);
  if (INCONCLUSIVE.has(feed.status) || !feed.ok || !index.ok) {
    return { findings: [], checked: 0, skipped: 1,
      blocked: `the gallery answered HTTP ${feed.status} for its feed and ${index.status} for its index.` };
  }

  // The gallery index carries a JSON-LD ItemList: every card's display name against
  // its "#card-<slug>" anchor. This is the authority for what is a card at all, and
  // it is what keeps the check quiet — changelog entries also announce explainers,
  // meta-analyses and batch updates ("Added May 10 architecture gallery updates"),
  // and none of those are a model. A name that is not in this list is not reported.
  const cards = new Map();
  for (const m of index.body.matchAll(/"name":"([^"]+)","url":"[^"]*#card-([a-z0-9.-]+)"/g)) {
    cards.set(m[1], m[2]);
  }
  if (!cards.size) return { findings: [], checked: 0, skipped: 1,
    blocked: "the gallery index loaded, but no card list could be read from it." };

  // The card's anchor and its image are not the same string. GLM-5.3-Flash is
  // "#card-glm-5-3-flash" but its picture is glm-5.3-flash.webp, dots and all, as
  // glm-5.2 already was — so the anchor-derived slug this check used to print sent
  // a reviewer to a 404 whose HTML error page, saved as .webp, looks exactly like a
  // successful download until something tries to render it. The only slug worth
  // reporting is the one the card itself points its <img> at.
  const imageSlug = new Map();
  for (const chunk of index.body.split('<article class="llm-architecture-overview__card" id="card-').slice(1)) {
    const id = chunk.match(/^([a-z0-9.-]+)"/);
    const img = chunk.match(/data-zoom-src="[^"]*\/images\/architectures\/([a-z0-9.-]+)\.webp"/);
    if (id && img) imageSlug.set(id[1], img[1]);
  }

  const known = new Set(Object.keys(maps.DIAGRAMS));
  const slugs = new Set(Object.values(maps.DIAGRAMS).map((d) => d.slug));
  const cutoff = Date.now() - sinceDays * 864e5;
  const findings = [];
  const seen = new Set();

  for (const item of feed.body.match(/<item>[\s\S]*?<\/item>/g) || []) {
    const tag = (t) => ((item.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1] || "")
      .replace(/<!\[CDATA\[|\]\]>/g, "").trim();
    const when = Date.parse(tag("pubDate"));
    if (!when || when < cutoff) continue;
    const title = tag("title");
    const date = new Date(when).toISOString().slice(0, 10);

    // Every card the entry names, found by looking for card names in the title
    // rather than by trying to parse the sentence. Titles are prose — "Added Kimi
    // K2.7 Code and MiniMax M3", "Mega update: Added Antares 1B, BTL-3, …" — and
    // matching against the known list is the only way that does not invent models.
    for (const [cardName, slug] of cards) {
      if (!title.includes(cardName) || seen.has(cardName)) continue;
      seen.add(cardName);
      const ours = matchModel(maps.MODELS, cardName);
      const image = imageSlug.get(slug);
      if (ours && (known.has(ours) || slugs.has(slug) || (image && slugs.has(image)))) continue;
      findings.push(ours
        ? { subject: `${ours} — gallery card, no diagram here`,
            url: `${GALLERY}/#card-${slug}`,
            detail: image
              ? `${date}: "${title}". Image slug ${image} (read from the card, not guessed); add to DIAGRAMS and mirror into public/diagrams/.`
              : `${date}: "${title}". The card names no image this check could read, so the slug is unverified — find the <img> on the card before adding it.` }
        : { subject: `${cardName} — in the gallery, not in the atlas`,
            url: `${GALLERY}/#card-${slug}`,
            detail: `${date}: "${title}". Needs the full research pass, not just a diagram.` });
    }
  }
  return { findings: findings.slice(0, 40), checked: 1, skipped: 0 };
}

/**
 * The atlas's name for a gallery card, or null.
 *
 * Names travel between the two with different punctuation and different amounts of
 * size in them: "Qwen3.8 27B" here is "Qwen3.8 (27B)" there, "Muse Glimmer 30B" is
 * "Muse Glimmer". An exact normalised match is tried first, then a prefix match —
 * but only when exactly one model matches, because "Muse Spark" is a prefix of
 * three of them and guessing which is worse than reporting nothing.
 */
function matchModel(models, cardName) {
  const want = norm(cardName);
  const exact = models.find((m) => norm(m.name) === want);
  if (exact) return exact.name;
  const prefix = models.filter((m) => want.startsWith(norm(m.name)));
  return prefix.length === 1 ? prefix[0].name : null;
}

// Punctuation and spacing differ on both sides; compare on letters and digits only.
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The label matcher this file uses, for scripts that need to line AA's rows up with
 * the atlas by the same rules — re-basing a whole column, for one. Reconciling with a
 * second, hand-copied matcher is how two answers to "which row is this" appear.
 */
export function atlasMatcher(maps) {
  const byKey = new Map(maps.MODELS.map((m) => [boardKey(m.name), m]));
  const bySet = new Map();
  for (const m of maps.MODELS) {
    const k = tokenSet(m.name);
    bySet.set(k, [...(bySet.get(k) || []), m]);
  }
  return (label) => boardMatch(byKey, bySet, label);
}
