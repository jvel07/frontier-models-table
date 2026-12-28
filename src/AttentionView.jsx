import React from "react";
import SiteNav from "./SiteNav.jsx";
import { MODELS, ATTENTION_INFO, S, mono, display } from "./FrontierModelsTable.jsx";

/**
 * The attention menu — one page explaining every attention mechanism the atlas
 * actually records, from the problem each one solves rather than from its name.
 *
 * Two deliberate constraints:
 *
 * 1. The figures are drawn here, as inline SVG, not taken from the papers. Paper
 *    figures are the authors' work under their own licence, arXiv publishes no
 *    stable per-figure image URL, and this project's rule is to verify every link
 *    by fetching it. Drawing them means they are ours to relicense, theme-aware,
 *    and survive being offline — the same reason `public/diagrams` mirrors the
 *    gallery images locally. Each mechanism still cites its foundational paper.
 *
 * 2. Citations are reused from ATTENTION_INFO rather than written fresh. Those
 *    arXiv ids were resolved against the arXiv API when they were added; inventing
 *    new ones here would put unverified citations on a public page.
 *
 * EXPLAIN is keyed by the exact `attn` string, exactly like ATTENTION_INFO, so
 * scripts/verify/attention.mjs can assert that every mechanism in use has an
 * explanation and no explanation is orphaned.
 */

const INK = "var(--ink)";
const SOFT = "var(--ink-soft)";
const FAINT = "var(--ink-faint)";
const LINE = "var(--line)";
const CLAY = "var(--clay)";

/* ---------------------------------------------------------------- figures -- */

/**
 * The attention matrix: row i is a token deciding what to look at, column j is a
 * token it could look at. One picture covers full, windowed, strided and block
 * attention — only the mask changes, which is the point being made.
 */
function Grid({ n = 14, cell, caption, size = 13 }) {
  const g = size, pad = 1;
  const w = n * g;
  const rects = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const k = j > i ? "off" : cell(i, j);
      if (k === "off") continue;
      rects.push(
        <rect key={`${i}-${j}`} x={j * g} y={i * g} width={g - pad} height={g - pad} rx={1.5}
          fill={k === "on" ? CLAY : "var(--line)"}
          opacity={k === "on" ? 0.92 : 1} />
      );
    }
  }
  return (
    <figure style={F.fig}>
      <svg viewBox={`-1 -1 ${w + 2} ${w + 2}`} width="100%" style={{ maxWidth: 250 }} role="img"
        aria-label={caption}>
        {rects}
      </svg>
      <figcaption style={F.cap}>{caption}</figcaption>
    </figure>
  );
}

/** Query heads collapsing onto a smaller number of shared key/value heads. */
function Heads({ q = 8, kv = 2, caption }) {
  const w = 260, topY = 16, botY = 92, r = 7;
  const qx = (i) => 14 + i * ((w - 28) / (q - 1));
  const kx = (i) => 14 + (i + 0.5) * ((w - 28) / kv);
  const per = q / kv;
  return (
    <figure style={F.fig}>
      <svg viewBox={`0 0 ${w} 118`} width="100%" style={{ maxWidth: 300 }} role="img" aria-label={caption}>
        {Array.from({ length: q }, (_, i) => (
          <line key={`l${i}`} x1={qx(i)} y1={topY + r} x2={kx(Math.floor(i / per))} y2={botY - r}
            stroke={LINE} strokeWidth="1.5" />
        ))}
        {Array.from({ length: q }, (_, i) => (
          <circle key={`q${i}`} cx={qx(i)} cy={topY} r={r} fill={CLAY} opacity="0.9" />
        ))}
        {Array.from({ length: kv }, (_, i) => (
          <rect key={`k${i}`} x={kx(i) - 20} y={botY - 10} width="40" height="20" rx="4"
            fill="var(--line)" stroke={FAINT} strokeWidth="1" />
        ))}
        <text x={w / 2} y="113" textAnchor="middle" fontSize="9.5" fill={FAINT} fontFamily={mono}>
          {q} query heads · {kv} shared K/V
        </text>
      </svg>
      <figcaption style={F.cap}>{caption}</figcaption>
    </figure>
  );
}

/** Wide K/V squeezed through a narrow latent and expanded again. */
function Latent({ caption }) {
  const box = (x, h, label, fill) => (
    <g>
      <rect x={x} y={54 - h / 2} width="34" height={h} rx="4" fill={fill} stroke={FAINT} strokeWidth="1" />
      <text x={x + 17} y="102" textAnchor="middle" fontSize="9" fill={FAINT} fontFamily={mono}>{label}</text>
    </g>
  );
  return (
    <figure style={F.fig}>
      <svg viewBox="0 0 250 112" width="100%" style={{ maxWidth: 290 }} role="img" aria-label={caption}>
        {box(12, 74, "K/V", "var(--line)")}
        {box(108, 20, "latent", CLAY)}
        {box(204, 74, "K/V", "var(--line)")}
        <path d="M50 22 L104 46 M50 90 L104 66" stroke={FAINT} strokeWidth="1.3" fill="none" />
        <path d="M146 46 L200 22 M146 66 L200 90" stroke={FAINT} strokeWidth="1.3" fill="none" />
        <text x="125" y="18" textAnchor="middle" fontSize="9" fill={FAINT} fontFamily={mono}>cached</text>
        <path d="M125 24 L125 40" stroke={CLAY} strokeWidth="1.3" markerEnd="" />
      </svg>
      <figcaption style={F.cap}>{caption}</figcaption>
    </figure>
  );
}

/**
 * Differential attention's asymmetry: many signal heads against few noise heads, the
 * second subtracted from the first, both reading one shared latent.
 */
function DiffHeads({ sig = 8, noise = 2, caption }) {
  const w = 268, headY = 18, latentY = 88, r = 6.5, gap = 26;
  const span = w - 28 - gap;
  const sigW = (span * sig) / (sig + noise);
  const sx = (i) => 14 + (i + 0.5) * (sigW / sig);
  const nx = (i) => 14 + sigW + gap + (i + 0.5) * ((span - sigW) / noise);
  return (
    <figure style={F.fig}>
      <svg viewBox={`0 0 ${w} 118`} width="100%" style={{ maxWidth: 300 }} role="img" aria-label={caption}>
        {Array.from({ length: sig }, (_, i) => (
          <line key={`ls${i}`} x1={sx(i)} y1={headY + r} x2={w / 2} y2={latentY - 10}
            stroke={LINE} strokeWidth="1.3" />
        ))}
        {Array.from({ length: noise }, (_, i) => (
          <line key={`ln${i}`} x1={nx(i)} y1={headY + r} x2={w / 2} y2={latentY - 10}
            stroke={LINE} strokeWidth="1.3" strokeDasharray="2 2" />
        ))}
        {Array.from({ length: sig }, (_, i) => (
          <circle key={`s${i}`} cx={sx(i)} cy={headY} r={r} fill={CLAY} opacity="0.9" />
        ))}
        {Array.from({ length: noise }, (_, i) => (
          <circle key={`n${i}`} cx={nx(i)} cy={headY} r={r} fill="var(--line)" stroke={FAINT} strokeWidth="1" />
        ))}
        <text x={14 + sigW / 2} y={headY + 30} textAnchor="middle" fontSize="9" fill={FAINT} fontFamily={mono}>
          signal ×64
        </text>
        <text x={14 + sigW + gap + (span - sigW) / 2} y={headY + 30} textAnchor="middle" fontSize="9"
          fill={FAINT} fontFamily={mono}>
          − noise ×16
        </text>
        <rect x={w / 2 - 40} y={latentY - 10} width="80" height="20" rx="4" fill={CLAY} opacity="0.32"
          stroke={FAINT} strokeWidth="1" />
        <text x={w / 2} y={latentY + 4} textAnchor="middle" fontSize="9" fill={INK} fontFamily={mono}>
          one KV latent
        </text>
      </svg>
      <figcaption style={F.cap}>{caption}</figcaption>
    </figure>
  );
}

/** A cache that grows with the sequence, against a state that does not. */
function StateVsCache({ caption }) {
  const t = [0, 1, 2, 3, 4, 5];
  return (
    <figure style={F.fig}>
      <svg viewBox="0 0 260 124" width="100%" style={{ maxWidth: 300 }} role="img" aria-label={caption}>
        <text x="0" y="10" fontSize="9.5" fill={FAINT} fontFamily={mono}>KV cache</text>
        {t.map((i) => (
          <rect key={i} x={i * 42} y={18} width="34" height={6 + i * 5} rx="2" fill="var(--line)" />
        ))}
        <text x="0" y="80" fontSize="9.5" fill={FAINT} fontFamily={mono}>recurrent state</text>
        {t.map((i) => (
          <rect key={i} x={i * 42} y={88} width="34" height="18" rx="2" fill={CLAY} opacity="0.85" />
        ))}
        <text x="130" y="120" textAnchor="middle" fontSize="9" fill={FAINT} fontFamily={mono}>
          tokens read →
        </text>
      </svg>
      <figcaption style={F.cap}>{caption}</figcaption>
    </figure>
  );
}

/** A stack of layers, coloured by kind — the shape most hybrids actually have. */
function LayerStack({ layers, legend, caption }) {
  const h = 9, gap = 2.5;
  return (
    <figure style={F.fig}>
      <svg viewBox={`0 0 178 ${layers.length * (h + gap) + 18}`} width="100%" style={{ maxWidth: 210 }}
        role="img" aria-label={caption}>
        {layers.map((k, i) => (
          <rect key={i} x="0" y={i * (h + gap)} width={k === 1 ? 118 : 78} height={h} rx="2"
            fill={k === 1 ? CLAY : "var(--line)"} opacity={k === 1 ? 0.9 : 1} />
        ))}
        <text x="0" y={layers.length * (h + gap) + 12} fontSize="9" fill={FAINT} fontFamily={mono}>
          {legend}
        </text>
      </svg>
      <figcaption style={F.cap}>{caption}</figcaption>
    </figure>
  );
}

/**
 * A windowed matrix with a sink drawn beside it, detached from the sequence.
 *
 * The detachment is the whole point: a sink is not a position in the context that
 * the model learned to dump attention on, it is a per-head parameter competing in
 * the same softmax. Drawing it as column zero would teach the wrong thing.
 */
function SinkGrid({ n = 14, w = 4, caption, size = 13 }) {
  const g = size, pad = 1, gap = g * 0.85, x0 = g + gap;
  const cells = [];
  for (let i = 0; i < n; i++) {
    cells.push(<rect key={`sink-${i}`} x={0} y={i * g} width={g - pad} height={g - pad} rx={1.5}
      fill={CLAY} opacity={0.34} />);
    for (let j = 0; j <= i; j++) {
      const on = i - j < w;
      cells.push(<rect key={`${i}-${j}`} x={x0 + j * g} y={i * g} width={g - pad} height={g - pad} rx={1.5}
        fill={on ? CLAY : "var(--line)"} opacity={on ? 0.92 : 1} />);
    }
  }
  const width = x0 + n * g;
  return (
    <figure style={F.fig}>
      <svg viewBox={`-1 -1 ${width + 2} ${n * g + 14}`} width="100%" style={{ maxWidth: 268 }}
        role="img" aria-label={caption}>
        {cells}
        <text x="0" y={n * g + 10} fontSize="9" fill={FAINT} fontFamily={mono}>sink · window</text>
      </svg>
      <figcaption style={F.cap}>{caption}</figcaption>
    </figure>
  );
}

const band = (w) => (i, j) => (i - j < w ? "on" : "dim");
const everyNth = (n, w) => (i, j) => (i - j < w || j % n === 0 ? "on" : "dim");
const alt = (n) => Array.from({ length: n }, (_, i) => ((i + 1) % 6 === 0 ? 1 : 0));
/** n layers where every kth is the exact one — for stacks with a stated ratio. */
const ratio = (n, k) => Array.from({ length: n }, (_, i) => ((i + 1) % k === 0 ? 1 : 0));

/* --------------------------------------------------------------- content -- */

/**
 * Keyed by the exact `attn` string used in MODELS. `why` is the problem, `how` is
 * the mechanism, `cost` is what it gives up — every one of these trades something,
 * and a page that only lists benefits teaches nothing.
 */
const EXPLAIN = {
  "Grouped-query attention": {
    family: "share",
    how: [
      "Attention works by having every head write down notes about each token it has read — a key and a value — and keep them for as long as the conversation lasts. That pile of notes is the KV cache, and with 64 heads you are keeping 64 separate piles.",
      "Grouped-query attention makes the heads share. The heads still ask different questions, because each keeps its own query. They just consult a filing cabinet held in common: 64 questioners, 8 cabinets, 8 questioners per cabinet.",
    ],
    cost: "The shared notes cannot be tailored to any one head, so each head is reading a slightly less suitable summary than it would have written for itself. In practice the loss is small and the memory saving is large, which is why almost everything uses it.",
    fig: <Heads q={8} kv={2} caption="Eight query heads sharing two key/value heads — a 4:1 group." />,
  },

  "MLA (Multi-head Latent Attn)": {
    family: "share",
    how: [
      "Sharing notes between heads only goes so far. Multi-head Latent Attention asks a different question: why store the notes at all, when you could store a compressed summary and rebuild the notes when you need them?",
      "Each token's keys and values are squeezed through a deliberately narrow bottleneck into a small latent vector. That vector is what gets cached. When a later token wants to attend, the full keys and values are reconstructed from it on the spot.",
    ],
    cost: "You trade memory for arithmetic — the expansion is real work done on every step. And position cannot survive the squeeze, so a small slice of each head is left uncompressed to carry it, which is why MLA configs report a split like 64 RoPE dims and 128 NoPE dims.",
    fig: <Latent caption="Keys and values compressed to a latent, cached, then rebuilt on demand." />,
  },

  "GDLA (Grouped Differential Latent Attn)": {
    family: "share",
    how: [
      "Motif 3 keeps MLA's compressed latent and stacks a second idea on top of it. Differential attention cancels noise by running two attention maps and subtracting one from the other — but done symmetrically that spends half the head budget estimating what to ignore, which is a lot of capacity to give to a correction term.",
      "So Motif splits the heads unevenly: 64 query heads on the signal path against 16 on the noise path, the signal heads repeated four to one so the subtraction still lines up head for head. What the noise path attended to is taken back off what the signal path found, scaled by a coefficient the model computes per token rather than fixed in advance. Both paths read the same low-rank KV latent, so the second path costs nothing in cache — only the arithmetic.",
    ],
    cost: "The noise heads never read for their own sake. They exist to be subtracted, and on a layer where the signal was already clean the subtraction takes away something real. The split is also frozen at training time: 64 against 16 is a standing bet about how much of attention is noise, and nothing at inference gets to revise it.",
    fig: <DiffHeads caption="An uneven split: many signal heads, a few noise heads to subtract, one shared latent." />,
  },

  "Sliding-window + global": {
    family: "less",
    how: [
      "Most of what a word needs in order to be understood is sitting right next to it. Full attention ignores that: every token dutifully re-reads the entire history, whether or not it was ever going to matter.",
      "So most layers are given a window — they may look back a fixed span, say 512 or 1024 tokens, and no further. Every few layers one is left global and may see everything — every other layer in some models here, every seventh in others. Local layers do the cheap work; the occasional global layer carries information across the long distances.",
    ],
    cost: "Anything that has to travel further than the window can only do so by riding through a global layer, so long-range facts pass through a narrow channel. Set the ratio too aggressively and the model stops being able to connect distant things at all.",
    fig: <Grid cell={band(4)} caption="A windowed layer: only the band near the diagonal is read." />,
  },

  "Sliding-window + attention sinks": {
    family: "less",
    how: [
      "A windowed layer has a problem the window itself does not solve. Softmax has to sum to one, so a head must always distribute its full attention somewhere, even on a step where nothing it can see is relevant. The mass lands on whatever is nearest, and that noise is then written into the residual stream as though it were a finding.",
      "A sink is somewhere else for that mass to go: a learned per-head quantity that sits in the softmax alongside the real tokens without being a token. A head with nothing to read attends to its sink and contributes almost nothing, which is the honest answer.",
      "IBM's Granite SWASH models implement it as a scaling step after attention rather than an extra logit — the head's output is scaled by the sink weighed against the log-sum-exp of its own scores — but the effect is the same, and it is why they can push the window down to 128 tokens.",
    ],
    cost: "The sink is another thing that has to be trained, and it changes the arithmetic enough that some inference kernels cannot express it: Granite's card rules out SDPA as a backend entirely. Attention that can decline is also attention that can decline wrongly, and a head that learns to sink too readily is simply a head that stopped working.",
    fig: <SinkGrid caption="A windowed layer plus a sink: somewhere for attention to go that is not a token." />,
  },

  "Sparse + long-context": {
    family: "less",
    how: [
      "The same intuition as a sliding window, but the choice of what to read is learned rather than fixed by position — the model selects which earlier tokens are worth attending to and skips the rest.",
      "This is the label the atlas uses for closed frontier models — Grok and Gemini — where the vendor has said the attention is sparse and built for very long context but has not published the mechanism.",
    ],
    cost: "Nothing here is verifiable from a technical report. Treat this row as the vendor's own characterisation, not as a described algorithm; the atlas records it as reported and no further.",
    fig: <Grid cell={everyNth(4, 2)} caption="Schematic only: a few selected columns plus the local band." />,
  },

  "MSA sparse attention": {
    family: "less",
    how: [
      "MiniMax's own sparse attention, used to reach a one-million-token window. Like other sparse schemes it reads a chosen subset of the history rather than all of it, keeping the cost of a very long context tractable.",
    ],
    cost: "MiniMax reports the mechanism and the window but not a full accounting of what the sparsity gives up, so the atlas does not claim one.",
    fig: <Grid cell={everyNth(5, 2)} caption="A sparse read: most of the history is skipped each step." />,
  },

  "MLA + DeepSeek Sparse Attn": {
    family: "less",
    how: [
      "Two savings stacked. MLA shrinks what each cached token costs to store; DeepSeek Sparse Attention shrinks how many of those tokens get read at all.",
      "They compose well because they attack different halves of the same bill — one is about memory per token, the other about work per step.",
    ],
    cost: "Two approximations layered on one another, each individually small. The combined effect on quality is harder to attribute than either alone.",
    fig: <Grid cell={everyNth(4, 3)} caption="Sparse selection on top of a latent-compressed cache." />,
  },

  "DSA + MLA (IndexShare)": {
    family: "less",
    how: [
      "GLM-5.2's refinement of the same pairing. Choosing which tokens to read is itself work — you have to score the candidates — and doing that independently in every layer duplicates effort.",
      "IndexShare computes the selection once and reuses it, so the cost of deciding what to read is paid a handful of times rather than once per layer. Zhipu reports it cuts per-token FLOPs by 2.9x at a one-million-token context.",
    ],
    cost: "Layers no longer choose independently what to attend to. Sharing an index assumes the layers want roughly the same tokens, which is a real assumption about how the stack behaves.",
    fig: <Grid cell={everyNth(4, 2)} caption="One selection index, computed once and shared across layers." />,
  },

  "Hybrid: CSA + HCA": {
    family: "less",
    how: [
      "DeepSeek V4 pairs two attention types in one stack rather than applying a single compromise everywhere — some layers run one, some the other, so the model can be cheap in most places and exact where it matters.",
    ],
    cost: "Hybrids are harder to serve: two kinds of layer mean two code paths, two memory profiles, and a stack whose cost is no longer uniform with depth.",
    fig: <LayerStack layers={alt(18)} legend="two layer types, interleaved"
      caption="A hybrid stack: the cheap layer type dominates, punctuated by the exact one." />,
  },

  "CSA2 (Compressed Sparse Attn 2)": {
    family: "less",
    how: [
      "Sparse attention already skips most of the sequence. What CSA2 goes after is the work that survives the skipping: every layer still projects its own keys and values, and every layer still runs an indexer to decide which blocks are worth reading.",
      "So each layer is given one of three fixed modes. A Full layer does the work and publishes it. A Reindex layer reuses the keys and values from below but picks its own blocks. A Reuse layer takes both — the same cache and the same selection. The modes are static, set at design time rather than chosen per token, so the serving cost of a layer is known before a request arrives.",
      "The decoder adds a hierarchy on top: the first Full layer proposes a candidate pool and every indexer above it chooses only from that pool. Indexing then costs the same whether the context is 64K or a million tokens, because the pool is a fixed size.",
    ],
    cost: "Everything above a Full layer inherits its judgement. A block that layer's indexer passed over is not merely unread — it is absent from the candidate pool, so no later layer can ask for it however much it would have mattered. The gain is bought by making a few early layers responsible for what the rest of the stack is allowed to see.",
    fig: <LayerStack layers={[1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]}
      legend="40 layers · 4 in Full mode"
      caption="Only the wide layers project KV; the rest reindex or reuse what those publish." />,
  },

  "Mamba-2 SSM + GQA attn": {
    family: "remember",
    how: [
      "Every mechanism above still keeps a cache that grows as the sequence grows. A state-space model refuses to. It reads tokens one at a time and folds each into a fixed-size state — the state is the same size after a million tokens as after ten.",
      "That makes long-context cost flat instead of climbing. The catch is that a fixed state cannot hold everything, so Nemotron keeps a minority of ordinary attention layers to restore exact recall of specific earlier tokens.",
    ],
    cost: "A recurrent state is a lossy summary. Anything it did not think worth keeping is simply gone, which is precisely what the interleaved attention layers are there to rescue.",
    fig: <StateVsCache caption="A KV cache grows with every token; a recurrent state does not." />,
  },

  "Gated DeltaNet + gated attn": {
    family: "remember",
    how: [
      "Linear attention keeps a fixed-size memory, but a naive one just keeps adding to it until everything blurs together. The delta rule fixes that: when a new fact arrives, the memory is updated by the difference between what it already predicts and what it should — write the correction, not another copy.",
      "The gate decides how much of the old memory to keep at each step, so the model can deliberately forget. Qwen interleaves these layers with ordinary gated attention, on the same reasoning as Nemotron: fixed-size memory for the bulk, real attention for exact recall.",
    ],
    cost: "Writing corrections into a bounded memory means old detail is genuinely overwritten. What survives is whatever the gate judged worth keeping, and that judgement is learned, not guaranteed.",
    fig: <StateVsCache caption="Bounded memory, updated by correction rather than accumulation." />,
  },

  "Hybrid linear + full": {
    family: "remember",
    how: [
      "The named linear layers — Gated DeltaNet, KDA, Mamba-2 — each argue for a particular way of writing to a fixed-size memory. Strip the branding and the same bargain sits underneath all of them, and some labs describe their stack in exactly those plain terms: most layers cost linear time and carry a constant-size state, a minority are ordinary softmax attention, and the ratio between them is the design.",
      "Solar Open 2 states it as three linear layers to every exact one, twelve times over 48 layers. The linear layers carry the bulk of the sequence cheaply; the softmax layers are the model's only route back to a specific token far behind it, so where they sit in the stack matters as much as how many there are.",
    ],
    cost: "Naming the shape without naming the mechanism hides the part that decides quality. Two models can both be three-to-one hybrids and forget quite differently, because what the linear layer does on write is the whole question.",
    fig: <LayerStack layers={ratio(24, 4)} legend="3 linear · 1 full, repeating"
      caption="Three cheap layers per exact one, repeated through the stack." />,
  },

  "HCA + MLA-DSA (37:6 layers)": {
    family: "less",
    how: [
      "ERNIE 5.5 Flash splits its attention by price. Most layers, 37 of 43, use Heavily Compressed Attention: they keep one cache entry for every 128 tokens, so they see the whole context only in summary.",
      "The other six are Multi-head Latent Attention with DeepSeek Sparse Attention. They keep a real cache and an indexer picks which of it to read, so one layer in seven can still retrieve an exact detail from anywhere in the window.",
    ],
    cost: "A fact that matters has to survive either the compression in the cheap layers or the indexer's selection in the six exact ones. A detail that is averaged away in the summaries and not chosen by the indexer is not available anywhere in the stack.",
    fig: <LayerStack layers={ratio(42, 7)} legend="43 layers: 37 HCA \u00b7 6 MLA-DSA"
      caption="One exact-retrieval layer in seven; the rest read a compressed summary." />,
  },

  "Gated DeltaNet + QSA (30:10 layers)": {
    family: "remember",
    how: [
      "Qwen4 keeps the shape Qwen3.8-Flash-Next introduced: three Gated DeltaNet layers, each holding a fixed-size state, then one Qwen Sparse Attention layer, repeated ten times over 40 layers.",
      "The sparse layer chooses micro-blocks rather than single tokens and reads a budget of 512 blocks or 2,048 tokens, which keeps long-context cost bounded at this small size.",
    ],
    cost: "Same trade as the larger model: exact recall rests on the quarter of layers that can retrieve, and those judge relevance a block at a time.",
    fig: <LayerStack layers={ratio(40, 4)} legend="30 Gated DeltaNet \u00b7 10 QSA"
      caption="Ten repeats of three linear layers to one sparse." />,
  },

  "IndexPool + SWA (12:30 layers)": {
    family: "less",
    how: [
      "Hy4 flash uses MLA everywhere, so every cache is already compressed into a latent, and then limits what each layer reads. Three layers in four see only the last 512 tokens.",
      "The fourth uses IndexPool, which groups the history and selects up to 2,048 tokens by group, so long-range information still has a path through the stack.",
    ],
    cost: "Long-range retrieval happens only in a quarter of the layers, and only for what the grouped selection picks. Something that falls in a group the indexer passes over is visible to no layer once it is more than 512 tokens back.",
    fig: <LayerStack layers={ratio(40, 4)} legend="42 layers: 12 IndexPool \u00b7 30 sliding-window"
      caption="One sparse long-range layer in four; the rest look 512 tokens back." />,
  },

  "MSA2 sparse attention": {
    family: "less",
    how: [
      "MiniMax-M4 puts one mechanism on all 68 of its attention layers. Keys and values are shared across query heads, multi-query style, so the cache holds one set per layer.",
      "Each query then reads only fine-grained blocks that a compressed, multi-head indexer selects, and the cache itself is split across two levels of memory, served by a system MiniMax calls MFlashKV.",
    ],
    cost: "Every layer depends on the indexer, so there is no full-attention layer to fall back on for exact recall, and sharing keys and values across heads gives the heads less room to attend to different things.",
    fig: <LayerStack layers={Array.from({ length: 23 }, () => 0)} legend="68 layers, all MSA2"
      caption="Every layer sparse; no full-attention layer in the stack." />,
  },

  "SDA + SSA (30:10 layers)": {
    family: "remember",
    how: [
      "Solar Mini 4.5 uses the common three-to-one shape: three linear-attention layers holding a fixed-size state, then one layer that can look back at exact tokens, repeated ten times.",
      "Upstage changes both halves. Its Solar Delta Attention makes the linear layers' decay gates cheaper to compute, and its Solar Sparse Attention lets the exact layer read only selected past tokens instead of all of them.",
    ],
    cost: "No layer reads the whole history in full: exact recall rests on ten sparse layers and on what their selection keeps.",
    fig: <LayerStack layers={ratio(40, 4)} legend="30 Solar Delta \u00b7 10 Solar Sparse"
      caption="Ten repeats of three linear layers to one sparse." />,
  },

  "KDA + gated DSA (69:24 layers)": {
    family: "remember",
    how: [
      "Kimi K3.1 Pro keeps K3's split of 69 linear KDA layers to 24 others, and changes what the 24 do. In K3 they were full softmax attention; here they are gated DeepSeek Sparse Attention, which keeps every key in the cache but has a small indexer pick the 2,048 positions each query will actually read.",
      "So the stack no longer contains a single layer that reads everything. The linear layers hold a fixed-size summary, and the sparse layers retrieve a chosen slice of the exact history.",
    ],
    cost: "Exact recall now depends on the indexer choosing well. A position it passes over is not read by that layer at all, and with no full-attention layer left, there is nowhere in the stack that is guaranteed to see it.",
    fig: <LayerStack layers={Array.from({ length: 31 }, (_, i) => ((i + 1) % 4 === 0 || i === 30 ? 1 : 0))} legend="93 layers: 69 KDA · 24 gated DSA"
      caption="Every fourth layer, and the last, is sparse attention rather than full attention." />,
  },

  "KDA + full attn (69:24 layers)": {
    family: "remember",
    how: [
      "Kimi K3 takes the same bargain to its most explicit form. Of its 93 layers, 69 are Kimi Delta Attention — linear, gated, fixed-size state — and 24 are full softmax attention, roughly one exact layer for every three cheap ones.",
      "Moonshot reports this cuts KV-cache memory by up to 75% and decodes up to six times faster at a million tokens. The unusual part is that K3 uses no positional embedding at all: order is carried implicitly by the recurrence's own gating and decay.",
    ],
    cost: "The ratio is a tuned guess. Too few full-attention layers and exact long-range recall degrades; too many and the memory saving evaporates.",
    fig: <LayerStack layers={alt(24)} legend="69 KDA · 24 full attention"
      caption="Roughly three linear layers per exact one, through 93 layers." />,
  },

  "Gated DSA + IndexCache": {
    family: "less",
    how: [
      "Sparse attention keeps the whole cache and reads a slice of it. An indexer scores the sequence, the top 2,048 blocks are attended to, everything else is skipped. Hy4 preview runs that on all 78 of its layers \u2014 there is no exact layer anywhere in the stack \u2014 with a gate on the output.",
      "The indexer is the part that gets expensive when every layer needs one, because each layer scores the sequence again to reach nearly the same answer. IndexCache computes the selection once and reuses it in the layers above, on the bet that which tokens matter is a property of the sequence more than of the depth.",
    ],
    cost: "That bet is the risk. If the useful context genuinely shifts between early and late layers, a reused index hides the shift, and nothing downstream can recover a block the first indexer passed over.",
    fig: <LayerStack layers={Array.from({ length: 26 }, () => 0)} legend="78 layers, all sparse"
      caption="No exact layer in the stack; the index is computed once and reused." />,
  },

  "KDA + CSA (7:1 layers)": {
    family: "remember",
    how: [
      "Ling 3.3 flash keeps Ling 3.2's layout exactly: seventy-two layers, seven linear KDA layers to every exact one, nine exact layers in all.",
      "What changes is the exact layer. In 3.2 it was gated MLA reading the whole context. Here it is compressed sparse attention: an indexer scores keys that have been compressed four to one, and the layer reads only the 2,048 tokens it ranks highest. The KDA layers already carried a fixed-size state, so now no layer in the stack does work that grows with the length of the context at read time.",
    ],
    cost: "Exact recall now passes through two filters at once: only nine layers can do it, and each of those sees only what its indexer selects from a compressed view of the keys. A detail the compression blurs, or the indexer ranks low, has no other route back in.",
    fig: <LayerStack layers={ratio(72, 8)} legend="63 KDA · 9 compressed sparse"
      caption="Same nine-in-seventy-two layout as Ling 3.2; the exact layers now read a fixed 2,048 tokens." />,
  },

  "GDP + DSA (40:12 layers)": {
    family: "remember",
    how: [
      "Mistral 5 Flash's 52 token mixers are mostly linear. Forty are Gated DeltaProduct layers: like DeltaNet they keep a fixed-size state and correct it toward each new key and value, but they apply three Householder updates per token instead of one, which lets the state represent transformations a single update cannot.",
      "The other twelve are softmax attention, placed one in every four or five mixers, and even those are sparse: an indexer picks 2,048 past tokens and the layer reads only those. They share a single KV head and use no rotary embedding, so they hold no position information of their own; order comes from the recurrent layers between them.",
    ],
    cost: "Three Householder steps per token make each linear layer about three times the recurrent work of a DeltaNet layer. With no rotary embedding on any attention layer, the model's sense of distance depends entirely on the linear layers' state, and on whether that holds up over a million tokens.",
    fig: <LayerStack layers={[0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]}
      legend="40 Gated DeltaProduct · 12 sparse attention"
      caption="The 52 mixer sublayers in order, read off params.json; feed-forward sublayers omitted." />,
  },

  "GDP + DSA (32:8 layers)": {
    family: "remember",
    how: [
      "Mistral 5 Nano is Flash's design at a smaller size: 40 token mixers, 32 of them Gated DeltaProduct linear layers with a fixed-size state, and 8 sparse softmax attention layers.",
      "As in Flash, the attention layers read only the 2,048 tokens an indexer selects, share one KV head and carry no rotary embedding. The spacing is wider in the middle of the stack, one exact layer every five mixers rather than every four.",
    ],
    cost: "Eight exact layers is a thin allowance for a 1M window. Whatever the linear state cannot hold has to be recovered by those eight, each limited to 2,048 tokens.",
    fig: <LayerStack layers={[0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]}
      legend="32 Gated DeltaProduct · 8 sparse attention"
      caption="The 40 mixer sublayers in order, read off params.json; feed-forward sublayers omitted." />,
  },

  "KDA + gated MLA (7:1 layers)": {
    family: "remember",
    how: [
      "Ling 3.0's design pushed one step further: seven linear KDA layers to every MLA layer instead of five, so only nine layers in seventy-two keep a real cache, and each of those compresses it into a low-rank latent.",
      "The one structural addition is a per-head gate on the MLA layers' output, which lets each head scale down what it contributes. On a stack where so few layers do exact retrieval, it gives those layers a way to stay quiet when they have nothing precise to add rather than mixing noise into every token.",
    ],
    cost: "One exact layer in eight is thinner than Ling 3.0's one in six, at a model four and a half times larger. Whatever long-range recall the KDA state cannot hold now rests on nine layers, and nothing in the stack can be swapped back to full attention afterwards if that proves too few.",
    fig: <LayerStack layers={ratio(72, 8)} legend="63 KDA \u00b7 9 gated MLA"
      caption="Nine exact layers in seventy-two, one in every eight." />,
  },

  "KDA + MLA (5:1 layers)": {
    family: "remember",
    how: [
      "The cheapest ratio in this table: five linear KDA layers for every one that keeps a real cache, and even that one is MLA, compressing its keys and values into a low-rank latent rather than storing them per head.",
      "What sets Ling 3.0 apart is not the ratio but when it was chosen. Most hybrids are softmax models converted afterwards, the linear layers distilled to imitate what the attention layers already learned. Ant Group says this stacking was in place from the first pre-training step, so the model never had exact attention everywhere to lose.",
    ],
    cost: "One exact layer in six is a thin thread for precise long-range recall, and a native hybrid cannot be un-converted if the ratio turns out to be too aggressive — there is no softmax original to fall back to.",
    fig: <LayerStack layers={ratio(42, 6)} legend="35 KDA · 7 MLA"
      caption="Seven exact layers in forty-two, fixed before training began." />,
  },

  "KDA + DSA (34:11 layers)": {
    family: "remember",
    how: [
      "Every hybrid so far has paired a cheap layer with an expensive one. GLM-5.3-Flash pairs a cheap layer with a second cheap layer. Thirty-four of its forty-five are linear KDA, carrying a fixed-size state; the other eleven are DeepSeek Sparse Attention, which keeps the whole cache but reads only the 2,048 blocks its indexer picks out.",
      "That changes what the ratio is for. When the exact layer is quadratic you place as few as you can bear; when it only reads a bounded slice you can afford one every fourth layer, and Z.ai does. The attention layers also carry no rotation at all \u2014 the config leaves all 256 head dimensions unrotated \u2014 so order reaches them through the linear layers' recurrence and the indexer's choices instead.",
    ],
    cost: "The indexer is now load-bearing twice over. Nothing in these forty-five layers ever reads the whole sequence exactly, so a token the top-k misses is not recoverable further up the stack.",
    fig: <LayerStack layers={ratio(45, 4)} legend="34 KDA \u00b7 11 DSA"
      caption="One sparse-exact layer every fourth, through 45 layers." />,
  },

  "Gated DeltaNet + QSA (36:12 layers)": {
    family: "remember",
    how: [
      "The same 3:1 shape Qwen has used since Qwen3.5, with the exact quarter swapped out. Three Gated DeltaNet layers carry the constant-size state; the fourth was gated softmax attention and is now Qwen Sparse Attention.",
      "The difference is the unit of selection. Token-level sparse attention scores every token and keeps the best; QSA scores micro-blocks and keeps 512 of them, or about 2,048 tokens. Fewer things to score means less latency at long context, which is the cost that actually bites once agent traces rather than documents are what fills the window.",
    ],
    cost: "Relevance is decided a block at a time. A single important token inside an otherwise dull block is judged by the company it keeps.",
    fig: <LayerStack layers={ratio(48, 4)} legend="36 Gated DeltaNet \u00b7 12 QSA"
      caption="Twelve repeats of three linear layers to one sparse." />,
  },

  "iRoPE (interleaved RoPE/NoPE)": {
    family: "position",
    how: [
      "Rotary position embedding rotates each token's representation by an amount that depends on where it sits. It works well — until you ask the model to read further than it was trained on, where the rotations reach angles it has never seen.",
      "Llama 4 interleaves. Some layers get the rotation, others get none at all and must infer order from context. The layers without it have nothing to extrapolate incorrectly, which is what lets Scout claim a ten-million-token window.",
    ],
    cost: "A window that long is a claim about the architecture, not a promise about recall. Being able to accept ten million tokens and being able to use them are different things.",
    fig: <LayerStack layers={alt(20)} legend="rotated · unrotated, interleaved"
      caption="Position injected in some layers, deliberately withheld in others." />,
  },

  "GQA + periodic NoPE": {
    family: "position",
    how: [
      "The same idea at small scale, and stated plainly enough to verify: SmolLM3 applies rotary position to most layers and skips it on every fourth, nine of its thirty-six.",
      "It is worth knowing that this is a documented choice. A config file that simply lacks a rope_theta is not evidence of NoPE — that claim needs the technical report, which is why the atlas records it here and not by inference.",
    ],
    cost: "Layers without position have to recover order from content alone. That is cheap and helps length generalisation, but it is not free of any cost — it is a bet that context carries enough of the ordering.",
    fig: <LayerStack layers={Array.from({ length: 20 }, (_, i) => ((i + 1) % 4 === 0 ? 1 : 0))}
      legend="every 4th layer without position"
      caption="Rotation applied to most layers, withheld on a fixed cycle." />,
  },
};

const FAMILIES = [
  { key: "share", title: "Share the notes",
    blurb: "Keep attending to everything, but store less per token." },
  { key: "less", title: "Read less of the page",
    blurb: "Keep the cache, but stop reading all of it on every step." },
  { key: "remember", title: "Remember instead of re-reading",
    blurb: "Refuse the growing cache outright and carry a fixed-size state." },
  { key: "position", title: "Where position comes in",
    blurb: "Not a saving at all — a different bet about reading past the training length." },
];

/* ------------------------------------------------------------------ page -- */

export default function AttentionView() {
  const users = React.useMemo(() => {
    const by = {};
    for (const m of MODELS) (by[m.attn] = by[m.attn] || []).push(m.name);
    return by;
  }, []);

  const undisclosed = (users["Undisclosed"] || []).length;

  return (
    <div style={S.page}>
      <div style={S.shell}>
        <SiteNav current="attention" />

        <header style={{ marginBottom: 30 }}>
          <div style={S.eyebrow}>The attention menu</div>
          <h1 style={{ ...S.title, fontSize: "clamp(28px, 4.4vw, 44px)" }}>
            Every way these models avoid re-reading the page
          </h1>
          <p style={S.sub}>
            Nearly every mechanism below is an answer to one problem, so it is worth stating the
            problem first. Attention lets each token look at every token before it. That is why
            transformers work, and it costs two things that both grow with the length of the text:
            the work of comparing everything to everything, and a pile of stored keys and values —
            the KV cache — that has to be carried for as long as the context lasts. Double the
            context and the reading roughly quadruples while the cache doubles.
          </p>
          <p style={{ ...S.sub, marginTop: 14 }}>
            Every mechanism here buys that cost down, and every one of them pays for it somewhere.
            The interesting question is never whether a scheme is faster — they all are — but what
            it agreed to give up. Those trades are grouped below by the kind of bargain they strike.
          </p>
        </header>

        <div style={A.problemRow}>
          <Grid cell={() => "on"} caption="Full attention: every token reads the whole history." />
          <Grid cell={band(4)} caption="A window: the same stack, reading a fixed span." />
          <Grid cell={everyNth(4, 2)} caption="Sparse: a chosen few, plus what is nearby." />
        </div>

        {FAMILIES.map((fam) => {
          const entries = Object.entries(EXPLAIN)
            .filter(([, v]) => v.family === fam.key)
            .filter(([k]) => users[k]);
          if (!entries.length) return null;
          return (
            <section key={fam.key} style={A.family}>
              <h2 style={A.familyTitle}>{fam.title}</h2>
              <p style={A.familyBlurb}>{fam.blurb}</p>

              {entries.map(([key, v]) => {
                const info = ATTENTION_INFO[key] || {};
                const models = users[key] || [];
                return (
                  <article key={key} style={A.card} data-attn={key}>
                    <div style={A.cardBody}>
                      <h3 style={A.cardTitle}>{key}</h3>
                      <div style={A.usedBy}>
                        {models.length} model{models.length === 1 ? "" : "s"}: {models.join(" · ")}
                      </div>
                      {v.how.map((p, i) => <p key={i} style={A.para}>{p}</p>)}
                      <p style={A.cost}><span style={A.costLabel}>What it gives up.</span> {v.cost}</p>
                      {info.paper && (
                        <a style={A.paper} href={info.paper.url} target="_blank" rel="noreferrer">
                          {info.paper.label} ↗
                        </a>
                      )}
                    </div>
                    <div style={A.cardFig}>{v.fig}</div>
                  </article>
                );
              })}
            </section>
          );
        })}

        <section style={A.family}>
          <h2 style={A.familyTitle}>And the ones nobody will tell you about</h2>
          <p style={A.familyBlurb}>
            {undisclosed} of the {MODELS.length} models in the atlas publish no attention mechanism at
            all — the Claude, GPT and Muse Spark lines among them. They are certainly doing something
            from this menu, and possibly something not on it. The atlas records “Undisclosed” rather
            than guessing, because a plausible guess on a page like this is indistinguishable from a
            fact.
          </p>
        </section>

      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- styles -- */

const F = {
  fig: { margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 },
  cap: { fontSize: 11.5, lineHeight: 1.45, color: FAINT, textAlign: "center", maxWidth: 260 },
};

const A = {
  back: { display: "inline-flex", alignItems: "center", gap: 9, background: "none", border: "none",
    color: SOFT, fontSize: 13.5, cursor: "pointer", padding: "6px 0", marginBottom: 22,
    fontFamily: "inherit" },
  backLogo: { width: 20, height: 20, borderRadius: 4 },
  problemRow: { display: "flex", flexWrap: "wrap", gap: 30, justifyContent: "center",
    padding: "26px 0 34px", borderBottom: `1px solid ${LINE}`, marginBottom: 8 },
  family: { marginTop: 44 },
  familyTitle: { fontFamily: display, fontSize: "clamp(21px, 2.6vw, 28px)", fontWeight: 500,
    color: INK, margin: "0 0 6px", letterSpacing: "-0.01em" },
  familyBlurb: { color: SOFT, fontSize: 14.5, lineHeight: 1.6, maxWidth: 640, margin: "0 0 22px" },
  card: { display: "flex", gap: 30, alignItems: "flex-start", flexWrap: "wrap",
    background: "var(--card)", border: `1px solid ${LINE}`, borderRadius: 10,
    padding: "22px 24px", marginBottom: 16, boxShadow: "var(--shadow)" },
  cardBody: { flex: "1 1 340px", minWidth: 0 },
  cardFig: { flex: "0 1 260px", display: "flex", justifyContent: "center", paddingTop: 6 },
  cardTitle: { fontFamily: mono, fontSize: 14, fontWeight: 600, color: INK, margin: "0 0 6px",
    letterSpacing: "-0.01em" },
  usedBy: { fontFamily: mono, fontSize: 11, color: FAINT, marginBottom: 14, lineHeight: 1.5 },
  para: { color: INK, fontSize: 14.5, lineHeight: 1.68, margin: "0 0 12px" },
  cost: { color: SOFT, fontSize: 13.5, lineHeight: 1.6, margin: "14px 0 0",
    borderLeft: `2px solid ${CLAY}`, paddingLeft: 12 },
  costLabel: { color: CLAY, fontWeight: 600 },
  paper: { display: "inline-block", marginTop: 14, fontFamily: mono, fontSize: 11.5,
    color: SOFT, textDecoration: "none", borderBottom: `1px solid ${LINE}` },
};
