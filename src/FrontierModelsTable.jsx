import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { ProviderMark } from "./providerIcons.jsx";
import SiteNav from "./SiteNav.jsx";

// Data current as of June 2026. Compiled from public provider docs, model cards,
// and third-party architecture analyses. "—" = not publicly disclosed / N/A.
export const MODELS = [
  // ---- July 2026 wave (added after original build) ----
  { name: "Sarvam 105B", provider: "Sarvam AI", released: "2026/03", type: "Mid", arch: "Sparse MoE", params: "105B", active: "10.3B",
    attn: "MLA (Multi-head Latent Attn)", modality: "Text", context: 131072, maxOut: null, license: "Apache 2.0", open: true, intel: 12, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null,
    training: [
      { label: "Pre-training", tokens: "12T", detail: "Trained from scratch on 12T tokens — notably fewer than the smaller 30B sibling's 16T. Corpus spans code, general web, specialised knowledge corpora, mathematics and multilingual content, with a substantial share of the budget allocated to the 10 most-spoken Indian languages. Run in three phases: long-horizon pre-training, mid-training, then a long-context extension phase." },
      { label: "SFT", tokens: null, detail: "Supervised fine-tuning on a large corpus of prompts curated for difficulty, quality and domain diversity, topped up with synthetic prompts generated from the pre-training domain mixture to fill underrepresented areas. Prompts are pre-filtered with open-source models and early checkpoints to drop anything trivially solvable or consistently unsolved, keeping the curriculum effective." },
      { label: "RL", tokens: null, detail: "Reinforcement learning as the final stage; Sarvam describes both models as reasoning models trained on in-house curated data at every stage. Specific RL algorithm and token budget not disclosed." },
    ],
    note: "India's flagship open model, from Sarvam AI. 105B total / 10.3B active (9.8%) across 32 MLA layers \u2014 the larger Sarvam switches from GQA to Multi-head Latent Attention with KV LayerNorm and a NoPE + RoPE mix. Large vocabulary tuned for Indic languages. Apache 2.0. Architecture verified from its config.json via Raschka's gallery." },
  { name: "Sarvam 30B", provider: "Sarvam AI", released: "2026/03", type: "SLM", arch: "Sparse MoE", params: "30B", active: "2.4B",
    attn: "Grouped-query attention", modality: "Text", context: 131072, maxOut: null, license: "Apache 2.0", open: true, intel: 6, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null,
    training: [
      { label: "Pre-training", tokens: "16T", detail: "Trained on 16T tokens — more than the larger 105B model's 12T, an unusual inversion. Same corpus recipe: code, general web, specialised knowledge, mathematics and multilingual data with heavy weighting toward the 10 most-spoken Indian languages, across three phases (long-horizon pre-training, mid-training, long-context extension)." },
      { label: "SFT", tokens: null, detail: "Supervised fine-tuning on prompts curated for difficulty, quality and domain diversity, augmented with synthetic prompts drawn from the pre-training mixture. Trivially solvable and consistently unsolved prompts are filtered out using open-source models and early checkpoints." },
      { label: "RL", tokens: null, detail: "Final reinforcement-learning stage on in-house curated data. Algorithm and token budget not disclosed." },
    ],
    note: "The smaller of Sarvam AI's pair of Indian-language models: 30B total but only 2.4B active (8%) over 19 GQA layers with QK-Norm. Reasoning-oriented sparse MoE with a large vocabulary for strong Indic coverage. Among the cheapest models on the Artificial Analysis leaderboard." },
  { name: "Kimi K2.6", provider: "Moonshot", released: "2026/04", type: "Frontier", arch: "Sparse MoE", params: "1T", active: "32B",
    attn: "MLA (Multi-head Latent Attn)", modality: "Text + image", context: 256000, maxOut: null, license: "Modified MIT", open: true, intel: 45, intelVersion: "4.1", codingAgent: 33, codingAgentVia: "Claude Code", codingAgentVersion: "1.3", agentic: 31,
    trainingSource: "Moonshot published no training details for K2.6 — neither its blog post nor its model card describes any stage, token budget or recipe. The pipeline below is Kimi K2.5's, taken from that model's technical report (arXiv 2602.02276), and is shown as the closest documented reference rather than as a description of K2.6. The one link Moonshot does state is architectural: the K2.6 model card says it \"has the same architecture as Kimi-K2.5, and the deployment method can be directly reused\". That covers architecture and deployment only — treat the stages here as K2.5's until Moonshot publishes K2.6's own.",
    training: [
      { label: "ViT training", tokens: "~1T", detail: "K2.5 builds its visual encoder separately first. MoonViT-3D is continually pre-trained from SigLIP on image-text and video-text pairs, where the text side mixes alt text, synthetic image and video captions, grounding boxes and OCR output. Unlike Kimi-VL this stage drops the contrastive loss and trains on caption cross-entropy alone. Alignment runs in two steps: MoonViT-3D is first aligned to Moonlight-16B-A3B via the caption loss over roughly 1T tokens at very low FLOPs, then a short second step updates only the MLP projector bridging the encoder to the 1T-parameter LLM." },
      { label: "Joint pre-training", tokens: "15T", detail: "Rather than training a language model and grafting vision on afterwards, K2.5 resumes from a near-final Kimi K2 checkpoint and continues over roughly 15T vision-text tokens at 4K sequence length, improving language and multimodal ability together. The recipe extends K2's distribution by adding unique tokens, shifting proportions toward coding, and capping how many epochs any one source may contribute.",
        curriculum: "The vision-to-text ratio was settled by ablation rather than convention. Standard practice introduces vision late and heavily — 50% of tokens or more — so Moonshot fixed the total vision-text budget and swept both the injection point and the ratio. The result inverted the usual advice: early fusion at a low vision ratio (about 10:90) beat mid-training at 20:80 and late training at 50:50 across vision knowledge, vision reasoning and OCR, while leaving text ability essentially untouched. The text corpus spans four domains — Web Text, Code, Mathematics and Knowledge — with most processing pipelines carried over from Kimi K2." },
      { label: "Mid-training + long context", tokens: null, detail: "A third pre-training stage trains on higher-quality mid-training data and performs long-context activation, extending the window sequentially through YaRN interpolation." },
      { label: "SFT", tokens: null, detail: "Follows the SFT pipeline established by Kimi K2. Candidate responses are synthesised from K2, K2 Thinking and a set of in-house expert models, with domain-specific generation pipelines combining human annotation, prompt engineering and multi-stage verification. The resulting instruction set targets interactive reasoning and precise tool calling rather than single-turn answers." },
      { label: "RL", tokens: null, detail: "Runs inside a Unified Agentic Reinforcement Learning Environment supporting joint text-vision RL and PARL for agent swarms. The policy objective departs from K1.5 by adding token-level clipping, which limits the off-policy divergence that grows when responses come from a stale policy, alongside a squared log-ratio penalty for stability." },
    ],
    note: "K3's immediate predecessor and still a strong open model. Keeps the K2/K2.5 DeepSeek-style backbone unchanged \u2014 1T total, 32B active (3.2%), 61 MLA layers, 384 experts \u2014 with gains coming from the multimodal and agentic training recipe rather than architecture. Note the contrast with K3, which broke from MLA to the KDA hybrid." },
  { name: "GLM-5.1", provider: "Zhipu", released: "2026/04", type: "Frontier", arch: "Sparse MoE", params: "744B", active: "40B",
    attn: "MLA + DeepSeek Sparse Attn", modality: "Text + image", context: 202752, maxOut: null, license: "MIT", open: true, intel: 41, intelVersion: "4.1", codingAgent: 36, codingAgentVia: "Claude Code", codingAgentVersion: "1.3", agentic: 31, training: null,
    note: "The middle release in Zhipu's fast GLM-5 cadence (5 in Feb, 5.1 in Apr, 5.2 in Jun 2026). Architecture is identical to GLM-5 \u2014 744B/40B, 78 MLA layers with DeepSeek Sparse Attention, MTP-capable \u2014 with the entire gain coming from post-training aimed at long-horizon agentic coding." },
  { name: "Laguna XS.2", provider: "Poolside", released: "2026/04", type: "SLM", arch: "Sparse MoE", params: "33B", active: "3B",
    attn: "Sliding-window + global", modality: "Text", context: 131072, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null,
    training: [
      { label: "Pre-training", tokens: ">30T", detail: "Both Laguna models are trained from scratch as MoEs on more than 30T tokens drawn from web, code and synthetic sources.",
        curriculum: "The mixture was fitted empirically rather than hand-tuned: roughly 60 proxy models of ~0.5B parameters were each trained on ~60B tokens sampled from different mixtures across a corpus spanning more than 50 heterogeneous dataset groups — general web, curated educational text, academic papers, raw code, grounded code and synthetic sources — and the resulting surrogate was optimised to pick the final blend. Poolside notes that optimal mixture design at a 30T-token horizon differs materially from short-horizon recipes, since repeat exposure and diversity trade off differently under long training. Web data passes a conservative filter that removes pure noise while preserving recall, narrowing a ~13T-token candidate pool through scoring, ranking and quota-controlled bucketing." },
      { label: "Long-context", tokens: "200B", detail: "Starts from the end-of-decay checkpoint and splits into two equal 100B-token sub-stages: the first extends context to 32K, the second to 128K. YaRN is applied to the global attention layers only, both sub-stages share a 24M-token global batch, and the learning rate follows a cosine decay." },
      { label: "Mid-training", tokens: "~60B", detail: "The largest post-training stage by unique token count — a deliberately broad instruction mix of general chat, explicit reasoning traces and repository-level agentic coding, so the model keeps conversational ability while learning tool use and terminal work." },
      { label: "SFT", tokens: "3 × ~40B", detail: "Three epochs of roughly 40B tokens each with early stopping on eval scores, reusing mid-training's batch size, sequence length, packing, schedule and optimiser.",
        curriculum: "Four components by token share: agentic coding without reasoning at ~30% (single-turn trajectories from an open-source teacher model); the same sample count and source distribution again but augmented with reasoning traces, which swells to ~45% of tokens; a small agentic mathematics corpus at ~3%, filtered for verifiability so only numeric-answer problems remain and easy items are dropped by solve rate against open-weight LLMs; and ~22% non-agentic samples included specifically to stop the model forgetting general capability. On top of this sits 1.3B tokens of multi-harness agentic trajectories from OpenHands, OpenCode and Mini-SWE-Agent, collected with each harness's native behaviour deliberately preserved — custom subagent spawning, context compaction and planning scaffolds included." },
      { label: "RL", tokens: null, detail: "Online reinforcement learning with CISPO, using verifiable rewards only." },
    ],
    note: "The earlier Laguna small model (April 2026), distinct from the July XS 2.1 refresh. 33B total / 3B active (9.1%) over 30 sliding-window + 10 global layers, using gated GQA with QK-Norm, per-layer query-head counts (\u2018attention budgeting\u2019), a 512-token local window, sigmoid MoE routing and 1 shared plus top-8 routed experts. Apache 2.0 here, unlike the OpenMDW licence on the 2.1 releases." },
  { name: "Gemma 4 26B-A4B", provider: "Google", released: "2026/04", type: "SLM", arch: "Sparse MoE", params: "25.2B", active: "3.8B",
    attn: "Sliding-window + global", modality: "Text + image + video", context: 256000, maxOut: 8192, license: "Apache 2.0", open: true, intel: 26, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 11, training: null,
    note: "The sparse sibling of the dense Gemma 4 31B: 25.2B total with 3.8B active (15.1%), using 128 experts of which 8 are routed plus 1 shared per token. Keeps the family's 5:1 sliding-window/global attention backbone with QK-Norm, unified K/V and p-RoPE on global layers, swapping only the dense FFNs for MoE layers. 25 sliding-window + 5 global layers, 262k vocabulary." },
  { name: "Muse Ember 1.1", provider: "Meta", released: "2026/12", type: "Mid", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + video + audio", context: 1000000, maxOut: null, license: "Proprietary", open: false, intel: 37, intelVersion: "5.1", codingAgent: 46, codingAgentVia: "Muse Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "The second Muse Ember, released 8 December 2026, which Meta's docs now recommend over 1.0 for new work. Meta calls it its smallest and most cost-efficient multimodal model, built for high-volume agent work: targeted code changes, tool calls and document extraction run in parallel. It takes text, image, video, audio and PDF, has a 1M-token window, and is priced at $0.07/$0.35 per million tokens, below Ember 1.0's $0.10/$0.50. Architecture undisclosed. Artificial Analysis rates it 37 on Index v5.1, and 46 on the Coding Agent Index v2.1 through Muse Code." },
  { name: "Muse Ember", provider: "Meta", released: "2026/11", type: "Mid", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + video + audio", context: 1000000, maxOut: null, license: "Proprietary", open: false, intel: 36, intelVersion: "5.0", codingAgent: 40, codingAgentVia: "Muse Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Meta's efficient execution model, released 9 November 2026. Meta's docs describe it as built for high-volume, repeated work such as sub-agent tasks, tool calls, routing and processing large collections of files, and suggest pairing it with Muse Spark or Muse Wonder, where the larger model plans and Ember handles the volume. It takes text, image, video, audio and PDF, returns text, and has a 1M-token window, at $0.10/$0.50 per million tokens below 200K of context and three times that above. Architecture undisclosed. Artificial Analysis rates it 36 on Index v5.0 and 40 on the Coding Agent Index v2.1 through Muse Code." },
  { name: "Muse Wonder", provider: "Meta", released: "2026/10", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + video + audio", context: 1048576, maxOut: null, license: "Proprietary", open: false, intel: 40, intelVersion: "5.1", codingAgent: 44, codingAgentVia: "Muse Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Released 12 October 2026 and described in Meta's API docs as its most capable model, built for complex software engineering and long-horizon agentic work, and it is explicitly in preview. It takes text, image, video, audio and PDF input, returns text, has a 1,048,576-token window that the model card qualifies as \"1M tokens at inference\", and exposes reasoning effort from minimal to max. It ships in two variants, and only one of them is in this row. Muse Wonder (muse-wonder-1.0) is on the pay-as-you-go API at $4/$20 per million tokens; Muse Wonder Full, the higher-capability variant, is available only inside Meta's Muse Code product, on the Power Usage and Maximum Usage subscription plans, and setting max reasoning effort on the API does not select it. Artificial Analysis rates Full separately at 47 on Index v5.1 and 55 on the Coding Agent Index v2.1, against Wonder's 40 and 44 recorded here; the row records the one developers can call. The model card publishes no architecture, parameter count or training disclosure." },
  { name: "Muse Spark 1.3", provider: "Meta", released: "2026/09", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + video + audio", context: 1048576, maxOut: null, license: "Proprietary", open: false, intel: 36, intelVersion: "5.0", codingAgent: 37, codingAgentVia: "Muse Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "The current Muse Spark, released 2 September 2026, which Meta's API docs describe as tuned for agentic workflows \u2014 multi-step tool, browser and long-horizon tasks \u2014 with improved coding over 1.2. Same 1,048,576-token window and the same text, image, video, audio and PDF inputs as the rest of the line, and it supports every reasoning effort level including max. One caveat Meta states itself: audio understanding is not fully supported on 1.3 and quality may degrade on requests that include audio, so the docs point audio work at 1.2 instead. Meta positions Spark beneath Muse Wonder, for high-volume, latency- and cost-sensitive work. Architecture, parameters and training are undisclosed. This row was held for about a month because Meta's blog never announced it; the source is Meta's developer documentation, which did." },
  { name: "Muse Spark Open", provider: "Meta", released: "2026/10", type: "Frontier", arch: "Sparse MoE", params: "816B", active: "42B",
    attn: "Grouped-query attention", modality: "Text + image + video + audio", context: 1000000, maxOut: null, license: "Muse Model License", open: true, intel: 25, intelVersion: "5.0", codingAgent: 26, codingAgentVia: "Muse Code", codingAgentVersion: "2.0", agentic: null, vision: 81, training: null,
    note: "Meta's first open-weight frontier release since Llama 4, published 15 October 2026 as the open member of the Muse Spark line, and much larger than anything Meta has opened before: 816B total and 42B active, per the model card. The language model is 62 layers at 8,192 wide, with 256 experts of which 8 are routed per token, and grouped-query attention at 128 query heads to 16 KV heads with a head dimension of 64. The attention block carries an output gate and output norm, and QK-norm is enabled. Embeddings are untied across a 202,048-token vocabulary. A separate 1.8B-parameter Perception Encoder handles vision; the card's line about sparse attention every fourth layer sits under that encoder, so it is not recorded as a property of the language model. The window is given as \"1M at inference\", and input covers text, image, video and audio. The card says this version has additional safety post-training to make it robust as a standalone model without system guardrails, and still recommends deploying it inside a guarded system. Two things set it apart from Llama. The repo sits under a new meta-models organisation, not meta-llama, and downloads are gated behind manual approval under a custom Muse Model License, so the architecture recorded here comes from the public model card rather than config.json, which a gated repo does not serve anonymously. Artificial Analysis rates it 25 on Index v5.0, well below the hosted Muse Spark 1.3's 36, along with 26 on the Coding Agent Index v2.0 and 81 on MMMU-Pro. Meta's own card compares it against other open models of similar size on the AA index as it stood at launch, v4.3, and puts it ahead of Inkling, Nemotron 3 Ultra and Mistral Large 4 but behind Qwen3.8 2.4T-A95B, GLM-5.3 and Kimi K3." },
  { name: "Muse Spark", provider: "Meta", released: "2026/04", type: "Frontier", arch: "Undisclosed", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image + audio", context: 262144, maxOut: null, license: "Proprietary", open: false, intel: 44, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: null,
    note: "The first model out of Meta Superintelligence Labs, shipped 8 April 2026, and the first Meta flagship that is not a Llama. It is also the first one Meta kept closed — no weights, no Hugging Face repo, API and Meta AI only — which breaks the open-weight line that ran from Llama 1 through Llama 4. Meta describes it as natively multimodal, with vision trained into the model rather than attached to a finished text model, and frames it as the first rung of a scaling ladder rather than a finished frontier system. Parameter count, architecture, attention and training are all undisclosed, so the rows below stay empty by design. Meta has since opened part of the line: Muse Spark Open, released in October 2026 with 816B parameters under a custom licence, is an open-weight member of the Spark family. It is a separate release, and nothing Meta has published says it shares this model's weights." },
  { name: "Opus 5.6", provider: "Anthropic", released: "2026/12", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 65, intelVersion: "5.1", codingAgent: 60, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Released 21 December 2026 alongside Sonnet 5.6, at Opus 5.5's price of $4/$20 per million tokens, with the same 1M window and 128K output. Anthropic's announcement singles out vision and spatial reasoning as the biggest gains over 5.5, and says it held back general release to strengthen safeguards that redirect some biology, cybersecurity, cryptography and LLM-pretraining requests to an earlier model. Thinking is adaptive and always on, default effort is medium, and the training-data cutoff is October 2026. Architecture, parameters and training remain undisclosed. Artificial Analysis rates it 65 on Index v5.1, the top of its board when this row was written, and 60 on the Coding Agent Index v2.1 under Claude Code." },
  { name: "Sonnet 5.6", provider: "Anthropic", released: "2026/12", type: "Mid", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 59, intelVersion: "5.1", codingAgent: 57, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Released 21 December 2026 with Opus 5.6, at Sonnet 5.5's price of $2/$10 per million tokens, and made the default model on claude.ai's Free plan. Same 1M window and 128K output, adaptive thinking always on, default effort medium, training-data cutoff October 2026. Anthropic notes that in Claude Code it pulls more tools into context than 5.5 and costs about 10% more at default effort. No architecture or training disclosure. Artificial Analysis rates it 59 on Index v5.1 and 57 on the Coding Agent Index v2.1 under Claude Code." },
  { name: "Opus 5.5", provider: "Anthropic", released: "2026/09", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 58, intelVersion: "5.0", codingAgent: 58, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, vision: 88, training: null,
    note: "Shipped 22 September 2026, and priced below the model it succeeds: $4/$20 per million input/output tokens against Opus 5's $5/$25. Same 1M window and 128K output; default reasoning effort drops from high to medium, and thinking can no longer be disabled at all \u2014 one of four breaking changes Anthropic's migration notes list for code still targeting Opus 5, alongside forced tool use returning an error and thinking blocks now being tied to the specific model and conversation. Architecture, parameters and training remain undisclosed, as with every Claude release. Artificial Analysis rates it 58 under Index v5.0. It led AA's board when this row was written; Gemini 4 Carbon has since edged past it." },
  { name: "Opus 5", provider: "Anthropic", released: "2026/07", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 51, intelVersion: "4.3", codingAgent: 60, codingAgentVia: "Claude Code", codingAgentVersion: "1.5", agentic: 59, vision: 85, training: null,
    note: "Anthropic's new Opus-tier flagship, shipped 24 July 2026, succeeding Opus 4.8. Adds an 'xhigh' reasoning-effort mode and a Fast mode (~2.5x speed at 2x price). Positioned just below Fable 5 \u2014 reported near-Fable intelligence at roughly half the cost. Architecture, parameters and training remain undisclosed, as with the rest of the Claude line. Artificial Analysis framed it as 'Fable 5 level intelligence at a lower cost per task'; the leaderboard now carries its own rows per reasoning effort, and the figures here are the max-effort variant." },
  { name: "Sonnet 5.5", provider: "Anthropic", released: "2026/09", type: "Mid", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 54, intelVersion: "5.0", codingAgent: 56, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, training: null,
    note: "Shipped 28 September 2026 at $2/$10 per million tokens, the same price as Sonnet 5. Same 1M window and 128K output; default effort is high, one step above Opus 5.5's medium. Under the Coding Agent Index v1.5 it held the highest figure in this table, 68 via Claude Code at max effort, above both Opus models released the same month, with AA's per-effort breakdown climbing from 42 at low effort. On v2.0 it scores 59, behind Opus 5.5's 62. No architecture or training disclosure, as with the rest of the Claude line." },
  { name: "Sonnet 5", provider: "Anthropic", released: "2026/06", type: "Mid", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 55, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 50, training: null,
    note: "Sonnet tier crossed to 5 on 30 June 2026, becoming Anthropic's default high-volume workhorse. Roughly 63% on SWE-bench Pro against Opus 5's 79%, at about 0.6x the price. No architecture or training disclosure." },
  { name: "GPT-6.3 Astra", provider: "OpenAI", released: "2026/12", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + audio", context: 1050000, maxOut: 128000, license: "Proprietary", open: false, intel: 62, intelVersion: "5.1", codingAgent: 55, codingAgentVia: "Codex", codingAgentVersion: "2.1", agentic: null, vision: 89, training: null,
    note: "OpenAI's flagship as of 11 December 2026. The new input is audio: the model page lists text, image and audio in, and video is handled through a frame-reading tool rather than as a native modality, so this row does not list it. Same 1,050,000-token window and 128,000-token output as the rest of the GPT-6 family, though input is capped at 922,000 tokens. Priced like 6.2 Astra at $8/$40 per million tokens, with long-context rates above 272,000 input tokens, and the same 18 May 2026 knowledge cutoff, which suggests a post-training refresh rather than a new pre-training run, though OpenAI does not say. Reasoning effort runs low to max. Architecture undisclosed. Artificial Analysis rates it 62 on Index v5.1, 89 on MMMU-Pro and 55 on the Coding Agent Index v2.1 through Codex." },
  { name: "GPT-6.2 Astra", provider: "OpenAI", released: "2026/11", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1050000, maxOut: 128000, license: "Proprietary", open: false, intel: 62, intelVersion: "5.0", codingAgent: 54, codingAgentVia: "Codex", codingAgentVersion: "2.1", agentic: null, vision: 90, training: null,
    note: "The 6.2 refresh of OpenAI's flagship, released 17 November 2026. OpenAI's docs say it can build and revise software, use a computer and work with documents, and give the GPT-6 family's usual 1,050,000-token window and 128,000-token output, text and image in. It is priced at $8/$40 per million tokens, below GPT-6 Astra's $10/$50, with a knowledge cutoff of 18 May 2026. Architecture undisclosed. Artificial Analysis rates it 62 on Index v5.0, 90 on MMMU-Pro, and 54 on the Coding Agent Index v2.1 through Codex." },
  { name: "GPT-6.2 Sol", provider: "OpenAI", released: "2026/11", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1050000, maxOut: 128000, license: "Proprietary", open: false, intel: 54, intelVersion: "5.1", codingAgent: 50, codingAgentVia: "Codex", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Released alongside GPT-6.2 Astra on 17 November 2026, at $2/$10 per million tokens, the same price as GPT-6.1 Sol. Same 1,050,000-token window and 128,000-token output, text and image in, with a knowledge cutoff of 1 June 2026. Architecture undisclosed. Artificial Analysis rates it 54 on Index v5.1, and 50 on the Coding Agent Index v2.1 through Codex at xhigh effort." },
  { name: "GPT-6.1 Terra", provider: "OpenAI", released: "2026/10", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1050000, maxOut: 128000, license: "Proprietary", open: false, intel: 47, intelVersion: "5.1", codingAgent: 49, codingAgentVia: "Codex", codingAgentVersion: "2.1", agentic: null, vision: 85, training: null,
    note: "OpenAI's docs describe it as a fast, efficient model for visual reasoning, precise computer use, and clear, natural writing, and it sits alongside GPT-6.1 Sol in the 6.1 generation. Same 1,050,000-token window and 128,000-token output limit as the rest of the GPT-6 family, text and image in, text out, at $1/$5 per million tokens \u2014 half of Sol's price. Its knowledge cutoff is 1 June 2026, later than Astra's and Sol's 30 April. Reasoning effort runs from none to max. Architecture undisclosed. Artificial Analysis rates it 47 on Index v5.1, 49 on the Coding Agent Index v2.1 through Codex, and 85 on MMMU-Pro." },
  { name: "GPT-6.1 Sol", provider: "OpenAI", released: "2026/09", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1050000, maxOut: 128000, license: "Proprietary", open: false, intel: 55, intelVersion: "5.0", codingAgent: 52, codingAgentVia: "Codex", codingAgentVersion: "2.1", agentic: null, vision: 86, training: null,
    note: "OpenAI's own positioning for this one is explicit: \"near-Astra performance for complex work at a lower cost.\" Same window and output limit as Astra (1,050,000 / 128,000) and the same April 2026 knowledge cutoff, at $2/$10 per million tokens against Astra's $10/$50 \u2014 a fifth of the price for most of the intelligence, the same shape as GPT-5.6 Sol's relationship to that generation's flagship. Reasoning effort is configurable (low/medium/high/xhigh); the coding-agent figure recorded here is the xhigh variant, which Artificial Analysis rates above Astra's own max-effort score on that index. Architecture undisclosed, as with GPT-6 Astra." },
  { name: "GPT-6 Astra", provider: "OpenAI", released: "2026/09", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1050000, maxOut: 128000, license: "Proprietary", open: false, intel: 57, intelVersion: "5.0", codingAgent: 53, codingAgentVia: "Codex", codingAgentVersion: "2.1", agentic: null, vision: 87, training: null,
    note: "The first GPT-6, shipped September 2026, and OpenAI's own docs name it the flagship for complex reasoning and coding, with GPT-5.6 Terra and Luna kept below it on cost. The window is the odd number here: 1,050,000 tokens against a 128K maximum output, where the whole GPT-5.6 line sits on a round 1M. Modalities narrow rather than widen against that line \u2014 text and image in, text out, with audio and video explicitly unsupported, where GPT-5.6 Sol takes audio too. Knowledge cutoff is 30 April 2026. Architecture is undisclosed and this row says so rather than carrying the \"MoE (reported)\" the GPT-5.x rows carry: that label rests on reporting about those models, and nothing equivalent has been published for GPT-6. Artificial Analysis rates it 57 under Index v5.0, one of the few models whose score rose in the v5.0 re-base, and publishes one of the highest MMMU-Pro figures it has, 87." },
  { name: "GPT-6 Luna", provider: "OpenAI", released: "2026/09", type: "Mid", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1050000, maxOut: 128000, license: "Proprietary", open: false, intel: 24, intelVersion: "5.1", codingAgent: 26, codingAgentVia: "Codex", codingAgentVersion: "2.1", agentic: null, vision: 80, training: null,
    note: "OpenAI describes it as \"our most efficient model for focused, high-volume tasks,\" the smallest tier of the GPT-6 family beneath Astra and GPT-6.1 Sol. It keeps the family's 1,050,000-token window and 128,000-token output limit but costs $0.10/$0.50 per million input/output tokens, a hundredth of Astra's price, with prompts over 272K input tokens billed at double. Its knowledge cutoff is 18 May 2026, 18 days later than Astra's and Sol's 30 April. Reasoning effort is configurable across none, low, medium (the default), high, xhigh and max, and input is text and image only. Architecture is undisclosed. Artificial Analysis rates it 24 on Index v5.1 and 26 on the Coding Agent Index v2.1 through Codex at max effort." },
  { name: "GPT-5.6 Sol", provider: "OpenAI", released: "2026/07", type: "Frontier", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + audio", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 47, intelVersion: "4.3", codingAgent: 55, codingAgentVia: "Codex", codingAgentVersion: "1.5", agentic: 58, vision: 83, training: null,
    note: "Top variant of the GPT-5.6 family (9 July 2026), which ships three fixed tiers: Luna, Terra, Sol. Artificial Analysis reports Sol at roughly Fable 5's intelligence for about a third of the cost, and leading its Coding Agent Index at ~80. Token-efficient: ~15k tokens per Index task vs GPT-5.5's 16k. Architecture undisclosed." },
  { name: "GPT-5.6 Terra", provider: "OpenAI", released: "2026/07", type: "Frontier", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 42, intelVersion: "4.3", codingAgent: 62, codingAgentVia: "Codex", codingAgentVersion: "1.3", agentic: 50, vision: 81, training: null,
    note: "Middle tier of the GPT-5.6 family \u2014 OpenAI's intended production default. Reported to land just above Claude Fable 5 on the Artificial Analysis Coding Agent Index while sitting below Sol. No separate Intelligence Index figure published." },
  { name: "GPT-5.6 Luna", provider: "OpenAI", released: "2026/07", type: "Mid", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 38, intelVersion: "4.3", codingAgent: 43, codingAgentVia: "Codex", codingAgentVersion: "1.5", agentic: 47, vision: 79, training: null,
    note: "Cheapest, highest-volume tier of the GPT-5.6 family. Reported to outperform Claude Opus 4.8 on the Coding Agent Index despite the lower tier. Along with Sol it sits on Artificial Analysis's intelligence-vs-cost Pareto frontier (Terra does not)." },
  { name: "Grok 4.7", provider: "xAI", released: "2026/09", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 500000, maxOut: null, license: "Proprietary", open: false, intel: 34, intelVersion: "5.1", codingAgent: 42, codingAgentVia: "Grok Build", codingAgentVersion: "2.1", agentic: null, training: null,
    note: "xAI's docs describe it plainly as \"our flagship model for code and everything else,\" at $2/$6 per million input/output tokens and a 500K window \u2014 narrower than the 1M-class models shipping alongside it this month, and no maximum-output figure is published. Reasoning is configurable rather than fixed. The docs site that hosts this page now brands itself SpaceXAI rather than xAI; this row keeps the provider name used throughout the rest of this table's Grok line rather than changing it off one page, since nothing here confirms the rename extends to how the atlas should credit the model. Architecture undisclosed." },
  { name: "Grok 4.6", provider: "xAI", released: "2026/08", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 500000, maxOut: null, license: "Proprietary", open: false, intel: 44, intelVersion: "4.3", codingAgent: 47, codingAgentVia: "Grok Build", codingAgentVersion: "1.5", agentic: 59, training: null,
    note: "xAI's flagship from 12 August 2026, aimed at long-running agentic work. Keeps Grok 4.5's 500K window and adds an xhigh reasoning tier above the previous high, along with tiered pricing that doubles above a 200K prompt \u2014 the first time the lab has priced long context separately, which says something about what serving it costs. Output length is documented as having no limit rather than as a number, so the max-output column is blank rather than guessing one. Nothing is published about the architecture, so unlike Grok 4.5 and 4.3 this row does not even carry a reported MoE label." },
  { name: "Grok 4.5", provider: "xAI", released: "2026/07", type: "Frontier", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Sparse + long-context", modality: "Text + image", context: 500000, maxOut: null, license: "Proprietary", open: false, intel: 56, intelVersion: "4.1", codingAgent: 64, codingAgentVia: "Grok Build", codingAgentVersion: "1.3", agentic: 49, training: null,
    note: "xAI's flagship as of 8 July 2026, trained in partnership with Cursor and aimed at coding, agentic tool calling and knowledge work. 500K context \u2014 notably smaller than the 2M window of Grok 4.3 \u2014 with configurable reasoning and ~80 tok/s serving. Architecture undisclosed." },
  { name: "Muse Spark 1.1", provider: "Meta", released: "2026/07", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + video + audio", context: 1048576, maxOut: null, license: "Proprietary", open: false, intel: 53, intelVersion: "4.1", codingAgent: 54, codingAgentVia: "Opencode", codingAgentVersion: "1.3", agentic: 40, training: null,
    note: "Meta's follow-up three months after Muse Spark (9 July 2026), and the release that put Meta behind a paid developer API for the first time. The context window goes from roughly 262K to 1M, and Artificial Analysis measured the Intelligence Index rising 43 \u2192 51, with the coding sub-score alone up 12 points \u2014 an unusually large move for a point release. Positioned for agentic work: tool use, computer use and orchestration across external apps, taking text, image, video and audio in and returning text only. Architecture and training remain undisclosed, as with 1.0." },
  { name: "Muse Spark 1.2", provider: "Meta", released: "2026/08", type: "Frontier", arch: "Undisclosed", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image + video + audio", context: 1048576, maxOut: null, license: "Proprietary", open: false, intel: 57, intelVersion: "4.1", codingAgent: 61, codingAgentVia: "tbh", codingAgentVersion: "1.3", agentic: 49, training: null,
    note: "A coding-focused point release on 5 August 2026, shipped alongside Muse Code, Meta's own terminal agent — the two were trained together, which is unusual enough to be the headline: the model is tuned for the harness it runs in. Meta reports scaling training compute on long-horizon coding work, whole-repository generation and end-to-end projects, but publishes no architecture, no parameter count and no token budget, exactly as with 1.0 and 1.1. Takes text, image, video, audio and PDF against one 1M-token budget, returns text. On 10 August Meta said it would open the weights, reversing the closed policy that covered the first three Muse Spark releases; until a repository exists, this stays closed here. Artificial Analysis has rated it, but no score is recorded here yet." },
  { name: "Qwen4 Max", provider: "Alibaba", released: "2026/11", type: "Frontier", arch: "Sparse MoE", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + video", context: 1000000, maxOut: 131072, license: "Proprietary (API)", open: false, intel: 39, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "The flagship of the Qwen4 generation, which Alibaba Cloud's Model Studio documentation describes as a new-generation multimodal model built on a mixture-of-experts architecture, combining text generation, image and video understanding and deep thinking. The documented limits are a 1,000,000-token context, 131,072 output tokens without thinking and 262,144 with it, and a thinking budget that defaults to 131,072. Alibaba publishes no parameter count, layer layout or attention design for Max, so those stay empty; the open Qwen4 35B-A3B shows the generation's architecture, but nothing says Max shares it. Artificial Analysis rates it 39 on Index v5.1." },
  { name: "Qwen4 35B-A3B", provider: "Alibaba", released: "2026/12", type: "SLM", arch: "Sparse MoE", params: "35B", active: "3B",
    attn: "Gated DeltaNet + QSA (30:10 layers)", modality: "Text + image", context: 1048576, maxOut: null, license: "Apache 2.0", open: true, intel: 24, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: 76, training: null,
    note: "The first open-weight Qwen4 model, published 3 December 2026 under Apache 2.0. 35B parameters with 3B active, plus a 20B n-gram embedding and a 2B multi-token-prediction head, which is why the checkpoint totals about 57B. 40 layers in ten repeats of three Gated DeltaNet layers to one Qwen Sparse Attention layer, the same 3:1 shape as Qwen3.8-Flash-Next at a smaller size. The sparse layers have 16 query heads to 2 KV and a budget of 512 blocks or 2,048 tokens; the linear layers have 32 value heads and 16 for query and key. 256 routed experts with 8 active plus one shared, and a native 1,048,576-token window. Alibaba describes the generation's architecture as a hybrid of linear and sparse attention built for long sequences and a small cache. Artificial Analysis rates it 24 on Index v5.1, 76 on MMMU-Pro,." },
  { name: "Qwen3.8-Flash-Next", provider: "Alibaba", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "180B", active: "6B",
    attn: "Gated DeltaNet + QSA (36:12 layers)", modality: "Text + image", context: 262144, maxOut: null, license: "Qwen Community 1.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: null, detail: "No token budget is published. What Alibaba does describe is the optimiser split: Muon and AdamW each applied to the weight categories they suit, with batch-size warmup dropped so training starts at the target batch size. It credits refitted scaling laws for making that safe at a higher learning rate, and reports the effect as fewer optimiser steps to convergence rather than as a quality gain." },
      { label: "Post-training", tokens: null, detail: "Named as a stage with no detail, budget or method published." },
    ],
    note: "Alibaba labels this an experimental preview of the architecture meant to underpin Qwen4, so read every figure as provisional. Four things change at once. Attention pairs Gated DeltaNet with Qwen Sparse Attention, which selects micro-blocks rather than individual tokens on a budget of 512 blocks or 2048 tokens, in a 3:1 layout repeated twelve times over 48 layers. A gated residual replaces the plain one, mixing four branches through a rank-320 bottleneck under a data-dependent read gate. Parameters are scaled through an n-gram embedding of 20M bigram and trigram entries at layer two, which is why the total splits as 125B of model, 51B of that embedding and 4B of MTP head while only 6B fires per token. The MoE is unusually fine-grained even for Qwen: 512 experts, 10 routed plus 1 shared. Weights are the 262K-context preview under a community licence; the 1M-context Qwen3.8-Flash sold through Qwen Cloud is a different artefact and is not this row. Artificial Analysis has not rated it, so every index column is blank." },
  { name: "Qwen3.8 Max", provider: "Alibaba", released: "2026/07", type: "Frontier", arch: "Sparse MoE", params: "2.4T", active: "95B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image + video", context: 1000000, maxOut: 131072, license: "Proprietary (API)", open: false, intel: 34, intelVersion: "5.0", codingAgent: 33, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: 58, vision: 83, training: null,
    note: "Previewed 19 July 2026, days after Kimi K3, and no longer a preview: the id is now qwen3.8-max, and the open-weights base landed on 8 August. That release answered what the preview would not. Active parameters are 95B of the 2.4T, so the largest Qwen serves at roughly 4% of its weight; attention is the Gated DeltaNet hybrid the 3.5-3.7 line used, three linear-attention layers to each gated full-attention one, which this atlas declined to assume until the config said so. Alibaba describes Max as the same model with vision input, non-thinking mode and a 1M window on by default, so the figures here are the hosted service's rather than the open weights'." },
  { name: "Qwen3.8 2.4T-A95B", provider: "Alibaba", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "2.4T", active: "95B",
    attn: "Gated DeltaNet + gated attn", modality: "Text", context: 262144, maxOut: null, license: "Qwen3.8-Max License", open: true, intel: 40, intelVersion: "4.3", codingAgent: null, codingAgentVia: null, agentic: 57, training: [{ label: "Pre-training", tokens: null, detail: "Alibaba names pre-training and post-training as the two stages and publishes no token budget for either, so none is shown rather than borrowing the previous generation's. The model is trained with multi-token prediction over multiple steps." }, { label: "Post-training", tokens: null, detail: "Reasoning depth is exposed at inference as a reasoning_effort setting, and reasoning context carries across turns via preserve_thinking." }],
    note: "The open-weights model under Qwen3.8 Max, and the first time a Qwen-Max-class model has shipped with downloadable weights. 2.4T total, 95B active: 92 layers arranged as 23 repeats of three Gated DeltaNet blocks to one gated-attention block, every one of them feeding a 512-expert MoE that fires 10 routed experts plus a shared one. The licence is Alibaba's own Qwen3.8-Max terms rather than Apache 2.0, unlike the rest of the open Qwen line. 262K native context, which Alibaba says extends to 1.01M. Text only — the vision input belongs to the hosted Max, not to these weights." },
  { name: "Kimi K3.1 Pro", provider: "Moonshot", released: "2026/10", type: "Frontier", arch: "Sparse MoE", params: "2.8T", active: "104.2B",
    attn: "KDA + gated DSA (69:24 layers)", modality: "Text + image + video", context: 1048576, maxOut: null, license: "Kimi K3.1 Pro License", open: true, intel: 43, intelVersion: "5.1", codingAgent: 49, codingAgentVia: "Kimi Code CLI", codingAgentVersion: "2.1", agentic: null, vision: 84, training: null,
    trainingSource: "Moonshot describes K3.1 Pro as post-trained from Kimi K3 with substantially larger post-training compute, so the pretraining is K3's. No token budget is published for the new post-training.",
    note: "Released 24 October 2026 as the first of the K3.1 series, with weights following on Hugging Face on 2 November under a model-specific Kimi K3.1 Pro licence. Moonshot describes it as post-trained from Kimi K3 with much more post-training compute, scaling joint reinforcement learning across hundreds of downstream domains, but it is not K3's architecture unchanged. The card says the 24 full-attention Gated MLA layers K3 used are replaced with Gated DeepSeek Sparse Attention for more efficient long-context modelling, and config.json agrees: it adds a DSA indexer of 32 heads selecting the top 2,048 on layers 4, 8 and so on up to 92, plus 93. Everything else in the config matches K3: 93 layers, 69 of them Kimi Delta Attention, 2.8T total and 104B active, a 1,048,576-token window. This row first recorded it as K3's architecture before the weights were published, which turned out to be wrong. A Highspeed variant that Moonshot says runs two to three times faster is served alongside it. Moonshot reports 65.7% on Terminal-Bench 4.0, ahead of GPT-6 Astra's 58.2% and behind Claude Opus 5.5's 66.4%. Artificial Analysis rates it 43 on Index v5.1 and 84 on MMMU-Pro, and has published no coding-agent figure." },
  { name: "Kimi K3", provider: "Moonshot", released: "2026/07", type: "Frontier", arch: "Sparse MoE", params: "2.8T", active: "104.2B",
    attn: "KDA + full attn (69:24 layers)", modality: "Text + image + video", context: 1048576, maxOut: 131072, license: "Kimi K3 License", open: true, intel: 44, intelVersion: "4.3", codingAgent: 41, codingAgentVia: "Kimi Code CLI", codingAgentVersion: "2.0", agentic: 54, vision: 81,
    training: [
      { label: "Pre-training", tokens: null, detail: "Natively multimodal: text and vision jointly optimised from step one rather than grafting a ViT onto a finished LLM, with visual and textual tokens interleaved under one next-token objective. Per-Head Muon optimiser with K2's weight clipping, Quantile Balancing for MoE load balance, cosine LR with 1% warmup, weight decay 0.1. No token budget disclosed.",
        curriculum: "Four text domains — Web Text, Code, Mathematics and Knowledge — plus a large vision corpus. Each domain passes rule-based heuristics, classifier-based quality scoring and deduplication, with per-domain sampling rates fixed by ablation studies on smaller proxy models. Knowledge and mathematics are rephrased using K2's recipe: style- and perspective-diverse prompting, chunk-wise autoregressive generation, and fidelity verification against the source document. The vision corpus follows K2.5's taxonomy — captions, interleaved image–text documents, OCR, perception, video and visual coding — with coordinate supervision given in both absolute and normalised [0,1] form for resolution-robust localisation, and heavily scaled programmatic data pairing code with its rendered output across SVG, 3D assets, webpages, games and CAD schematics." },
      { label: "Context 8K \u2192 64K", tokens: null, detail: "First half of a four-stage context curriculum: training starts at an 8K window and is extended to 64K in a later pre-training phase, keeping costly long-sequence compute to a small fraction of the budget." },
      { label: "Cooldown 256K \u2192 1M", tokens: null, detail: "Second half of the curriculum, run during cooldown. NoPE \u2014 no explicit positional embedding \u2014 so position is carried implicitly by KDA's recurrent gating and decay, letting the model reach 1M tokens with no RoPE rescaling or interpolation.",
        curriculum: "Natural long documents and video carry a lot of junk \u2014 near-duplicates, binary blobs, truncated files, invalid machine-generated logs \u2014 so they run through a dedicated pipeline of exact and fuzzy deduplication, perceptual hashing over video frames, heuristic and classifier-based quality filtering, and structural validation. Because genuinely long, coherent sources are scarce next to short text, they are upsampled so the long-context distribution is not drowned out during cooldown. Length alone does not teach long-range reasoning, so Moonshot also synthesises long-context data by permuting and concatenating multimodal documents and sub-tasks such that the embedded task can only be solved by attending to information scattered across the full 1M window \u2014 training attention at the intended scale instead of letting it collapse into local patterns." },
      { label: "SFT", tokens: null, detail: "Cold-start policy for RL. Trajectories synthesised by domain-specialised models from earlier Kimi releases, then multi-stage verification and human-in-the-loop annotation, serialised with Moonshot's XTML chat template. Quantisation-aware training begins here and runs through the rest of post-training, with MXFP4 weights and MXFP8 activations." },
      { label: "RL", tokens: null, detail: "Scaled across three domains \u2014 general tasks, general agents and coding agents \u2014 crossed with three reasoning-effort levels (low/high/max), yielding nine separate expert models. Uses a partial-rollout scheme that advances once a fraction of trajectories finish, with per-token regularisation absorbing the resulting off-policy staleness. Non-verifiable tasks are scored by an Agentic Generative Reward Model that must write a rubric before scoring, with budget-based verbosity control to curb reward hacking." },
      { label: "MOPD", tokens: null, detail: "Multi-Teacher On-Policy Distillation consolidates the nine domain \u00d7 effort experts back into a single unified model, so one set of weights retains the specialised behaviour at each reasoning effort." },
    ],
    note: "The largest open-weight model yet at 2.8T parameters \u2014 the first 'open 3T-class' model, taking the crown from DeepSeek V4 Pro's 1.6T. Extremely sparse: only 16 of 896 routed experts fire per token, giving 104.2B activated parameters (3.7% of the network), managed by a Stable LatentMoE framework. Built on Kimi Delta Attention (KDA), a hybrid linear attention interleaving 69 KDA layers with 24 full-attention MLA layers across 93 layers total, cutting KV-cache memory up to 75% and decoding up to 6x faster at 1M context. Attention Residuals (AttnRes) replace standard residual connections, letting each layer selectively retrieve representations from arbitrary earlier layers. Moonshot reports ~2.5x the scaling efficiency of K2. Weights shipped 27 July 2026 under the Kimi K3 License; the tech report concedes it still trails Claude Fable 5 and GPT-5.6 Sol overall." },
  { name: "GLM-5.4", provider: "Zhipu", released: "2026/12", type: "Frontier", arch: "Sparse MoE", params: "750B", active: "\u2014",
    attn: "MLA + DeepSeek Sparse Attn", modality: "Text + image + video", context: 1000000, maxOut: 128000, license: "GLM-5.4 License", open: true, intel: 37, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: 79, training: null,
    note: "The most unusual architecture change in this table this month. Z.ai's documentation says GLM-5.4 is a Loop Transformer: it takes 28 layers of the GLM-5 base model and runs them twice per forward pass with shared weights, making the network deeper without adding parameters. Rather than pre-training a looped model from scratch, which Z.ai says still lags unshared models at the same compute, it converted the existing base through continued training. Three changes make that work at the 750B scale: per-token gates on each pass that write updates back into the residual stream gradually, so activations do not blow up between iterations; a hybrid KV cache that shares the global cache across passes and keeps a separate sliding window for each; and sparse attention to keep 1M-context cost down. The attention recorded here is the GLM-5 base's, which the loop reuses. Video, image, text and file in, text out, with a 1M window and 128K output. Weights are on Hugging Face under Z.ai's own licence, MIT-style except that a Model-as-a-Service operator with over $1 billion in annual revenue must pass a Z.ai security review before commercial use. The config.json fills in what the docs left out: 78 stored layers split into 26 prelude layers, the 28 looped layers and 24 coda layers, so one forward pass runs 106 layers' worth of compute. Every layer is MLA with a DeepSeek Sparse Attention indexer picking 2,048 tokens, but only 21 layers compute their own selection and the other 57 reuse one; the per-pass sliding window is 128 tokens. 256 routed experts fire 8 per token beside 1 shared, the first three layers are dense, and one MTP layer ships with the weights. The checkpoint totals 754B with the vision encoder and MTP layer; this row keeps Z.ai's 750B. No active-parameter count is given. Artificial Analysis rates it 37 on Index v5.1 and 79 on MMMU-Pro." },
  { name: "GLM-5.3-Flash", provider: "Zhipu", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "320B", active: "18B",
    attn: "KDA + DSA (34:11 layers)", modality: "Text + image", context: 1000000, maxOut: 128000, license: "MIT", open: true, intel: 42, intelVersion: "4.3", codingAgent: 37, codingAgentVia: "ZCode", codingAgentVersion: "2.1", agentic: 58, vision: null,
    training: [
      { label: "Pre-training", tokens: "30T", detail: "A new base model rather than a re-post-trained one \u2014 the point of separation from GLM-5.3, which reuses 5.2's base. Z.ai describes the architecture and the training recipe as redesigned together around capability per unit of compute, and pairs them with manifold-constrained hyper-connections in place of the plain residual stream. The corpus is multimodal from the start rather than a text model with vision added afterwards.",
        curriculum: "Z.ai gives one figure for the whole corpus and calls it multimodal; it publishes no domain split, no per-modality share and no sampling rates, so none are recorded here." },
      { label: "Post-training", tokens: null, detail: "No token budget or stage breakdown published. The card reports the result rather than the recipe: ahead of GLM-5.2 across its benchmark set at roughly a tenth of the price, and close to Claude Opus 4.8 on coding and agentic work." },
    ],
    note: "The first natively multimodal model in the GLM-5 line, and the first in the series to interleave two kinds of attention: 34 of its 45 layers are linear KDA and the other 11 are DeepSeek Sparse Attention, one exact layer every fourth. That is what pays for a 1M window at 18B active out of 320B total. The attention layers carry no rotary component at all \u2014 qk_rope_head_dim is 0 in the config, with the full 256 dimensions unrotated \u2014 so position comes from the linear layers' recurrent state and the sparse layers' indexer rather than from RoPE. 288 routed experts fire 8 per token beside 1 shared, the first three layers are dense, and a one-layer MTP head ships in the weights. Reasoning effort is exposed as low, high and max, defaulting to max, which is the setting the published figures use and the one recorded here." },
  { name: "Ling 3.3 flash", provider: "Ant Group", released: "2026/12", type: "Frontier", arch: "Sparse MoE", params: "560B", active: "25B",
    attn: "KDA + CSA (7:1 layers)", modality: "Text + image + video", context: 1048576, maxOut: null, license: "MIT", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "Published 24 December 2026, at Ling 3.2 flash's size and with the same 63:9 split of linear and exact layers, but the nine exact layers are a different kind. In 3.2 they were gated MLA reading the whole context; here they are compressed sparse attention, still MLA underneath, with a 32-head indexer that scores keys compressed four to one and reads the top 2,048. Every exact layer therefore reads a fixed number of tokens however long the context grows. The window is now natively 1M: max_position_embeddings is 1,048,576 and RoPE θ rises from 6M to 20M, where 3.2 reached 1M only by YaRN scaling at serve time. 72 layers, the first four dense, 512 routed experts with 8 active and one shared. Ant Group says it scores 41 on the Artificial Analysis Intelligence Index v5.1.1, up from 3.2's 30 on the same version; AA's own page did not carry a figure when this row was written, so the column is blank." },
  { name: "Ling 3.2 flash", provider: "Ant Group", released: "2026/12", type: "Frontier", arch: "Sparse MoE", params: "560B", active: "25B",
    attn: "KDA + gated MLA (7:1 layers)", modality: "Text + image + video", context: 262144, maxOut: null, license: "MIT", open: true, intel: 33, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "Published 7 December 2026 under MIT. It keeps Ling 3.1 flash's language model exactly: every setting in config.json's text section matches 3.1's, the same 560B total and 25B active, 63 KDA layers to 9 gated MLA layers. What is new is a vision encoder, making it natively multimodal with text, image and video in. The card claims a 1M window, and here the source says how: config.json is set to 262,144 tokens, and the SGLang serving recipe on the card reaches 1M by YaRN scaling by a factor of 4. The row records the configured 262K. Ant Group reports DeepSWE rising to 72.1% from 59.7% for Ling 3.1 flash's October checkpoint. Artificial Analysis rates it 33 on Index v5.0, four points above 3.1." },
  { name: "Ling 3.1 flash", provider: "Ant Group", released: "2026/10", type: "Frontier", arch: "Sparse MoE", params: "560B", active: "25B",
    attn: "KDA + gated MLA (7:1 layers)", modality: "Text", context: 262144, maxOut: null, license: "MIT", open: true, intel: 29, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: null,
    note: "Published 13 October 2026, and despite the name it is not a point release of the 124B Ling 3.0 flash but a model four and a half times its size: 560B total and 25B active by Ant Group's own figures, across 72 layers at 4,096 wide with 512 routed experts, 8 active and 1 shared. The checkpoint on Hugging Face totals 572B; the card does not account for the extra 12B, though a one-layer MTP head ships in the weights. The hybrid keeps Ling 3.0's design but thins the exact layers further, from one in six to one in eight: 63 Kimi Delta Attention layers to 9 MLA layers, now gated per head, with the first four layers dense. One discrepancy is recorded rather than resolved. The card advertises a 1M-token window, but config.json sets max_position_embeddings to 262,144 and publishes no RoPE scaling, so this row records the configured 262K. Ling 3.2 flash, on the same language model, later documented the route: YaRN scaling by 4 at serve time. MIT licensed; no training budget is published. Artificial Analysis rates it 29 on Index v5.0, and Ant Group also introduces LingCode, a long-horizon coding harness built on the Pi agent, which it has not released." },
  { name: "Ling 3.0 flash", provider: "Ant Group", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "124B", active: "5.1B",
    attn: "KDA + MLA (5:1 layers)", modality: "Text", context: 262144, maxOut: null, license: "MIT", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: null, detail: "No token budget published. The architectural claim is the one worth recording: the hybrid is native, meaning the 5:1 stacking of KDA and MLA was there from the first pre-training step rather than grafted on by conversion afterwards. Ant Group presents the whole model as an efficiency argument against its own previous flagship \u2014 124B total and 5.1B active are roughly 12% and 8% of the 1T-class Ring-2.6 it is measured against." },
      { label: "Agentic post-training", tokens: null, detail: "Built on more than 10,000 interactive training environments, which the lab describes as closing the loop end to end across coding, general agent use and productivity workflows rather than scoring single turns. No token budget, stage list or reward design is published." },
    ],
    note: "Ant Group's Ling line, and the clearest published case of a hybrid that was designed as one rather than converted into one: five Kimi Delta Attention layers to every one MLA layer, stated as present from the start of pre-training. 42 layers at 2,560 wide with 512 experts firing 8 per token, which is what gets total to 124B and active to 5.1B. The window is 262K with RoPE theta pushed to 6M and half the head dimensions left unrotated. A one-layer MTP head ships in the weights. MIT. Artificial Analysis has not rated it, so the index columns are blank; the comparisons the lab publishes are against its own previous 1T flagship rather than against other labs." },
  { name: "dots3-note preview", provider: "dots-studio", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "280B", active: "16B",
    attn: "Sliding-window + global", modality: "Text + image", context: 524288, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: null, detail: "Nothing published \u2014 no budget, no corpus description, no mixture. The card is a capability and deployment document rather than a training one." },
    ],
    note: "A preview, and the first open-weight model in the dots3 family, so the figures are provisional in the way every preview's are. 280B total against 16B active, and a 512K window \u2014 twice the usual 256K and the longest natively trained context in this table. It gets there the cheap way: of 46 layers only 13 are global, the other 33 are sliding-window, and the KV cache is compressed through an MLA latent besides. RoPE theta is pushed to 80M, an order of magnitude past the 1M-context models here, which is what a window that long costs in rotation frequency. 256 routed experts fire 8 per token beside 1 shared. Apache 2.0. Artificial Analysis has not rated it." },
  { name: "Ornith 1.5 397B", provider: "Ornith", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "397B", active: "\u2014",
    attn: "Gated DeltaNet + gated attn", modality: "Text", context: 262144, maxOut: null, license: "MIT", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    trainingSource: "The architecture is not Ornith's. Ornith-1.0 was built on top of Qwen3.5 and Gemma 4, and 1.5 extends it, so every structural field in this row \u2014 the 3:1 Gated DeltaNet layout, the 512-expert MoE, the 248,320 vocabulary, the qwen3_5_moe_text model type in its own config \u2014 describes Qwen3.5's design carried forward. What Ornith reports as its own is the training loop below and the weights it produced.",
    training: [
      { label: "Continued pre-training + mid-training", tokens: null, detail: "Inherited from Ornith 1.0, which the lab describes as Qwen3.5 and Gemma 4 taken through additional continued pre-training, mid-training and post-training. No token budget, corpus description or mixture is published for any of those stages, and none is inferred here." },
      { label: "Self-improvement loop (RL)", tokens: null, detail: "The part Ornith presents as its own contribution, and the reason this row exists. Where 1.0 optimised scaffolds and rollouts against a fixed set of human-written tasks, 1.5 also generates the tasks: it writes new training problems, searches for harnesses that solve them, and improves the policy by reinforcement learning over the result. Task generation, scaffold construction and rollout are optimised jointly rather than in sequence. Reward design is described in the lab's blog rather than a paper, and no budget or step count is published." },
    ],
    note: "Read the provenance first: this is Qwen3.5 continued-pretrained and post-trained by someone else, not a model Ornith designed. It is here because the training loop is theirs and is the interesting part \u2014 a self-improvement cycle that writes its own tasks rather than consuming a fixed human-curated set \u2014 and because the result is not marginal: Ornith reports 86.1 on Terminal-Bench 2.1 and 56.0 on DeepSWE against Claude Opus 4.8's 85.0 and 59.0. Treat those as the lab's own numbers; nobody independent has published on it. 397B total under MIT, with no active-parameter count disclosed, so that column stays blank rather than being computed from the expert layout. The native window is 262K, and the card's 1M figure is YaRN scaling applied at serve time, not a trained context. Artificial Analysis has not rated it." },
  { name: "Step 5", provider: "StepFun", released: "2026/11", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image + video", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 40, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: 76, training: null,
    note: "The full release after Step 5 Preview, dated 30 November 2026 by Artificial Analysis. StepFun's documentation calls it its latest flagship for agentic work, upgraded in intelligence, efficiency and design taste, with text, image and video in, a 1M-token window and 64K output. No weights are published and the documentation gives no parameter count or architecture, so those stay empty here rather than borrowed from the preview. Artificial Analysis rates it 40 on Index v5.0, 76 on MMMU-Pro,, eleven points above the preview." },
  { name: "Step 5 Preview", provider: "StepFun", released: "2026/09", type: "Frontier", arch: "Undisclosed", params: "600B", active: "27B",
    attn: "Sliding-window + global", modality: "Text + image + video", context: 1000000, maxOut: 64000, license: "StepFun Model License 1.0", open: true, intel: 29, intelVersion: "5.0", codingAgent: 36, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, vision: 76, training: null,
    note: "StepFun's flagship for agentic work, released as a preview in September 2026, with weights on Hugging Face under the StepFun Model License 1.0. The model card gives 600B total and 27B active and a window of up to 1M tokens. config.json shows 92 layers, where three sliding-window layers with a 512-token window precede each full-attention layer, 64 query heads in 4 groups with a head dimension of 192, a sparse indexer enabled, a head-wise attention gate, and 352 routed experts with 8 active. It also shows three multi-token-prediction layers. Two sources disagree on output and input. StepFun's platform docs give a 64K maximum output and text, image and video in; the model card says up to 1M output and text and image. The row keeps the platform figures. This row once said no weights were published, because the repository was not public when it was written. Artificial Analysis rates it 29 on Index v5.0 and 76 on MMMU-Pro, against 40 for the full Step 5 release." },
  { name: "Amazon Ergo", provider: "Amazon", released: "2026/12", type: "Frontier", arch: "Sparse MoE", params: "1.1T", active: "55B",
    attn: "Grouped-query attention", modality: "Text", context: 1048576, maxOut: 131072, license: "Amazon Ergo Open-Weights License", open: true, intel: 35, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "Amazon's first open-weight frontier model, released 1 December 2026, aimed at software engineering and long-running agent work. 1.1T total and 55B active, 64 layers at 8,192 wide, 256 routed experts with 8 active plus one shared, and grouped-query attention at 64 query heads to 8 KV. The card does not describe the attention further, and config.json sets no sliding window or sparse indexer. Text only in this release, with a 1M window and 128K output, a June 2026 knowledge cutoff, and reasoning that is always on. It is served on Amazon Bedrock at $1/$3 per million tokens. The licence is Amazon's own open-weights licence. Artificial Analysis rates it 35 on Index v5.1." },
  { name: "ERNIE 5.5 Flash Preview", provider: "Baidu", released: "2026/11", type: "Frontier", arch: "Sparse MoE", params: "280B", active: "14B",
    attn: "HCA + MLA-DSA (37:6 layers)", modality: "Text", context: 1048576, maxOut: null, license: "Apache 2.0", open: true, intel: 31, intelVersion: "5.0", codingAgent: 34, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: [{ label: "Pre-training", tokens: "33.5T", detail: "ERNIE 5.5 Flash Base is pre-trained from scratch on 33.5T tokens with a training context of up to 128K. The Preview shares that base's architecture and tokenizer." }, { label: "Mid-training", tokens: null, detail: "Extends the training context from 128K to 1M tokens. No token count is given." }, { label: "Post-training", tokens: null, detail: "Ongoing at release. Baidu describes training in 300,000 knowledge-work environments and more than 150,000 video-creation environments, with no token budget." }],
    note: "The first post-trained model on Baidu's ERNIE 5.5 Flash Base, published 23 November 2026 under Apache 2.0, and labelled a preview: Baidu says it is an intermediate post-training checkpoint and training is not finished. 280B total and 14B active across 43 layers, one dense and 42 MoE with 512 routed experts, 10 active, plus one shared. Attention mixes two kinds of layer: 37 Heavily Compressed Attention layers, which cache one entry per 128 tokens, and 6 MLA layers with DeepSeek Sparse Attention, so one layer in seven keeps full-context access. The base model card also lists Multi-Router latent MoE, a low-rank attention gate, Virtual Head Attention, manifold-constrained hyper-connections, and ECHO, which uses the backbone's final layer instead of a separate MTP module. Text in and out, 1,048,576-token window. Artificial Analysis rates it 34 on the Coding Agent Index v2.1, run under Claude Code." },
  { name: "Xing4.1-Preview", provider: "China Telecom", released: "2026/11", type: "Frontier", arch: "Sparse MoE", params: "285B", active: "17B",
    attn: "MLA + DeepSeek Sparse Attn", modality: "Text", context: 1048576, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "From China Telecom's AI unit, published 25 November 2026 under Apache 2.0 as the latest of its Xing series, formerly TeleChat. 285B total and 17B active, combining Multi-head Latent Attention with DeepSeek Sparse Attention for a native 1M window. The card explains the choice by hardware: it was trained on 8,192 Huawei Ascend 910C chips with the MindSpore framework, and DSA relies mostly on matrix multiplication, which suits those chips better than hybrid linear attention would. It likewise goes wider and shallower than comparable models, 45 layers at 4,096 wide with a dense FFN of 18,432, to raise arithmetic intensity. 256 routed experts with 8 active and one shared, the first three layers dense, and one MTP layer. Native weights are in MindSpore format, with a converted PyTorch version on Hugging Face. Artificial Analysis has not rated it." },
  { name: "Beam 1.0", provider: "Reflection", released: "2026/10", type: "Frontier", arch: "Sparse MoE", params: "501B", active: "23B",
    attn: "Sliding-window + global", modality: "Text", context: 1048576, maxOut: null, license: "Apache 2.0", open: true, intel: 15, intelVersion: "5.1", codingAgent: 15, codingAgentVia: "Mirror", codingAgentVersion: "2.1", agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: "23.8T", detail: "Pretrained on 23.8T tokens drawn from the web and from proprietary licensed datasets, which Reflection describes as diverse, curated and high quality. It claims the base model matches or beats open base models of similar size, but publishes no stage breakdown or data mixture." },
      { label: "RL", tokens: null, detail: "A high-compute reinforcement learning run that generated over 100 million rollouts on 10,500 NVIDIA GB300 GPUs across four weeks. The budget is given in rollouts and GPU-time rather than tokens, so no token figure is recorded here." },
    ],
    note: "Reflection's first open-weight model, announced 5 October 2026 with the weights following on Hugging Face two days later under Apache 2.0, in BF16, FP8 and NVFP4. 501.3B total and 23.4B active across 52 layers, the first three dense and the other 49 MoE, with 256 routed experts, 8 firing per token and no shared expert. Attention is what the card calls gated GQA with sliding-window attention: 48 query heads to 8 KV, and five 512-token sliding-window layers to every full-attention layer, with the last layer also full, which gives 43 sliding and 9 full. config.json sets RoPE at \u03b8=10K on the sliding-window layers and sets no positional parameters for the full-attention ones; the card does not say how the full layers handle position, so this row does not claim they use none. The 1M window is native in config.json. Text only, mainly English, with a knowledge cutoff of 30 June 2026. Reflection leads with token efficiency, claiming comparable answers to leading open models on about a third of the reasoning tokens. Artificial Analysis rates it 15 on Index v5.1 and 15 on the Coding Agent Index v2.1, through a harness AA lists as Mirror. The technical report is listed as coming." },
  { name: "MiMo-V2.6-Pro", provider: "Xiaomi", released: "2026/09", type: "Frontier", arch: "Sparse MoE", params: "1.02T", active: "42B",
    attn: "Sliding-window + global", modality: "Text + image + video + audio", context: 1048576, maxOut: null, license: "MIT", open: true, intel: 30, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: null,
    note: "Xiaomi's MiMo line has shipped since early 2026 (V2-Pro, V2.5-Pro, V2-Omni) without this atlas carrying a row for it; V2.6-Pro is the first release competitive enough with the rows already here — Xiaomi's own published table puts it within a few points of Claude Opus 5 and GPT-5.6 Sol on DeepSWE v1.1 and several agentic benchmarks — to be worth adding. 70 layers, 384 routed experts with 8 firing per token and no shared expert, 128 query heads to 8 KV (GQA 16:1). Attention is a 6:1 hybrid of sliding-window and global layers — 60 SWA, 10 GA, repeating roughly every 7-8 layers — with layer 0 alone carrying a dense FFN and global attention; every other layer is MoE. The two layer types use different RoPE bases (θ=10M on global layers, θ=10K on sliding ones) and config.json gives one published head_dim of 192, though the card's own backbone table lists 192 for Q/K against 128 for V — an asymmetry this row's derived KV-cache figure cannot represent with a single number, so take that estimate as approximate for this model specifically. Natively omnimodal: text, image, video and audio are trained in together rather than attached afterward, via a 681M-parameter vision encoder and a 308M+127M audio stack, plus a 5-layer MTP speculative decoder. Training is described only qualitatively — a single mixed GRPO run (1,568 prompts × 16 rollouts per step) across coding, general-agent, visual and cybersecurity tasks, with two self-improvement mechanisms (Groupwise Reward Synthesis and Groupwise Advantage Redistribution) replacing binary pass/fail grading — with no token budget published, so the training column stays empty. MIT licensed, weights on Hugging Face. Artificial Analysis rates it 30 under Index v5.0 and has not yet published a coding-agent or vision figure." },
  { name: "MiMo-V2.6-Flash", provider: "Xiaomi", released: "2026/09", type: "Mid", arch: "Sparse MoE", params: "309B", active: "15B",
    attn: "Sliding-window + global", modality: "Text + image + video + audio", context: 1048576, maxOut: null, license: "MIT", open: true, intel: 27, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: 73,
    training: null,
    note: "The smaller sibling released alongside MiMo-V2.6-Pro, at just under a third of the parameters and a third of the active compute (309B total, 15B active across 48 layers, 256 routed experts with 8 active). The sliding-window:global ratio loosens slightly at this size — 39:9 against Pro's 60:10 — and the key-value heads diverge by layer type in a way Pro's do not: global layers run 4 KV heads (GQA 16:1) while sliding-window layers keep 8 (GQA 8:1), so the global layers compress their cache harder than the local ones. Same vision and audio encoders as Pro, same MIT licence, same 1M-token window. Artificial Analysis rates it 27 on Index v5.0 and 73 on MMMU-Pro." },
  { name: "K2 Horizon 375B-A23B", provider: "IFM", released: "2026/09", type: "Frontier", arch: "Sparse MoE", params: "375B", active: "23B",
    attn: "Grouped-query attention", modality: "Text", context: 524288, maxOut: null, license: "Apache 2.0", open: true, intel: 18, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training — Phase 1", tokens: "7.08T", detail: "211,000 steps at an 8K sequence length." },
      { label: "Pre-training — Phase 2", tokens: "8.05T", detail: "240,000 steps at 8K, continued from the Phase 1 checkpoint on what IFM describes as newer and better data. Token budgets are published per stage and cover only the additional training in that stage, so this is 8.05T on top of Phase 1 rather than a cumulative figure." },
      { label: "Mid-training — Stage 1", tokens: "1.09T", detail: "32,500 steps, context extended to 32K." },
      { label: "Mid-training — Stage 2", tokens: "503B", detail: "15,000 steps, context extended to 128K." },
      { label: "Mid-training — Stage 3", tokens: "117B", detail: "3,500 steps, context extended to 512K — the window the model ships with." },
      { label: "Mid-training — Stage 4", tokens: "201B", detail: "6,000 steps at 512K, continued from Stage 3 with the data mix shifted toward agentic and reasoning SFT data." },
      { label: "RL", tokens: null, detail: "Five expert models — knowledge work, instruction following, search, tool use, reasoning — trained from the final mid-training checkpoint at 512K and then merged. IFM states that RL steps and token counts are not reported, and therefore publishes no cumulative total that includes them." },
      { label: "SFT — Phase 1", tokens: "81B", detail: "2,400 steps at 512K, starting from the merged RL checkpoint, for broader domain coverage." },
      { label: "SFT — Phase 2", tokens: "201B", detail: "6,000 steps, continued from Phase 1 on nearly the same data mix." },
      { label: "SFT — Phase 3", tokens: "50B", detail: "1,500 steps on a high-quality subset of the Phase 1 and 2 data, with learning-rate decay." },
    ],
    note: "The most completely documented training run in this table: ten stages published with per-stage step counts, token budgets and sequence lengths, alongside a commitment to release the intermediate checkpoints, the data and the training code. The architecture is conventional by 2026 standards and that looks deliberate — 61 layers with the first three dense, 192 routed experts and one shared with 8 firing per token, grouped-query attention at 48 query heads to 8 KV, and no linear or sparse attention anywhere in the stack. The 512K window is trained rather than scaled at serve time: four mid-training stages walk it from 8K through 32K and 128K to 512K. RL is the one gap and the card marks it as one, which is why the disclosed-token total here stops short of the full run. Artificial Analysis rates it 18 on intelligence under Index v5.0 and publishes no coding-agent or agentic figure, so those columns stay blank. IFM's launch blog could not be reached to verify at the time this row was written, so the model card on Hugging Face is cited instead." },
  { name: "Hy4.1 flash", provider: "Tencent", released: "2026/12", type: "Mid", arch: "Sparse MoE", params: "220B", active: "12B",
    attn: "IndexPool + SWA (12:30 layers)", modality: "Text + image", context: 1048576, maxOut: null, license: "Tencent Hy License", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "Published 22 December 2026 and priced the same as Hy4 flash, which it replaces. The language model is unchanged: its config.json matches Hy4 flash's in every backbone field, so every architecture field here is the same as that row's. What changed is post-training, which Tencent scaled up and ran with its WorkBuddy agent harness inside the RL loop, aiming at slides, documents, spreadsheets, front-end code and computer use. The built-in speculative drafter is also new, DFly2.1 at 0.85B parameters, which reuses the target model's KV cache and sparse indices. The card publishes base-model benchmarks for the first time, with a caveat that the base saw so much synthetic instruction data in mid-training that it sometimes ignores few-shot formats. Artificial Analysis has not rated it." },
  { name: "Hy4 flash", provider: "Tencent", released: "2026/11", type: "Mid", arch: "Sparse MoE", params: "220B", active: "12B",
    attn: "IndexPool + SWA (12:30 layers)", modality: "Text + image", context: 1048576, maxOut: null, license: "Tencent Hy License", open: true, intel: 24, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "Tencent's most cost-effective Hy model, published 17 November 2026. 220B total includes 64B of Engram n-gram embedding parameters, which the card's own table excludes along with the vision encoder for 155.5B; 12B are active per token. 42 layers, one dense and 41 MoE, where 16 of 512 routed experts fire per token beside one shared, and the experts run in a lower-dimensional latent space. Attention is MLA in two kinds of layer, interleaved one to three: 12 sparse layers using Tencent's IndexPool, which selects up to 2,048 tokens by group, and 30 sliding-window layers with a 512-token window. Tencent says this cuts the KV cache to a twenty-fourth of Hy3's and a sixth of Hy4's. Identity hyper-connections carry information between layers. Text and image in, 1M window, under Tencent's Hy licence. Artificial Analysis rates it 24 on Index v5.0." },
  { name: "Hy4", provider: "Tencent", released: "2026/10", type: "Frontier", arch: "Sparse MoE", params: "770B", active: "49B",
    attn: "Gated DSA + IndexCache", modality: "Text + image", context: 1048576, maxOut: null, license: "Tencent Hy License", open: true, intel: 32, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: null, detail: "Scaled up from the preview's, Tencent says, but no token count is published. The pre-trained base is released as its own checkpoint, Hy4-base." },
      { label: "Post-training", tokens: null, detail: "Also scaled up from the preview's, aimed at instruction following, long context, long-horizon tasks and deep research. No budget or stage list is published." },
    ],
    note: "The full release of Tencent's flagship, published on Hugging Face on 29 October 2026 with an FP8 build and the base checkpoint. The language model has the same shape as Hy4 preview: 770B total and 49B active, 78 layers (the first with a dense FFN, the rest MoE with 256 routed experts, 8 active, plus one shared), and gated DeepSeek Sparse Attention on every layer, an MLA formulation whose indexer picks 2,048 tokens. The config.json shows what changed. Tencent's IndexCache is now visible as a layer pattern: 21 layers compute their own sparse selection and the other 57 reuse one. Every head gains a learned attention sink. The preview's one-layer MTP head is replaced by DFly2, a separate 5-layer, 3.3B-parameter speculative drafter that reuses the main model's KV cache and sparse indices. A 1.23B vision encoder is added, taking images and video frames as visual tokens; the card describes the model as text and image understanding, so this row lists those two. Four residual streams under identity hyper-connections, as before, and a 1,048,576-token window. The licence changes from the preview's Apache 2.0 to Tencent's own Hy licence. Tencent says a notable gap to the best proprietary models remains on research-level maths, long-horizon coding and hard visual questions. Artificial Analysis rates it 32 on Index v5.1." },
  { name: "Hy4 preview", provider: "Tencent", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "770B", active: "49B",
    attn: "Gated DSA + IndexCache", modality: "Text", context: 1000000, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: null, detail: "No token budget published. Tencent names the three axes it scaled \u2014 model size, context length and training data \u2014 and claims the largest generation-over-generation gain it has measured, but publishes no figure for any of them." },
      { label: "Post-training", tokens: null, detail: "Described as substantially larger than the previous generation's, and as built on data drawn from work done inside Tencent: software engineers, game developers, finance analysts and security teams. The claim is that the training data came from the tasks those teams actually ship rather than from a synthetic proxy for them. No budget, stage list or method is published." },
    ],
    note: "A preview, and the name says so. Tencent's full Hy4 release followed on 29 October 2026 and has its own row; this one records the preview as published. 770B total against 49B active, on a backbone of 78 layers where only the first carries a dense FFN and the other 77 are MoE with 256 routed experts and 1 shared, 8 routed firing per token. A separate 10B multi-token-prediction layer for speculative decoding sits outside that count, which is why the weights on Hugging Face total 780B and this row says 770B: the card's own table is explicitly backbone-only. Attention is gated DeepSeek Sparse Attention on every one of the 78 layers, with an indexer of 32 heads selecting 2,048 blocks, and Tencent's IndexCache reusing those sparse indices across layers rather than recomputing them. The residual stream is replaced by four parallel streams under identity hyper-connections. Apache 2.0, which at this size is unusual. Artificial Analysis has not rated it, so every index column is blank." },
  { name: "GLM-5.3", provider: "Zhipu", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "743B", active: "40B",
    attn: "DSA + MLA (IndexShare)", modality: "Text", context: 1000000, maxOut: 128000, license: "GLM-5.3 License", open: true, intel: 32, intelVersion: "5.0", codingAgent: 40, codingAgentVia: "OpenCode", codingAgentVersion: "2.1", agentic: 59, training: null,
    trainingSource: "Z.ai describes 5.3 as GLM-5.2's base carried forward through a longer post-training run — harder agent environments, fuller trajectories, stronger verification — rather than a new pre-training run. No token budget is published for either stage, so none is shown.",
    note: "Shipped 14 August 2026, six weeks after 5.2, and deliberately not a new architecture: Z.ai's own framing is that the base is unchanged and the gains come from scaling post-training for long-horizon coding and agentic work. The attention stack and expert layout recorded here are therefore 5.2's. Weights were not published at launch and this row recorded it as closed; zai-org/GLM-5.3 went up on 25 August, so the specs here are now read from its own config.json rather than inferred. They are not under 5.2's MIT terms \u2014 the repo carries a model-specific GLM-5.3 licence \u2014 which is why the earlier refusal to assume MIT carried over mattered. Z.ai's documentation adds that input is text-only, that the window is 1M against a 128K maximum output, and that reasoning can no longer be switched off — the efforts are low, high and max, and a request that disables thinking is rejected. What it does describe of the post-training is environment scaling: reinforcement learning against synthesised long-horizon task environments, with verifiers generated without sight of the reference solution and checked against oracle, no-op and unsolved states before their reward is trusted, keeping 5.2's SAO-with-compaction. Z.ai reports Terminal-Bench 3.0 moving from 4.6 to 28.3 and DeepSWE v1.1 from 46.2 to 66.9 on that basis. Artificial Analysis has since rated it: 32 on intelligence under Index v5.0, and 59 on agentic from before AA withdrew that composite. The intelligence figure was 60 when this row was first written and the fall is not a regression: AA has re-based the index twice since, at v4.3 and at v5.0." },
  { name: "GLM-5.2", provider: "Zhipu", released: "2026/06", type: "Frontier", arch: "Sparse MoE", params: "744B", active: "40B",
    attn: "DSA + MLA (IndexShare)", modality: "Text + image", context: 1000000, maxOut: 128000, license: "MIT", open: true, intel: 53, intelVersion: "4.1", codingAgent: 43, codingAgentVia: "Claude Code", codingAgentVersion: "1.3", agentic: 46, training: null,
    note: "Third release in Zhipu's fast GLM-5 cadence (GLM-5 Feb, 5.1 Apr, 5.2 Jun 2026). ~753B total with ~40B active (256 routed experts, 8 per token). Uses DeepSeek-style sparse attention with MLA KV-cache compression plus IndexShare, which Zhipu reports cuts per-token FLOPs 2.9x at 1M context. MIT licensed with no regional restrictions. Shipped days after the US export clampdown on Anthropic's Fable/Mythos models." },
  { name: "Solar Mini 4.5", provider: "Upstage", released: "2026/12", type: "SLM", arch: "Sparse MoE", params: "34B", active: "3B",
    attn: "SDA + SSA (30:10 layers)", modality: "Text", context: 524288, maxOut: null, license: "Proprietary", open: false, intel: 23, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "Upstage's compact agent model, released 3 December 2026: 34B total and 3B active, small enough to run on one 80GB GPU with FP8 weights. Its 40 layers form ten blocks of three Solar Delta Attention layers, a linear attention Upstage says makes its decay gates cheaper to compute, and one Solar Sparse Attention layer, a softmax layer that reads only selected past tokens. Every layer is MoE. Upstage says the model is designed for 1M-token contexts and benchmarked it up to 1M, but the hosted API accepts 524,288 input tokens, which is the figure recorded. The training data cutoff is August 2026, and it is priced at $0.01/$0.04 per million tokens. Weights are not on Hugging Face, where Upstage has published only the tokenizer; it is offered on Upstage's console, OpenRouter, cloud marketplaces and on-premises. Upstage reports it 4.9 times faster than Qwen3.8 27B on a single B200. Artificial Analysis rates it 23 on Index v5.1." },
  { name: "Solar Open 2", provider: "Upstage", released: "2026/07", type: "Frontier", arch: "Sparse MoE", params: "250B", active: "15B",
    attn: "Hybrid linear + full", modality: "Text", context: 1000000, maxOut: null, license: "Upstage Solar License", open: true, intel: 37, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 28, training: null,
    note: "Korea's sovereign open-weight frontier model, released 22 July 2026 and aimed squarely at agentic enterprise work. Unusually sparse for its size: 250B total against 15B active, from 320 routed experts plus one shared, with nine firing per token. The attention stack interleaves three linear-attention layers to every softmax layer, twelve times over 48 layers, which is how a model this size carries a 1M window without quadratic cost. The licence is open weights with conditions rather than a standard permissive grant — derivatives must keep a \"Solar\" prefix in their name and display \"Built with Solar\" — so it is downloadable and modifiable, but not unconditionally. Artificial Analysis has since rated it, at 37 on intelligence and 28 on agentic, under the label \"Solar Open2 250B\"; no coding-agent score has been published, so that column stays blank." },
  { name: "Inkling 2 Mini", provider: "Thinking Machines", released: "2026/11", type: "SLM", arch: "Sparse MoE", params: "26.4B", active: "3.4B",
    attn: "Sliding-window + global", modality: "Text + image", context: 1048576, maxOut: null, license: "Apache 2.0", open: true, intel: 20, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "The smallest Inkling 2 model, published under Apache 2.0 in November 2026, and a looped transformer: the middle 12 of its 24 layers run three times with shared weights, so each token passes through 48 layer applications from 24 layers of weights. 26.4B total and 3.4B active, which the card says becomes about 5.4B effective active parameters once the extra passes are counted. Mixture-of-experts with 128 routed experts and 8 active, 20 sliding-window layers with a 1,024-token window to 4 global ones, text and image in, a 1M window. Artificial Analysis rates it 20 on Index v5.0." },
  { name: "Inkling 2 Small", provider: "Thinking Machines", released: "2026/11", type: "Frontier", arch: "Sparse MoE", params: "594B", active: "17B",
    attn: "Sliding-window + global", modality: "Text + image", context: 1000000, maxOut: null, license: "Apache 2.0", open: true, intel: 28, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: 82, training: null,
    note: "Thinking Machines' second model generation, released 5 November 2026. The model card describes a 48-layer decoder-only transformer with a mixture-of-experts feed-forward backbone, each token routed to 8 of 384 experts, for 594B total and 17B active. Attention is a hybrid of local and global layers; the card gives no ratio or window, so this row records only the mechanism. Images are encoded by a vision transformer and processed jointly with text, and the window is up to 1M tokens. It launched closed on Thinking Machines' Tinker platform, and the weights followed on Hugging Face under Apache 2.0 after external safety testing, as the lab had said they would. config.json gives the attention split the card did not: 40 sliding-window layers with a 1,024-token window to 8 global ones. It credits more efficient pre-training and one large unified RL run, but publishes no token budget. Artificial Analysis rates it 28 on Index v5.1 and 82 on MMMU-Pro; the lab's own launch figure, 31, was the v5.0 score." },
  { name: "Inkling", provider: "Thinking Machines", released: "2026/07", type: "Frontier", arch: "Sparse MoE", params: "975B", active: "41B",
    attn: "Undisclosed", modality: "Text + image + audio", context: 1000000, maxOut: null, license: "Apache 2.0", open: true, intel: 12, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: 34, vision: 74, training: null,
    note: "First open-weights model from Thinking Machines Lab (Mira Murati's startup), released 15 July 2026. 975B total / 41B active MoE, Apache 2.0. Accepts text, image and audio but emits text only. Explicitly designed as a base for fine-tuning rather than a benchmark winner \u2014 it ships an 'effort dial' (0.2\u20130.99) instead of fixed tiers. Trails GLM-5.2 and Kimi on terminal-agent coding; SimpleQA Verified of 43.9% lags the closed flagships badly, so pair it with RAG for factual work. An Inkling-Small preview also exists." },
  { name: "Motif 3", provider: "Motif Technologies", released: "2026/08", type: "Frontier", arch: "Sparse MoE", params: "314B", active: "13.2B",
    attn: "GDLA (Grouped Differential Latent Attn)", modality: "Text", context: 262144, maxOut: null, license: "MIT", open: true, intel: 47, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 38,
    training: [
      { label: "Pre-training", tokens: "~12.5T", detail: "The technical report gives one budget for the whole of pre-training and does not break it into stages. Training ran at up to a 256K context using window-aware context parallelism, with MXFP8 used selectively for compute and for collective communication, fused kernels to hold memory down, and expert-balancing and numerical-stabilisation measures the report credits for keeping a 384-expert router stable at this scale. The multi-token-prediction head is trained here as an auxiliary objective before being reused for self-speculative decoding at inference. The mHC post-mapping multiplier is annealed from 2 to 1 across pre-training, which the lab describes as limiting how far activation outliers accumulate.",
        curriculum: "Web documents, STEM, code, mathematics and multilingual text, plus corpora the lab gathered for specific domains; Korean, reasoning-heavy material, legal and financial text are called out as deliberately over-weighted relative to a general crawl. No per-domain sampling rates are published, so none are recorded here." },
      { label: "Post-training", tokens: null, detail: "Supervised fine-tuning on general data first, then a set of specialists: six teachers trained with reinforcement learning, plus a seventh for software engineering. Those teachers are folded back into one model by multi-teacher on-policy distillation, so the released weights are a single student rather than a router over experts-by-domain. No token counts are given for any post-training stage." },
    ],
    note: "The general-availability release of Motif 3, superseding the beta below, and the differences are worth reading as a pair: MIT rather than a non-commercial licence, a technical report rather than a model card, and figures the lab now states outright — 314B total, 13.2B active — where the beta only approximated them. The architecture is unchanged and remains entirely in-house: 53 layers with the first two dense, 384 routed experts firing 8 per token beside 1 shared, and Grouped Differential Latent Attention, which puts the asymmetric signal and noise heads of differential attention on top of a latent compressed KV cache and adds a query-dependent output gate. Residual connections are replaced by a doubly-stochastic mix over four parallel streams (mHC), the SiLU gate by a polynomial normalisation whose coefficients are learned per expert, and a one-layer MTP head ships in the weights for self-speculative decoding. Weights download without an access request. Artificial Analysis rates it 47 on intelligence and 38 on agentic, and has published no coding-agent score, so that column stays blank. No diagram here yet: the architecture gallery card covers the beta, and the two are not the same release." },
  { name: "Motif 3 Beta", provider: "Motif Technologies", released: "2026/07", type: "Frontier", arch: "Sparse MoE", params: "~314B", active: "~13B",
    attn: "GDLA (Grouped Differential Latent Attn)", modality: "Text", context: 262144, maxOut: null, license: "Motif non-commercial", open: true, intel: 45, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: null,
    note: "A preview checkpoint, and the card says so in its first line — an intermediate release of Motif-3 with the final weights to follow. They have since followed, in August 2026 under MIT, and are the row above; this one records a checkpoint that has already been superseded, and its figures did not all survive the move. Motif describes the design as entirely in-house rather than a re-parameterised open-source stack. 53 layers, the first two dense and the rest sparse, with 384 routed experts firing 8 per token beside 1 shared — ≈314B total at ≈13B active, both given as approximations by the card and not narrowed here. Attention is the lab's own Grouped Differential Latent Attention. The config additionally declares a one-layer multi-token-prediction head for self-speculative decoding, a poly_norm activation and a 128-token sliding window interleaved on a period of four. Nothing is published about how this checkpoint was trained: the technical report describes the final model, so the pipeline rows stay empty rather than borrowing it. Weights download without an access request, but the licence allows personal, educational and non-commercial research use only — the restriction the final MIT release lifted. Artificial Analysis scores it 45; the card itself claims 44." },
  { name: "Laguna S 2.1", provider: "Poolside", released: "2026/07", type: "Mid", arch: "Sparse MoE", params: "118B", active: "8B",
    attn: "Sliding-window + global", modality: "Text", context: 1048576, maxOut: null, license: "OpenMDW-1.1", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: "30T", detail: "Began 22 May 2026 on 4,096 NVIDIA H200 GPUs; the full run took under nine weeks. Knowledge cutoff November 2025." }, { label: "Post-training", tokens: null, detail: "Reinforcement learning from code-execution feedback \u2014 Poolside's core method, letting the model learn from its own successes and failures. Separate thinking / non-thinking modes." }],
    note: "Poolside's agentic-coding specialist: 118B total, only 8B active per token across 256 routed experts (top-10) plus 1 shared, over 48 layers. Mixed global/sliding-window attention with a 1M-token window (256K on the free tier). Scores 70.2% on Terminal-Bench 2.1, matching or beating open models several times its size. NVFP4 weights are ~59GB, so it fits on a single NVIDIA DGX Spark. Poolside publishes full evaluation trajectories \u2014 unusually transparent." },
  { name: "Laguna XS 2.1", provider: "Poolside", released: "2026/07", type: "SLM", arch: "Sparse MoE", params: "33B", active: "3B",
    attn: "Sliding-window + global", modality: "Text", context: null, maxOut: null, license: "OpenMDW-1.1", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: null,
    note: "The small end of Poolside's Laguna line: 33B total / 3B active MoE with a 100,352-token vocabulary, published to Hugging Face 2 July 2026. Supports optional thinking, tool calls and preserved reasoning content. Context window not stated in the model card sources checked \u2014 the sibling Laguna M.1 is 262K. Runs on consumer GPUs when quantized." },
  // ---- Frontier / flagship (proprietary) ----
  { name: "Fable 5.2", provider: "Anthropic", released: "2026/11", type: "Frontier", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 62, intelVersion: "5.1", codingAgent: 59, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Anthropic's flagship, released 9 November 2026 and top of Artificial Analysis's board on release; under Index v5.1 it rates 62, behind Opus 5.6's 65. It keeps Fable 5.1's 1M window and 128K output but drops the price from $10/$50 to $8/$40 per million tokens. Anthropic positions it for hours-long agent sessions, multistep research, and analysis carried through to a finished document. Adaptive thinking is the only thinking mode, with high as the default effort, and the knowledge cutoff is June 2026. As with 5.1, Claude Mythos 5.2 is the same model, sharing its specifications and pricing, offered only to organisations verified through Anthropic's programmes such as its Cyber Verification Program, so it gets no row of its own. Architecture, parameters and training are undisclosed. AA rates it 59 on the Coding Agent Index v2.1 through Claude Code at xhigh effort." },
  { name: "Fable 5.1", provider: "Anthropic", released: "2026/09", type: "Frontier", arch: "Undisclosed", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 49, intelVersion: "5.0", codingAgent: 52, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Anthropic's flagship model, shipped 1 September 2026, and the top-rated model on Artificial Analysis's board when it shipped; it rates 49 under Index v5.0. Specifications match Fable 5 — 1M window, 128K maximum output, $10/$50 per MTok — with the knowledge cutoff moved to June 2026 and thinking now adaptive and always on, at a default effort of high, so it can no longer be switched off. Architecture, parameters and training are undisclosed, as everywhere else in the Claude line. It ships alongside Claude Mythos 5.1, which is not a second model: Anthropic's own documentation describes Mythos 5.1 as the same model as Fable 5.1, offered separately and by invitation only under Project Glasswing, for defensive cybersecurity work. The same held for Mythos 5, which shared Fable 5's specifications and pricing. That is why there is no Mythos row here — one set of weights under two names and two access routes is one model, and giving it a second row would double-count it in every figure on this page." },
  { name: "Fable 5", provider: "Anthropic", released: "2026/06", type: "Frontier", arch: "Undisclosed", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 50, intelVersion: "4.3", codingAgent: 66, codingAgentVia: "Claude Code", codingAgentVersion: "1.3", agentic: 57, training: null,
    note: "Anthropic's flagship until Fable 5.1 replaced it in September 2026. Architecture undisclosed. Like all frontier closed models it is a decoder-only transformer at its core, but parameter counts, expert layout, and attention scheme are unpublished. Shares the long-context (1M) design goal of the Opus line with extra max-output headroom. This row previously called it \"Mythos-class\", which read as a tier above the Opus line; Anthropic's documentation is plainer than that — Claude Mythos 5 is this same model, sharing its specifications and pricing, offered by invitation only under Project Glasswing for defensive cybersecurity work." },
  { name: "Opus 4.8", provider: "Anthropic", released: "2026/05", type: "Frontier", arch: "Undisclosed", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 57, intelVersion: "4.1", codingAgent: 61, codingAgentVia: "Claude Code", codingAgentVersion: "1.3", agentic: 49, training: null,
    note: "Dense-vs-MoE split unconfirmed. Anthropic publishes no parameter or architecture details. Differentiates on post-training (reasoning, tool use, safety) rather than disclosed structural innovations. 1M context with no long-context price tiering." },
  { name: "Sonnet 4.6", provider: "Anthropic", released: "2026/02", type: "Frontier", arch: "Undisclosed", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 48, intelVersion: "4.1", codingAgent: 38, codingAgentVia: "Claude Code", codingAgentVersion: "1.3", agentic: 42, training: null,
    note: "Mid-flagship tier. Same undisclosed-architecture posture as the rest of the Claude family; added a 1M-token window this generation. Optimized for latency/cost balance against Opus." },
  { name: "Haiku 5.5", provider: "Anthropic", released: "2026/10", type: "Mid", arch: "Undisclosed", params: "\u2014", active: "\u2014",
    attn: "Undisclosed", modality: "Text + image", context: 1000000, maxOut: 128000, license: "Proprietary", open: false, intel: 34, intelVersion: "5.1", codingAgent: 30, codingAgentVia: "Claude Code", codingAgentVersion: "2.1", agentic: null, training: null,
    note: "Shipped 7 October 2026, and a bigger step than the version number suggests. Haiku 4.5 had a 200K window, 64K output and $1/$5 per million tokens; Haiku 5.5 has a 1M window, 128K output and prices starting at $0.10/$0.50, a tenth of the old rate, with adaptive thinking on by default at medium effort. Anthropic positions it for high-volume, latency-sensitive work \u2014 classification, routing, extraction, subagent tasks \u2014 and rates its latency the fastest in the line. It uses the tokenizer introduced with the Claude 4.7 models, so the same text counts as roughly 30% more tokens than on Haiku 4.5, which makes the real saving smaller than the list price suggests. Knowledge cutoff is June 2026; architecture, parameters and training are undisclosed. Artificial Analysis rates it 34 on Index v5.1 and 30 on the Coding Agent Index v2.1. Its max-effort coding score is lower, 36.5, so more reasoning does not always help here the way it does for Sonnet 5.5." },
  { name: "Haiku 4.5", provider: "Anthropic", released: "2025/10", type: "Mid", arch: "Undisclosed", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image", context: 200000, maxOut: 64000, license: "Proprietary", open: false, intel: 30, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 16, vision: 59, training: null,
    note: "Smallest, fastest Claude tier. 200K window (not 1M) is the main structural difference from its larger siblings. Architecture unpublished." },
  { name: "GPT-5.5", provider: "OpenAI", released: "2026/04", type: "Frontier", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image + audio", context: 922000, maxOut: 128000, license: "Proprietary", open: false, intel: 56, intelVersion: "4.1", codingAgent: 61, codingAgentVia: "Codex", codingAgentVersion: "1.3", agentic: 47, training: null,
    note: "Widely reported to be a sparse Mixture-of-Experts, but OpenAI publishes no counts or routing. Natively multimodal, hybrid reasoning model with adjustable thinking effort. 128K max output is among the highest of the closed flagships." },
  { name: "gpt-oss-120b", provider: "OpenAI", released: "2025/08", type: "Mid", arch: "Sparse MoE", params: "117B", active: "5.1B",
    attn: "Sliding-window + global", modality: "Text", context: 131072, maxOut: null, license: "Apache 2.0", open: true, intel: 12, intelVersion: "4.3", codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: null,
    note: "OpenAI's open-weight release, and the only model in this table whose weights it has published: 117B total against 5.1B active, under Apache 2.0. It is sized around a deployment target rather than a parameter budget — the MoE weights are quantised to MXFP4 in post-training, which is what puts it on a single 80GB accelerator, and OpenAI states its own evaluations were run at that same quantisation rather than in full precision. The config alternates sliding-window and full-attention layers in strict 1:1 across 36 layers, with a 128-token window on the sliding half and 64 query heads to 8 KV. No training disclosure accompanied the release: no token budget, no data description, no stage list, so the pipeline column is empty rather than filled from the GPT-5 family it sits beside. Artificial Analysis rates it 12 under Index v4.3, at the bottom of the rated set, which is worth reading next to the licence rather than instead of it." },
  { name: "GPT-5 mini", provider: "OpenAI", released: "2025/08", type: "Mid", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Undisclosed", modality: "Text + image", context: 400000, maxOut: 64000, license: "Proprietary", open: false, intel: 32, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 20, training: null,
    note: "Distilled/smaller sibling of the GPT-5 line for high-volume, latency-sensitive work. Architecture undisclosed; assumed to share the family's MoE lineage at reduced scale." },
  { name: "Gemini 3.1 Pro", provider: "Google", released: "2026/02", type: "Frontier", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Sparse + long-context", modality: "Text + image + video + audio", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 48, intelVersion: "4.1", codingAgent: 30, codingAgentVia: "Gemini CLI", codingAgentVersion: "1.3", agentic: 23, training: null,
    note: "Sparse MoE per Google's earlier Gemini disclosures; exact counts unpublished. The most fully multimodal flagship (native video). Largest hosted context at 2M, with tiered pricing above 200K. Same lineage as the open Gemma models but at far larger scale." },
  { name: "Gemini 4 Neon", provider: "Google", released: "2026/11", type: "Frontier", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Sparse + long-context", modality: "Text + image + video + audio", context: 1000000, maxOut: null, license: "Proprietary", open: false, intel: 59, intelVersion: "5.1", codingAgent: 59, codingAgentVia: "Antigravity CLI", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Google's fast frontier model, announced in November 2026 and generally available from launch in the Gemini API, AI Studio, Antigravity and the Gemini app, unlike Carbon and Argon, which went to cyber defenders first. A Neon variant for cybersecurity is going to trusted defenders through the Fairwind Program. It is priced at $3/$15 per million tokens with a 1M-token window; the post gives no output limit or cutoff. Google reports 61 on the Artificial Analysis Intelligence Index at xhigh, third overall when announced, and claims its lowest fabrication rate yet. Input modalities here come from Artificial Analysis's listing, since the post does not enumerate them. The architecture fields follow the Gemini line's standing classification. AA rates it 59 on Index v5.1 and 59 on the Coding Agent Index v2.1 through the Antigravity CLI." },
  { name: "Gemini Helium", provider: "Google", released: "2026/12", type: "Mid", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Sparse + long-context", modality: "Text + image + video + audio", context: 1000000, maxOut: null, license: "Proprietary", open: false, intel: 55, intelVersion: "5.1", codingAgent: 50, codingAgentVia: "Antigravity CLI", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Google's successor to Gemini 4 Hydrogen as its fast, high-volume model, announced 18 December 2026 and dropping the version number from the name. Same price as Hydrogen, $1.50/$7.50 per million tokens across a 1M window. Google's claims are about efficiency: Hydrogen's best intelligence score at the default thinking level with over 40% fewer output tokens, and five thinking levels in all. It is pitched as the subagent beside Gemini 4 Neon, which plans while Helium executes. Input modalities are from the Gemini API model list. Architecture fields follow the Gemini line's standing classification. Artificial Analysis rates it 55 on Index v5.1 at xhigh, the figure Google quotes, and 50 on the Coding Agent Index v2.1 through Antigravity CLI." },
  { name: "Gemini 4 Hydrogen", provider: "Google", released: "2026/11", type: "Mid", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Sparse + long-context", modality: "Text + image + video + audio", context: 1000000, maxOut: null, license: "Proprietary", open: false, intel: 54, intelVersion: "5.0", codingAgent: 52, codingAgentVia: "Antigravity CLI", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Google's fast, efficient Gemini 4 model for everyday coding and agentic work, announced 16 November 2026 and available to everyone from launch. It is priced flat across its 1M-token window at $1.50/$7.50 per million tokens, and Google positions it as the execution model beside Carbon and Argon, which handle the deep reasoning. Google reports it passes Argon on the Artificial Analysis Intelligence Index at default high effort, 51 against 50, and reaches 54 at xhigh. Input modalities come from Artificial Analysis's listing. Architecture fields follow the Gemini line's standing classification. AA rates it 54 on Index v5.0 and 52 on the Coding Agent Index v2.1." },
  { name: "Gemini 4 Carbon", provider: "Google", released: "2026/10", type: "Frontier", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Sparse + long-context", modality: "Text + image", context: null, maxOut: null, license: "Proprietary", open: false, intel: 55, intelVersion: "5.1", codingAgent: 55, codingAgentVia: "Antigravity CLI", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Announced 28 October 2026 as Google's strongest model and released first to cyber defenders through the Fairwind Program; on 10 November Google made it generally available to developers, enterprises and consumers. It launches at Argon's introductory price, $2/$10 per million tokens. Google leads with cybersecurity and long-horizon work: its own figures are 88.2% on SEC-bench Pro for finding vulnerabilities, 54.8% on ExploitGym for exploitation and 71.0% on CWE-bench for patching, and it reports cheating on Terminal-Bench 4.0 cut to 0.0% with attempts at 0.4%. The post gives no context window, output limit, knowledge cutoff or architecture, so those fields are empty here rather than carried over from Argon; the architecture fields follow the Gemini line's standing classification, as Argon's do. Artificial Analysis rates it 55 on Index v5.1; it had the top score on AA's board when it launched, since passed by Claude Fable 5.2. It scores 55 on the Coding Agent Index v2.1 through Google's Antigravity CLI." },
  { name: "Gemini 4 Argon", provider: "Google", released: "2026/09", type: "Frontier", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Sparse + long-context", modality: "Text + image", context: 1000000, maxOut: 1000000, license: "Proprietary", open: false, intel: 50, intelVersion: "5.0", codingAgent: 45, codingAgentVia: "Antigravity CLI", codingAgentVersion: "2.1", agentic: null, training: null,
    note: "Announced 30 September 2026 and not broadly available: Google is rolling it out first to \"trusted cyber defenders\" through its Fairwind Program, citing frontier-safety review before wider release — the blog post's own worked example is an agent rewriting 32K lines of libgav1's SIMD code from C++ into memory-safe Rust, audited before production. The headline spec change is output, not input: the max output limit jumps from the previous generation's 64K tokens to 1M, letting a single trajectory run far longer before it has to stop and resume. Context window holds at 1M. Launch pricing is $2/$10 per million input/output tokens. No knowledge-cutoff date is published. Being a new major version rather than a 3.x point release, whether it keeps the MoE architecture Google has disclosed for earlier Gemini generations is an inference from continuity, not a fresh confirmation — flagged here rather than asserted." },
  { name: "Gemini 3.8 Flash", provider: "Google", released: "2026/09", type: "Mid", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Sparse + long-context", modality: "Text + image + video + audio", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 31, intelVersion: "5.0", codingAgent: 33, codingAgentVia: "Antigravity SDK", codingAgentVersion: "2.0", agentic: null, vision: 86, training: null,
    trainingSource: "Google's model card states that Gemini 3.8 Flash is based on Gemini 3.7 Flash and refers to that card for the architecture, so the attention and expert layout recorded here are 3.7 Flash's rather than a fresh disclosure. No training budget is published for either.",
    note: "The September 2026 Flash release, and its model card is unusually candid about how little is new: architecture, model dependencies and the tier safety assessment all defer to the Gemini 3.7 Flash card. The published specifications are 3.7 Flash's too — 1M input window across text, image, audio and video, 64K text output — with the knowledge cutoff moved forward to March 2026. Pricing holds at $0.75 per million input tokens and $3.75 output on the discounted tier, double that at the regular rate. What Google does publish is the benchmark gap against its predecessor: DeepSWE v1.1 moves from 65.3% to 73.7%, which on its own card puts it above Claude Sonnet 5 and GPT-5.6 Terra on that evaluation while costing a fraction of either. Artificial Analysis rates it 31 on Index v5.0 and 33 on the Coding Agent Index v2.0 through Google's own Antigravity SDK." },
  { name: "Gemini 3.7 Flash", provider: "Google", released: "2026/08", type: "Mid", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Sparse + long-context", modality: "Text + image + video + audio", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 56, intelVersion: "4.1", codingAgent: 57, codingAgentVia: "Opencode", codingAgentVersion: "1.3", agentic: 45, vision: 86, training: null,
    note: "Released 13 August 2026 and pitched at coding and agent work at the Flash price rather than the Pro one. Its model card states the model is based on Gemini 3.6 Flash and refers the reader to that card for architecture, which in turn refers to 3.5 Flash — so the architecture and attention rows here are carried across that chain of Google's own statements rather than assumed from the family name, and both remain reported rather than confirmed. Knowledge cutoff March 2026, with some domains held back to January 2025." },
  { name: "Gemini 3.6 Flash", provider: "Google", released: "2026/07", type: "Mid", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Sparse + long-context", modality: "Text + image + video + audio", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 52, intelVersion: "4.1", codingAgent: 46, codingAgentVia: "Opencode", codingAgentVersion: "1.3", agentic: 41, training: null,
    note: "The 21 July 2026 Flash, between 3.5 and 3.7 and matching 3.5's index score. Its card says it is based on Gemini 3.5 Flash and sends the reader there for architecture; nothing about parameters, sparsity or attention is published at any point in the chain. Same 1M window, 64K output and March 2026 cutoff as the generation either side of it." },
  { name: "Gemini 3.5 Flash", provider: "Google", released: "2026/05", type: "Mid", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Sparse + long-context", modality: "Text + image + audio", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 52, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 40, training: null,
    note: "Speed-optimized Gemini tier. 1M context, very high throughput. Shares the family's sparse architecture at smaller effective compute." },
  { name: "Gemini 3.5 Flash-Lite", provider: "Google", released: "2026/07", type: "Mid", arch: "MoE (reported)", params: "\u2014", active: "\u2014",
    attn: "Sparse + long-context", modality: "Text + image + video + audio", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 12, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: 27, vision: 79, training: null,
    note: "The cheapest and fastest tier of the 3.5 generation, aimed at high-volume, latency-bound work \u2014 translation, classification \u2014 and, Google adds, at agentic workflows, which its predecessor's card did not claim. Natively multimodal on input: text, images, audio and video, 1M in, 64K out, text only coming back. Its model card discloses no architecture of its own, saying the model is based on Gemini 3.1 Flash-Lite, whose card in turn points at Gemini 3 Pro; the architecture and attention rows here follow that chain of Google's own statements, as with the other Flash rows, and stay reported rather than confirmed. Nothing is published about size, and the training data and hardware sections defer up the same chain, so the pipeline rows stay empty rather than borrowing Gemini 3 Pro's. Artificial Analysis rates it 12 on Index v5.0, against an agentic index of 27 read before AA withdrew that composite, and it remains the lowest-scoring Gemini row on the current index, which is the trade the tier is named for." },
  { name: "Grok 4.3", provider: "xAI", released: "2026/04", type: "Frontier", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Sparse + long-context", modality: "Text + image", context: 1000000, maxOut: 64000, license: "Proprietary", open: false, intel: 38, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 24, training: null,
    note: "Reported MoE; xAI publishes little structural detail. Ties Gemini for the largest hosted window (2M). Emphasis on long-context retrieval and tool use." },

  // ---- Frontier-class open weights ----
  { name: "DeepSeek V4.1 Flash", provider: "DeepSeek", released: "2026/09", type: "Frontier", arch: "Sparse MoE", params: "552B", active: "16B",
    attn: "CSA2 (Compressed Sparse Attn 2)", modality: "Text + image", context: 1048576, maxOut: null, license: "MIT", open: true, intel: 40, intelVersion: "5.1", codingAgent: 49, codingAgentVia: "DeepSeek Harness", codingAgentVersion: "2.1", agentic: null, vision: 81,
    training: [
      { label: "Pre-training", tokens: "45T", detail: "Trained from scratch on a multimodal corpus of 45T tokens. Sparse attention is trained at a 64K sequence length and the window is extended to 1M at the 34T-token mark, so the long-context work sits inside this budget rather than in a stage of its own." },
      { label: "Post-training", tokens: null, detail: "SFT, then RL, then on-policy distillation, which DeepSeek states it ran without algorithmic modification — every substantive change is in the data pipeline, which synthesises agent tasks and environments at scale and grows data, tasks and rollouts together. Reasoning effort is exposed at inference as an integer from 1 to 100, so the cost/accuracy trade is set per request rather than by picking a variant." },
    ],
    note: "A bigger break than the point release in the name suggests. The stack is what DeepSeek calls a causal encoder-decoder: 40 layers split into a 20-layer causal encoder and a 20-layer decoder, with the decoder's global KV projected from the encoder's final hidden states instead of from each decoder layer's own. Both halves are causal Transformer stacks, so it still generates text autoregressively like any decoder-only model; this is not an encoder-decoder in the T5 sense, and the technical report describes the same 20 + 20 split. That split is what lets it activate 8B parameters per token during prefill against 16B during decode — the active column records the decode figure, since that is what governs generation, and the prefill number is the one that matters for input-heavy agent work. Attention is CSA2, which gives every layer one of three static modes (Full, Reindex, Reuse) so main KV and indexer keys are shared across layers rather than recomputed, with a hierarchical indexer in the decoder confining later selection to a candidate pool built by the first Full-mode layer. With FP4 main-KV caching DeepSeek reports 890 bytes per token, about a quarter of V4 Flash. Two components sit outside the backbone: Engram, a 196B-parameter conditional memory reached by token lookup rather than by routing, and DSpark speculative decoding. That is why this row reads 552B — DeepSeek's own backbone figure — while the checkpoint on Hugging Face totals 763B once Engram and the vision encoder are counted. Vision is trained in from the start of language-model pre-training rather than attached to a finished text model. DeepSeek published a refreshed checkpoint, DeepSeek-V4.1-Flash-1017, on 17 October 2026, which it calls a minor update with stronger reasoning, coding, agentic and visual results and shorter outputs. Its config.json is identical to the original's field for field, so every architecture field here stands. A second refresh, DeepSeek-V4.1-Flash-1214, followed on 12 December 2026, again with a config.json identical to the original's. DeepSeek says it keeps output length about the same as 1017 but calls tools in parallel, which cuts round trips and end-to-end task time. The intelligence (40 on Index v5.1) and coding-agent (49 on v2.1, through DeepSeek's own harness) figures are 1214's; the MMMU-Pro figure is still 1017's, since AA has published none for 1214." },
  { name: "DeepSeek V4 Pro", provider: "DeepSeek", released: "2026/04", type: "Frontier", arch: "Sparse MoE", params: "1.6T", active: "49B",
    attn: "Hybrid: CSA + HCA", modality: "Text + image + video + audio", context: 1048576, maxOut: 384000, license: "MIT", open: true, intel: 23, intelVersion: "5.0", codingAgent: 43, codingAgentVia: "Codex", codingAgentVersion: "1.5", agentic: 50, training: [{ label: "Pre-training", tokens: "32T+", detail: "Diverse, filtered high-quality tokens; Muon optimizer, mHC residual connections, anticipatory routing for MoE stability." }, { label: "Context extension", tokens: null, detail: "Two-stage long-context extension to the 1M window (token count not separately broken out)." }, { label: "Specialist SFT + RL", tokens: null, detail: "Independent domain experts (math, code, agent, instruction) each get SFT then GRPO with domain reward signals." }, { label: "On-policy distillation", tokens: null, detail: "A single student model distills from 10+ specialist teachers on its own rollouts (OPD), merging skills into one model." }],
    note: "61 layers, 384 routed experts + 1 shared, 6 active per token, so only 49B of 1.6T params fire per token. Hybrid attention interleaves Compressed Sparse Attention (4x KV compression + FP4 'lightning indexer' top-k selection) with Hierarchical Chunked Attention, plus manifold-constrained hyper-connections (mHC) replacing the standard residual stream. 384K max output is 3-6x its peers. DeepSeek published DeepSeek-V4-Pro-0813 on 13 August 2026 as the official release superseding the preview, adding a DSpark speculative-decoding module; every architecture field recorded here is unchanged in its config. The intelligence score is that release's, now read from AA's v5.0 index, while the coding and agentic scores predate both re-bases and sit on older scales." },
  { name: "DeepSeek V4 Flash", provider: "DeepSeek", released: "2026/04", type: "Mid", arch: "Sparse MoE", params: "284B", active: "13B",
    attn: "Hybrid: CSA + HCA", modality: "Text + image", context: 1048576, maxOut: 128000, license: "MIT", open: true, intel: 52, intelVersion: "4.1", codingAgent: 39, codingAgentVia: "Codex", codingAgentVersion: "1.5", agentic: 48, training: [{ label: "Pre-training", tokens: "32T+", detail: "DeepSeek reports a single '>32T tokens' figure covering both Pro and Flash; no separate Flash count is published." }, { label: "Context extension", tokens: null, detail: "Long-context extension to 1M; even lower FLOPs/KV than Pro." }, { label: "Specialist SFT + RL", tokens: null, detail: "Per-domain SFT + GRPO, same two-stage paradigm as Pro." }, { label: "On-policy distillation", tokens: null, detail: "Multi-teacher OPD into the unified student." }],
    note: "Shares V4 Pro's attention stack and mHC design at a quarter the scale: 284B total, 13B active. The cheapest frontier-class model to run. Same 1M window, lower max output. DeepSeek published a refreshed checkpoint, DeepSeek-V4-Flash-0731, on 31 July 2026. The intelligence score is that checkpoint's, ten points above the one it replaced; the coding score still predates it." },
  { name: "Qwen3.5-Plus", provider: "Alibaba", released: "2026/02", type: "Frontier", arch: "Sparse MoE", params: "397B", active: "17B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image + video", context: 262144, maxOut: 64000, license: "Apache 2.0", open: true, intel: 34, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 20, training: [{ label: "Pre-training", tokens: null, detail: "Alibaba published no Qwen3.5 technical report. The only official source is the Qwen3.5 blog (\"Towards Native Multimodal Agents\", Feb 2026), which names the training stages but discloses no token budget for any of them — so no figure is shown here rather than borrowing the previous generation's.", curriculum: "Not disclosed at stage level. The blog reports only that Qwen3.5 trains natively multimodally, claiming \"near-100% multimodal training efficiency compared to text-only training\", and that reinforcement learning was scaled across million-agent environments." }, { label: "Long-context", tokens: null, detail: "Long-context stage (mix of 16-32K and 4-16K sequences)." }, { label: "Post-training", tokens: null, detail: "SFT + RL alignment with thinking/non-thinking modes." }],
    note: "397B-A17B built on the Qwen3-Next lineage: a 3:1 hybrid of Gated DeltaNet (linear attention) and gated full-attention layers (every 4th layer is full attention), over a sparse MoE. ~250K-token vocabulary and 201-language coverage — the broadest of any open model. Native video + audio." },
  { name: "Qwen3.6 Plus", provider: "Alibaba", released: "2026/03", type: "Frontier", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image", context: 1000000, maxOut: 65536, license: "Proprietary (API)", open: false, intel: 40, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 29, training: [{ label: "Pre-training", tokens: null, detail: "Qwen3.6 generation; token budget unpublished. Adopts the Qwen3-Next hybrid attention line (Gated DeltaNet) into the main Qwen series." }, { label: "Long-context", tokens: null, detail: "Native 1M-token window (up from 262K in the 27B), multi-token prediction." }, { label: "Post-training", tokens: null, detail: "SFT + RL; reduced overthinking on simple tasks, more reliable agent behavior." }],
    note: "API-only flagship preview of the Qwen3.6 family. Switches the main line to a Gated DeltaNet hybrid (3x Gated DeltaNet→FFN, 1x gated attention→FFN repeating), tuned for agentic coding and long-document reasoning. 1M native context, 64K max output." },
  { name: "Qwen3.7 Max", provider: "Alibaba", released: "2026/05", type: "Frontier", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Gated DeltaNet + gated attn", modality: "Text", context: 1000000, maxOut: 65536, license: "Proprietary (API)", open: false, intel: 47, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 31, training: [{ label: "Pre-training", tokens: null, detail: "Architecture and token counts not published as of June 2026; reported to build on the Qwen3.6 Gated DeltaNet hybrid with updated expert routing." }, { label: "Long-context", tokens: null, detail: "1M-token window carried over from Qwen3.6 Plus (991.8K max input / 65.5K max output per the model card)." }, { label: "Post-training", tokens: null, detail: "Agent-tuned RL; native extended-thinking mode, sustained multi-hour / 1000+ tool-call runs." }],
    note: "Alibaba's agent-first proprietary flagship (text-only). AA Intelligence Index 56.6 — the highest-ranked Chinese model on the index — and demonstrated 35-hour autonomous runs. Speaks the Anthropic Messages protocol natively. No open weights. Treat architecture as reported, not confirmed." },
  { name: "Qwen3.7 Plus", provider: "Alibaba", released: "2026/05", type: "Mid", arch: "MoE (reported)", params: "—", active: "—",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image", context: 1000000, maxOut: 65536, license: "Proprietary (API)", open: false, intel: 39, intelVersion: "4.1", codingAgent: 36, codingAgentVia: "Claude Code", codingAgentVersion: "1.3", agentic: 21, training: [{ label: "Pre-training", tokens: null, detail: "Undisclosed; same Qwen3.7 generation backbone as Max with multimodal input." }, { label: "Post-training", tokens: null, detail: "RL alignment; vision-capable endpoint of the 3.7 line (Vision Arena #16)." }],
    note: "The multimodal sibling of Qwen3.7 Max — adds vision input. API-only preview as of May 2026; architecture reported to mirror Max. No open weights yet." },
  { name: "MiniMax-M4", provider: "MiniMax", released: "2026/12", type: "Frontier", arch: "Sparse MoE", params: "2.74T", active: "66B",
    attn: "MSA2 sparse attention", modality: "Text + image", context: 1000000, maxOut: null, license: "Not yet published", open: false, intel: 43, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: 81, training: null,
    note: "MiniMax's largest model by far, announced in December 2026: 2.74T total and 66B active, natively multimodal, with a 1M-token window. All 68 attention layers use a new mechanism, MiniMax Sparse Attention 2, which MiniMax describes as combining KV-sharing multi-query attention, fine-grained block-sparse attention, compressed multi-head indexing and a two-level cache to cut per-token memory, served by a companion system called MFlashKV. MiniMax says it will open-source the weights after internal and third-party safety evaluations, aiming for within a few weeks, so the row is closed until then. Input modalities come from Artificial Analysis's listing. Artificial Analysis rates it 43 on Index v5.1 and 81 on MMMU-Pro." },
  { name: "MiniMax-M3.1-Flash", provider: "MiniMax", released: "2026/10", type: "Frontier", arch: "Sparse MoE", params: "428B", active: "23B",
    attn: "MSA sparse attention", modality: "Text + image + video", context: 1000000, maxOut: null, license: "MiniMax Community License", open: true, intel: 29, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: null, vision: 79, training: null,
    note: "Published 17 October 2026 and, despite the name, the same size as MiniMax M3: about 428B total and 23B active by the card's own figures. Hugging Face's tensor count reads about 220B, but the weights ship quantised, so the card's figure is the one recorded. It keeps M3's mixture-of-experts architecture with three changes the card lists. The first three layers, which were full attention in M3, now use MiniMax Sparse Attention like the rest. Training is quantisation-aware for the routed experts and the attention paths. DSpark speculative decoding replaces M3's MTP-style draft. 60 layers at 6,144 wide, 64 query heads to 4 KV heads, 128 routed experts with 4 active and 1 shared, RoPE on half of each head's dimensions. Text, image and video in, with a window of up to 1,000,000 tokens. MiniMax Community License. Artificial Analysis rates it 29 on Index v5.0 and 79 on MMMU-Pro." },
  { name: "MiniMax M3", provider: "MiniMax", released: "2026/06", type: "Frontier", arch: "Sparse MoE", params: "428B", active: "23B",
    attn: "MSA sparse attention", modality: "Text + image + video", context: 1000000, maxOut: 64000, license: "MiniMax Community License", open: true, intel: 19, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: 36, vision: 79, training: null,
    note: "Weights published on Hugging Face on 2 June 2026 under the MiniMax Community License; this row previously listed it as closed and proprietary, with no active-parameter count. The card gives about 428B total and 23B active. Uses MiniMax Sparse Attention (MSA) for its 1M window. Multimodal across text/image/video. Pricing doubles past 512K input tokens." },
  { name: "Llama 4 Scout", provider: "Meta", released: "2025/04", type: "Mid", arch: "Sparse MoE", params: "109B", active: "17B",
    attn: "iRoPE (interleaved RoPE/NoPE)", modality: "Text + image", context: 10000000, maxOut: 32000, license: "Llama 4 Community", open: true, intel: 10, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 1, training: [{ label: "Pre-training", tokens: "~40T", detail: "Multimodal (text+image+video) via early fusion; 256K pretraining context; cutoff Aug 2024." }, { label: "Mid-training", tokens: null, detail: "Long-context extension with specialized datasets + iRoPE tricks unlocking the 10M window." }, { label: "Post-training", tokens: null, detail: "SFT, then RL; distillation from larger Llama 4 Behemoth teacher reported." }],
    note: "16 large experts, 17B active of 109B total. Interleaved RoPE/NoPE attention layers enable the headline 10M-token window, by far the largest of any model. You still pay the VRAM tax for all 109B weights, but it generates at ~17B-dense speed. Fewer, larger experts vs Gemma 4's many-small-experts approach." },
  { name: "Mistral 5 Flash", provider: "Mistral", released: "2026/12", type: "Frontier", arch: "Sparse MoE", params: "422B", active: "24B",
    attn: "GDP + DSA (40:12 layers)", modality: "Text + image", context: 1048576, maxOut: null, license: "Mistral 5 Open-Weight", open: true, intel: 37, intelVersion: "5.1", codingAgent: 48, codingAgentVia: "Mistral Vibe", codingAgentVersion: "2.1", agentic: null, vision: 82,
    training: [
      { label: "Pre-training", tokens: null, detail: "From scratch, with no base model, on a two-phase curriculum that Mistral splits 70/30. Pre-training was done jointly with NVIDIA's Nemotron team, using Muon (AdamW for the linear layers' router) at MXFP8 precision. No token count is published." },
      { label: "Post-training", tokens: null, detail: "Done by Mistral alone, following the same alignment and safety approach as its earlier releases. No budget or stage list." },
    ],
    note: "A preview, published 16 December 2026 with its smaller sibling under the family name NemoChonk, and the first Mistral model with linear attention. The config counts 92 sublayers: 52 token mixers and 40 feed-forward blocks. Of the mixers, 40 are Gated DeltaProduct linear attention, which updates a fixed-size state with several Householder steps per token, and 12 are softmax attention with a DeepSeek-style sparse indexer selecting 2,048 tokens. The attention layers use a single shared KV head with 256-dimension heads and no rotary embedding, so position comes from the recurrent layers. 36 of the feed-forward blocks are MoE, where 10 of 512 routed experts fire beside one shared expert and run in a 1,536-dimension latent space; the other four are dense. The residual stream is widened to three streams, and a 3-token MTP head ships with the weights. Text and image in, 1M window, under a modified MIT licence that requires a commercial licence from Model-as-a-Service operators and from companies with over $1 billion in annual revenue. Mistral quotes 40.4 on an earlier AA index version; Artificial Analysis now rates it 37 on Index v5.1, 82 on MMMU-Pro and 48 on the Coding Agent Index v2.1 under Mistral Vibe." },
  { name: "Mistral 5 Nano", provider: "Mistral", released: "2026/12", type: "Mid", arch: "Sparse MoE", params: "95B", active: "7B",
    attn: "GDP + DSA (32:8 layers)", modality: "Text + image", context: 1048576, maxOut: null, license: "Mistral 5 Open-Weight", open: true, intel: null, codingAgent: 42, codingAgentVia: "Mistral Vibe", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Mistral 5 Flash's smaller sibling, released the same day as a preview, and sized by Mistral to run on a single Hopper GPU. Same design at smaller scale: 72 sublayers, of which 32 are Gated DeltaProduct linear attention and 8 are sparse softmax attention with one shared KV head and no rotary embedding, plus 28 MoE blocks (10 of 512 routed experts and one shared, in a 768-dimension latent space) and 4 dense ones. Text and image in, 1M window, same licence as Flash. Mistral reports 35.6 on an earlier AA index version; Artificial Analysis has not yet published a v5.1 intelligence figure but rates it 42 on the Coding Agent Index v2.1 under Mistral Vibe." },
  { name: "Mistral Large 4", provider: "Mistral", released: "2026/10", type: "Frontier", arch: "Sparse MoE", params: "1T", active: "52B",
    attn: "MLA + DeepSeek Sparse Attn", modality: "Text + image", context: 1048576, maxOut: null, license: "Mistral Ecosystem Open-Weight License", open: true, intel: 26, intelVersion: "5.0", codingAgent: 41, codingAgentVia: "Mistral Vibe", codingAgentVersion: "2.1", agentic: null, vision: null, training: null,
    note: "Mistral's largest model, released as open weights in October 2026: about 1T total and 52B active, or 49B active excluding embeddings and output layers, which the card also gives. Mistral says it was trained from scratch on 3,800 NVIDIA Grace Blackwell GPUs in its own European datacenters, but publishes no token budget. 72 layers at 6,144 wide, 128 routed experts with 4 active and 1 shared, the first layer dense. The card does not describe the attention, so this row reads it from config.json. Every layer is marked as indexed attention over a 512-rank latent (MLA). Its indexer settings, 32 heads of dimension 128 selecting the top 2,048, match the DeepSeek Sparse Attention configuration GLM-5.1 publishes, with the indexer shared between pairs of layers. The config also sets RoPE to be skipped on every fourth layer. Text and image in, a 1M window, and three reasoning efforts with high as the default. The licence is a modified MIT that allows commercial use but requires a separate licence to run it as a hosted model service. A DSpark speculative-decoding head ships with the weights. Mistral says it ties GLM-5.3 on the AA Coding Agent Index while using 47% fewer tokens per task. Artificial Analysis rates it 26 on Index v5.0 and 41 on the Coding Agent Index v2.1 through Mistral Vibe. Under v2.0 AA first showed 48 for its high-effort row and 35 for medium, then a single high-effort row at 35; the 48 Mistral cites is that earliest figure." },
  { name: "Mistral Medium 3.5", provider: "Mistral", released: "2026/03", type: "Mid", arch: "Dense", params: "128B", active: "128B",
    attn: "Grouped-query attention", modality: "Text + image", context: 262144, maxOut: null, license: "Modified MIT", open: true, intel: 15, intelVersion: "4.3", codingAgent: null, codingAgentVia: null, agentic: null, vision: 65,
    training: null,
    note: "Mistral's first merged flagship in its own framing: one set of weights replacing both Mistral Medium 3.1 and Magistral in Le Chat, and Devstral 2 in its coding agent, with reasoning effort configurable per request so a single model covers a quick reply and a long agentic run. Dense rather than sparse, which is unusual at this size in 2026 — 88 layers at a 12,288 hidden size, 96 query heads to 8 KV. The 256K window is YaRN scaling at a factor of 64 over a 4,096-token trained base, not a natively trained context. The vision tower is Pixtral, trained from scratch for variable image sizes and aspect ratios. The licence is a modified MIT permitting commercial and non-commercial use with an exception for companies above a revenue threshold, so the weights are downloadable and modifiable but not unconditionally — the same shape of grant as Kimi K2.6's. Mistral published no training disclosure with the release: no token budget, no stage list, so that column stays empty. One caveat the repo raises itself: the Transformers config shipped with an error that degraded long-context behaviour until it was corrected, so the figures here are read from the fixed config." },
  { name: "Mistral Large 3", provider: "Mistral", released: "2025/12", type: "Frontier", arch: "Sparse MoE", params: "673B", active: "41B",
    attn: "MLA (Multi-head Latent Attn)", modality: "Text + image", context: 262144, maxOut: 64000, license: "Apache 2.0", open: true, intel: 16, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 6, training: null,
    note: "MoE flagship now under fully permissive Apache 2.0, a shift from Mistral's earlier restrictive terms. GQA-based attention. 256K context, large but not in the 1M+ club." },
  { name: "GLM-5", provider: "Zhipu", released: "2026/02", type: "Frontier", arch: "Sparse MoE", params: "744B", active: "40B",
    attn: "MLA + DeepSeek Sparse Attn", modality: "Text + image", context: 202752, maxOut: 32000, license: "MIT", open: true, intel: 41, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null,
    training: [
      { label: "Pre-training", tokens: "27T", detail: "Base model training opens on a 27-trillion-token corpus that front-loads code and reasoning data. GLM-5 scales to 256 experts while cutting depth to 80 layers to reduce expert-parallel communication overhead, giving 744B total / 40B active.",
        curriculum: "Web data reuses the GLM-4.5 pipeline with tightened selection: an extra DCLM classifier over sentence embeddings pulls in high-quality documents standard classifiers miss, and a World Knowledge classifier tuned on Wikipedia entries and LLM-labelled data rescues long-tail facts from otherwise medium-to-low-quality pages. The code corpus grows 28% in fuzzily deduplicated unique tokens from refreshed snapshots of major hosting platforms plus more code-bearing web pages, with Software Heritage metadata misalignment fixed, a more accurate language classifier, and dedicated classifiers trained for low-resource languages such as Scala, Swift and Lua. Maths and science are drawn from webpages, books and papers through refined extraction and PDF parsing, with LLMs scoring candidates so only the most educational content survives." },
      { label: "DSA adaptation", tokens: "20B", detail: "Continued pre-training that swaps in DeepSeek Sparse Attention, starting from the end-of-mid-training checkpoint. A 1,000-step warmup trains the indexer at 14 sequences of 202,752 tokens per step, then a 20B-token sparse-adaptation stage reuses the mid-training data and hyperparameters. Zhipu notes this is far cheaper than DeepSeek-V3.2's 943.7B-token equivalent yet still matches the original MLA model." },
      { label: "Mid-training", tokens: "1.55T", detail: "A distinct phase that walks the context window up in three stages — 32K over 1T tokens, 128K over 500B, then 200K over 50B. The added 200K stage (versus GLM-4.5's 128K ceiling) is what lets it handle ultra-long documents and multi-file codebases.",
        curriculum: "The three context stages are deliberately front-loaded: 1T tokens at 32K, 500B at 128K and only 50B at 200K, so the bulk of the compute sits at the cheap short-context end while the model still adapts to the long tail. Long documents and synthetic agent trajectories are upsampled at the longer stages, targeting agentic and long-context capacity rather than general language ability, which pre-training already covers." },
      { label: "SFT", tokens: null, detail: "Corpus covers three categories — General Chat (QA, writing, role-play, translation, multi-turn, long-context), Reasoning (maths, programming, science) and Coding & Agent (frontend/backend engineering, tool calling, coding/search/general agents) — with Agent and Coding data expanded well past GLM-4.5's scale. Context extends to 202,752 tokens during this stage, and an updated chat template adds three thinking modes: interleaved (thinks before every response and tool call), preserved (coding agents keep prior thinking blocks across turns instead of re-deriving them) and turn-level (thinking toggled per turn to trade cost against accuracy).",
        curriculum: "General Chat responses are tuned for a more logical, concise style than GLM-4.5, with role-play data broadened across languages and character configurations and filtered against dimensions like instruction following, creativity, logical coherence and long-dialogue consistency using both automatic and human review. Reasoning data is deepened with verifiable, synthesised problems for logical reasoning specifically. Coding & Agent data is the category expanded most aggressively relative to the prior generation." },
      { label: "RL + distillation", tokens: null, detail: "Separate Reasoning RL, Agentic RL and General RL stages, then On-Policy Cross-Stage Distillation to fold them back together. Runs on a rebuilt asynchronous RL stack layered on the 'slime' framework that decouples generation from training to cut rollout tail latency. Total budget across all stages is 28.5T tokens for the base model." },
    ],
    note: "744B-A40B, the largest active-parameter count among single-GPU-deployable open MoEs. MIT licensed. Competitive on hard reasoning and coding benchmarks." },
  { name: "Command A", provider: "Cohere", released: "2025/03", type: "Mid", arch: "Dense", params: "111B", active: "111B",
    attn: "Grouped-query attention", modality: "Text", context: 256000, maxOut: 32000, license: "CC-BY-NC", open: true, intel: 7, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null,
    training: [
      { label: "Pre-training", tokens: null, detail: "Standard pre-training stage; Cohere names it but discloses no corpus size or token budget for Command A." },
      { label: "SFT", tokens: null, detail: "Supervised fine-tuning applied after pre-training, per the model card. Dataset size not disclosed." },
      { label: "Preference training", tokens: null, detail: "Final alignment stage using preference training rather than a named RLHF variant, targeting helpfulness and safety. Cohere's tech report (arXiv 2504.00698) covers the method; the model card itself gives no quantitative detail." },
    ],
    note: "One of the larger dense (non-MoE) models still shipping; all 111B params fire every token. Tuned for RAG and grounded generation with citations. Non-commercial license." },
  { name: "Nemotron 3 Ultra", provider: "NVIDIA", released: "2026/06", type: "Frontier", arch: "Sparse MoE", params: "550B", active: "55B",
    attn: "Mamba-2 SSM + GQA attn", modality: "Text", context: 262144, maxOut: 32000, license: "NVIDIA Nemotron Open Model License", open: true, intel: 23, intelVersion: "4.3", codingAgent: null, codingAgentVia: null, agentic: 27, training: [{ label: "Pre-training P1", tokens: "15T", detail: "Diversity-focused mixture (web, code, math, multilingual); NVFP4 training, LatentMoE, multi-token prediction." }, { label: "Pre-training P2", tokens: "5T", detail: "Quality-focused high-fidelity data after ~75% of pretraining (20T total text tokens)." }, { label: "Context extension", tokens: null, detail: "Extends context to 1M tokens via continued pretraining." }, { label: "SFT + RL + MOPD", tokens: null, detail: "Supervised fine-tuning, multi-environment RLVR, and Multi-teacher On-Policy Distillation." }],
    note: "Hybrid latent Mamba-Transformer MoE: 550B total, 55B active. Interleaves Mamba-2 state-space layers (recurrent state scales linearly with sequence length, not quadratically) with sparse MoE and a few grouped-query attention layers. The SSM layers slash KV-cache cost on long reasoning chains. 1M context via NVFP4 on Blackwell (262K in BF16). Trained in 4-bit NVFP4. NVIDIA's strongest US open-weight model; full open release of weights, data, and recipes." },
  { name: "Nemotron 3.5 Super VL", provider: "NVIDIA", released: "2026/10", type: "Mid", arch: "Sparse MoE", params: "120B", active: "12B",
    attn: "Mamba-2 SSM + GQA attn", modality: "Text + image + video", context: 1048576, maxOut: null, license: "OpenMDW-1.1", open: true, intel: 13, intelVersion: "5.1", codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Initialisation", tokens: null, detail: "The language backbone starts from Nemotron 3 Super Base, so the base model's own pretraining belongs to that row and is not counted here." },
      { label: "MTP head", tokens: "100B", detail: "A shared multi-token-prediction head is trained for 100B tokens with the backbone frozen." },
      { label: "Distillation", tokens: "1T", detail: "1T tokens of distillation from Nemotron 3 Ultra Base." },
      { label: "Indic continued pre-training", tokens: "100B", detail: "100B tokens of continued pre-training on Indic-language data." },
      { label: "Context extension", tokens: "35B", detail: "A 35B-token stage extending the window to 1M." },
      { label: "Software-engineering mid-training", tokens: "67B", detail: "67B tokens of software-engineering data at 256K context." },
      { label: "Long-context recovery", tokens: "9B", detail: "A final 9B-token stage to recover long-context quality." },
      { label: "SFT", tokens: null, detail: "Two stages of supervised fine-tuning that train the language and vision components jointly on vision, reasoning, code, tool, chat, safety and long-context data, packed to 524,288-token sequences. No token count is given." },
    ],
    note: "NVIDIA's vision-language successor to Nemotron 3 Super: the same 120B total and 12B active hybrid of Mamba-2, mixture-of-experts and attention layers, with 512 routed experts per MoE layer, a C-RADIO vision encoder and a shared multi-token-prediction head. It is built on the earlier model rather than trained from scratch: the backbone is initialised from Nemotron 3 Super Base and then trained further, and the card lists each later stage with its token count, which is what the pipeline below records. Those stages add up to about 1.3T tokens on top of the base model, which is not counted here. Input covers text, images and video. Reasoning is configurable as off, on at medium, or on. The window is up to 1M tokens. Weights are under OpenMDW-1.1. Artificial Analysis rates it 13 on Index v5.1." },
  { name: "Nemotron 3 Super", provider: "NVIDIA", released: "2026/03", type: "Mid", arch: "Sparse MoE", params: "120B", active: "12B",
    attn: "Mamba-2 SSM + GQA attn", modality: "Text", context: 1000000, maxOut: 32000, license: "NVIDIA Nemotron Open Model License", open: true, intel: 26, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 9, training: [{ label: "Pre-training", tokens: "25T", detail: "Two-phase diversity\u2192quality curriculum, NVFP4 + LatentMoE + MTP (same family recipe as Nano/Ultra)." }, { label: "Context extension", tokens: null, detail: "Continued pretraining to native 1M context." }, { label: "SFT + RL + MOPD", tokens: null, detail: "SFT, RL across interactive environments, and multi-teacher on-policy distillation." }],
    note: "Same hybrid LatentMoE design as Ultra at single-H100 scale: 120B total, 12B active, native 1M context in BF16 with multi-token prediction. RULER-100 retrieval of ~91.75 at full length. The SSM/attention/MoE mix is the structural break from the all-transformer field." },

  // ---- Small language models (SLMs) ----
  { name: "Muse Glimmer 1.5", provider: "Meta", released: "2026/12", type: "SLM", arch: "Dense", params: "29.6B", active: "29.6B",
    attn: "Sliding-window + global", modality: "Text + image + video", context: 1048576, maxOut: null, license: "Apache 2.0", open: true, intel: 31, intelVersion: "5.1", codingAgent: 36, codingAgentVia: "Muse Code", codingAgentVersion: "2.1", agentic: null, vision: 80, training: null,
    note: "Published 10 December 2026 under Apache 2.0. Meta's card says it is built on Muse Glimmer 1.0's architecture, and the config.json agrees: it differs from 1.0's only in the context limit, raised from 131K to 1,048,576 tokens by extended-context training, and in two video settings on the vision encoder. 52 layers repeat three sliding-window layers (2,048 tokens) to one global, with gated attention and 32 query heads sharing 2 KV heads; only the sliding layers carry RoPE, so the 13 global layers use no positional encoding. The 29.6B total includes a 1.8B perception encoder. Video input is new to the card. Weights ship as BF16, NVFP4, INT4, GGUF and ExecuTorch builds, the quantised ones trained by distillation and paired with a 2.8B speculative drafter. Artificial Analysis rates it 31 on Index v5.1, 80 on MMMU-Pro and 36 on the Coding Agent Index v2.1 under Muse Code." },
  { name: "Muse Glimmer", provider: "Meta", released: "2026/08", type: "SLM", arch: "Dense", params: "30B", active: "30B",
    attn: "Sliding-window + global", modality: "Text + image", context: 131072, maxOut: null, license: "Apache 2.0", open: true, intel: 6, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: 23, vision: 74, training: null,
    note: "Meta's return to open weights, 10 August 2026, and the first Muse model with a licence that permits anything: Apache 2.0, after three closed Muse Spark releases. Built to run locally rather than to top a leaderboard — a dense 30B including its vision tower, quantised to roughly 4 bits so the language model, the KV cache, the perception encoder and a speculative drafter all fit inside a 24GB card. Attention repeats three sliding-window layers to one global, at a 2,048-token window. Weights ship in several formats from the same repository: BF16 for research, GGUF for llama.cpp, and ExecuTorch builds for on-device use. Not yet rated by Artificial Analysis. The layer and head figures widely reported for it are not recorded here, because no one has read them off the config.json for this atlas yet." },
  { name: "Gemma 4 (31B)", provider: "Google", released: "2026/04", type: "SLM", arch: "Dense", params: "30.7B", active: "30.7B",
    attn: "Sliding-window + global", modality: "Text + image + video", context: 256000, maxOut: 8192, license: "Apache 2.0", open: true, intel: 30, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 14, training: [{ label: "Pre-training", tokens: null, detail: "Gemma 4's own token budget isn't published. For reference, Gemma 3's report used 14T tokens for the 27B model on a knowledge-distillation recipe." }, { label: "Post-training", tokens: null, detail: "Distillation + instruction tuning + RLHF; function calling and JSON output built in." }],
    note: "The only fully dense Gemma 4 variant, all 30.7B params active. Hybrid attention alternates local sliding-window with periodic global layers (final layer always global). Native multimodal, Apache 2.0. Runs on a single GPU." },
  { name: "Gemma 4 E4B", provider: "Google", released: "2026/04", type: "SLM", arch: "Dense", params: "8B (4.5B eff.)", active: "8B (4.5B eff.)",
    attn: "Sliding-window + global", modality: "Text + image + video + audio", context: 128000, maxOut: 8192, license: "Apache 2.0", open: true, intel: 12, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: null, detail: "Distillation-based pretraining at edge scale (token budget not separately published)." }, { label: "Post-training", tokens: null, detail: "Instruction tuning + RLHF; adds audio input." }],
    note: "Gemma 4's phone-scale edge variant, and a DENSE model \u2014 not MoE. 8B parameters, but per-layer embeddings add small layer-specific token vectors without scaling the compute path, so its effective footprint is ~4.5B. 42-layer stack, 2 KV heads, 5:1 sliding-window/global attention with unified K/V and p-RoPE on global layers. Adds native audio input. (The 25.2B/3.8B MoE figures often attributed to E4B actually belong to the separate Gemma 4 26B-A4B variant.)" },
  { name: "Gemma 3 4B", provider: "Google", released: "2025/03", type: "SLM", arch: "Dense", params: "4B", active: "4B",
    attn: "Sliding-window + global", modality: "Text + image", context: 128000, maxOut: 8192, license: "Gemma", open: true, intel: 1, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: "4T", detail: "Knowledge-distillation pretraining (Gemma 3 report: 4T tokens for the 4B model)." }, { label: "Post-training", tokens: null, detail: "Distillation, SFT, and RLHF." }],
    note: "Prior-gen dense edge model, ~4.2GB RAM at quantized precision, best fit for memory-constrained devices. Hybrid local/global attention like the rest of the Gemma line." },
  { name: "Needle 2", provider: "Cactus Compute", released: "2026/07", type: "SLM", arch: "Dense", params: "45M", active: "45M",
    attn: "Grouped-query attention", modality: "Text", context: 2048, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "Not a general language model, and the config says so: the architecture class is NeedleForToolCalling and the model is built for tool calls, device control and structured extraction rather than knowledge. That is the point of it \u2014 45M parameters, a 2,048-token window and an 8,192-token vocabulary, shipped as a single 14MB binary that runs a session in 28MB of RAM with no runtime and no downloads. Weights are quantised to about 2.2 effective bits by the lab's own scheme, so the 45M figure and the file size are not related the way they would be for a bf16 model. Cactus reports 500 tokens/sec on a Raspberry Pi 5 and enough headroom to run on an ESP32 microcontroller, and benchmarks it against FunctionGemma 270M and LFM2.5 230M at five to seventy times smaller. Attention is grouped-query with a 256-token sliding window on a 2,048 window \u2014 recorded in the spec panel rather than the column, since the window is the deployment constraint rather than the mechanism." },
  { name: "FunctionGemma 270M", provider: "Google", released: "2026/04", type: "SLM", arch: "Dense", params: "0.27B", active: "0.27B",
    attn: "Sliding-window + global", modality: "Text", context: 32000, maxOut: 4096, license: "Gemma", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: null, detail: "Small-scale distillation pretraining (budget not published)." }, { label: "Task fine-tuning", tokens: null, detail: "Specialized for function calling." }],
    note: "Purpose-built for function calling on IoT/edge hardware. Smallest model here; dense, text-only, narrow capability by design." },
  { name: "Phi-4-mini", provider: "Microsoft", released: "2025/02", type: "SLM", arch: "Dense", params: "3.8B", active: "3.8B",
    attn: "Grouped-query attention", modality: "Text", context: 128000, maxOut: 16000, license: "MIT", open: true, intel: 6, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: null, detail: "Phi-4-mini's own token count isn't published. Its report centers on the Mixture-of-LoRAs design; the related Phi-4 (14B) model used ~10T tokens. Recipe emphasizes synthetic, reasoning-dense data over raw scale." }, { label: "Distill pre-training", tokens: null, detail: "Distillation stage that sharply lifts reasoning (per the Phi-4-mini report's ablations)." }, { label: "Post-training", tokens: null, detail: "Distill fine-tuning then roll-out DPO for the reasoning-enhanced model." }],
    note: "Dense reasoning-focused SLM trained heavily on synthetic, reasoning-dense data, the Phi line's signature recipe (data quality over scale). Format-sensitive: best with its chat/function-call templates. Runs on CPU." },
  { name: "Fara 1.5 27B", provider: "Microsoft", released: "2026/05", type: "SLM", arch: "Dense", params: "27B", active: "27B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image", context: 262144, maxOut: null, license: "MIT", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Supervised fine-tuning", tokens: null, detail: "Supervised fine-tuning of Qwen3.5-27B on trajectories from FaraGen1.5, Microsoft's own pipeline: it invents web tasks, runs them to completion, and verifies the result before the trajectory is allowed into training. Microsoft reports 64 NVIDIA B200s for six days over a January-April 2026 training period, and publishes no token count." }],
    note: "A computer-use agent that drives a browser from screenshots alone — no DOM, no accessibility tree — and emits clicks, typing and scrolls as tool calls carrying pixel coordinates. Only the fine-tune is Microsoft's: the architecture underneath is Qwen3.5-27B, 64 layers in a 3:1 hybrid of linear attention and gated full attention, with a vision tower in front. Trained to stop and hand the task back before payments, sign-ins, submissions and anything else it cannot undo. The model card gives a release date of 21 May 2026 while the weights repository was created on 17 July 2026." },
  { name: "Fara 1.5 4B", provider: "Microsoft", released: "2026/05", type: "SLM", arch: "Dense", params: "4B", active: "4B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image", context: 262144, maxOut: null, license: "MIT", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Supervised fine-tuning", tokens: null, detail: "Same FaraGen1.5 trajectory data as the 27B, fine-tuned onto Qwen3.5-4B instead. Microsoft reports 32 NVIDIA B200s for two days; no token count is published." }],
    note: "The small Fara, for running the agent loop on one accelerator with the screenshot history still resident. Same vision-only perception and same coordinate-grounded actions as the 27B, at 32 layers instead of 64. Microsoft asks that both be run inside its MagenticLite harness, which sandboxes the browser and holds the allow-list — an unusual thing for a model card to insist on, and a reasonable one for a model whose output is clicks." },
  { name: "Qwen3.5 (9B)", provider: "Alibaba", released: "2026/02", type: "SLM", arch: "Dense", params: "9B", active: "9B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image + video", context: 262144, maxOut: 16000, license: "Apache 2.0", open: true, intel: 22, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 7, training: [{ label: "Pre-training", tokens: null, detail: "Alibaba published no Qwen3.5 technical report. The only official source is the Qwen3.5 blog (\"Towards Native Multimodal Agents\", Feb 2026), which names the training stages but discloses no token budget for any of them — so no figure is shown here rather than borrowing the previous generation's." }, { label: "Long-context", tokens: null, detail: "Long-context training stage." }, { label: "Post-training", tokens: null, detail: "SFT + RL alignment." }],
    note: "Larger edge-tier Qwen on the Qwen3-Next lineage: 3:1 Gated DeltaNet / gated-attention hybrid (every 4th layer full attention) rather than plain GQA. Inherits the family's wide multilingual vocabulary. Strong coding scores for its class." },
  { name: "Qwen3.5 (0.8B)", provider: "Alibaba", released: "2026/02", type: "SLM", arch: "Dense", params: "0.8B", active: "0.8B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image + video", context: 262144, maxOut: 8192, license: "Apache 2.0", open: true, intel: 5, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: null, detail: "Alibaba published no Qwen3.5 technical report. The only official source is the Qwen3.5 blog (\"Towards Native Multimodal Agents\", Feb 2026), which names the training stages but discloses no token budget for any of them — so no figure is shown here rather than borrowing the previous generation's." }, { label: "Post-training", tokens: null, detail: "SFT + RL; thinking/non-thinking modes." }],
    note: "Smallest Qwen3.5 for sub-4GB devices. Its model card spells out the block structure explicitly: 6 × (3 × Gated DeltaNet→FFN, 1 × gated attention→FFN) — the same hybrid as the rest of the family, not a plain dense GQA model." },
  { name: "Qwen3.8 (27B)", provider: "Alibaba", released: "2026/08", type: "SLM", arch: "Dense", params: "27B", active: "27B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image + video", context: 262144, maxOut: null, license: "Apache 2.0", open: true, intel: 20, intelVersion: "5.0", codingAgent: null, codingAgentVia: null, agentic: 51, vision: 76, training: [{ label: "Pre-training", tokens: null, detail: "Pre-training and post-training are named as the two stages with no token budget for either. 64 layers as 16 repeats of three Gated DeltaNet blocks to one gated-attention block, trained with multi-token prediction." }, { label: "Post-training", tokens: null, detail: "Thinking on by default and disableable per request, with reasoning depth set by reasoning_effort and reasoning context preserved across turns." }],
    note: "The dense 27B of the Qwen3.8 generation, published 5 August 2026 three days before the 2.4T. Same layer shape as the Qwen3.6 and 3.5 27Bs before it — 64 layers, 5,120 wide, a 3:1 linear-to-full attention ratio — so what moved is the training rather than the architecture. Ships with a vision encoder for images and hour-scale video, and under Apache 2.0, which the 2.4T sibling is not. Artificial Analysis has since rated it at 20 for intelligence under Index v5.0, where the 2.4T has no figure yet, and at 51 for agentic on the older basis; the rated row is the xhigh reasoning-effort variant, which is the setting recorded here. No coding-agent score has been published, so that column stays blank." },
  { name: "Qwen3.6 (27B)", provider: "Alibaba", released: "2026/04", type: "SLM", arch: "Dense", params: "27B", active: "27B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image + video", context: 262144, maxOut: 65536, license: "Apache 2.0", open: true, intel: 38, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 28, training: [{ label: "Pre-training", tokens: null, detail: "Qwen3.6 dense generation; token count unpublished. 64-layer hybrid: 16 repeats of (3x Gated DeltaNet→FFN, 1x gated attention→FFN), trained with multi-token prediction." }, { label: "Long-context", tokens: null, detail: "262K native, extensible to ~1M via YaRN." }, { label: "Post-training", tokens: null, detail: "SFT + RL; adds Thinking Preservation that carries reasoning context across turns." }],
    note: "First dense open model in the Qwen3.6 family. At 27.8B it edges past the 397B-A17B Qwen3.5 MoE on coding benchmarks (SWE-bench Verified ~77.2) while fitting in ~17GB at Q4. Gated DeltaNet hybrid attention; runs on a single GPU." },
  { name: "Qwen3.6 35B-A3B", provider: "Alibaba", released: "2026/04", type: "SLM", arch: "Sparse MoE", params: "35B", active: "3B",
    attn: "Gated DeltaNet + gated attn", modality: "Text + image + video", context: 262144, maxOut: 32000, license: "Apache 2.0", open: true, intel: 32, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 22, training: [{ label: "Pre-training", tokens: null, detail: "Qwen3.6 generation MoE; token budget unpublished. Hybrid Gated DeltaNet attention with sparse MoE FFN layers." }, { label: "Post-training", tokens: null, detail: "SFT + RL alignment; thinking/non-thinking modes." }],
    note: "First open-weight Qwen3.6 release: 35B total, only 3B active per token, so it runs on a laptop (~21GB quantized) while scoring ~73.4 on SWE-bench Verified. The MoE counterpart to the dense 27B." },
  { name: "Llama 3.2 3B", provider: "Meta", released: "2024/09", type: "SLM", arch: "Dense", params: "3B", active: "3B",
    attn: "Grouped-query attention", modality: "Text", context: 128000, maxOut: 8192, license: "Llama 3.2 Community", open: true, intel: 4, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: "Up to 9T", detail: "Distilled/pruned from larger Llama 3.1 models using their token corpus; logits-based distillation." }, { label: "Post-training", tokens: null, detail: "SFT + DPO alignment." }],
    note: "Dense mobile/edge model. Predates the Llama 4 MoE shift, so unlike Scout every parameter is active. Strong math for its size." },
  { name: "Llama 3.2 1B", provider: "Meta", released: "2024/09", type: "SLM", arch: "Dense", params: "1B", active: "1B",
    attn: "Grouped-query attention", modality: "Text", context: 128000, maxOut: 8192, license: "Llama 3.2 Community", open: true, intel: 1, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: "Up to 9T", detail: "Pruned + distilled from Llama 3.1 8B/larger teachers." }, { label: "Post-training", tokens: null, detail: "SFT + DPO alignment." }],
    note: "Smallest Llama, built for phones. Dense, text-only; 128K context is generous for the size." },
  { name: "Mistral Small 4", provider: "Mistral", released: "2026/03", type: "SLM", arch: "Sparse MoE", params: "119B", active: "6.63B",
    attn: "MLA (Multi-head Latent Attn)", modality: "Text + image", context: 256000, maxOut: 16000, license: "Apache 2.0", open: true, intel: 20, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 5, training: null,
    note: "Sits oddly across the SLM/large line: 119B total but only 6.5B active, so its inference compute is SLM-class while weights are large. Apache 2.0. Shows how 'small' increasingly means active-params, not total." },
  { name: "Leanstral 1.5", provider: "Mistral", released: "2026/07", type: "SLM", arch: "Sparse MoE", params: "119B", active: "6.5B",
    attn: "MLA (Multi-head Latent Attn)", modality: "Text + image", context: 256000, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: null,
    note: "A proof-assistant specialist: Mistral built it to write Lean 4, where what the model produces is checked mechanically rather than eyeballed, so the reward signal is unusually honest. Published as an update to the earlier Leanstral rather than a new design, and it carries the Mistral Small 4 shape unchanged — 36 layers, 128 experts firing 4 per token plus one shared, MLA splitting each head into 64 rotated and 64 unrotated dimensions. Weights ship quantised to FP8. Mistral publishes no training pipeline for it, so none is shown here. Architecture is read from params.json; this repository has no config.json." },
  { name: "SmolLM3-3B", provider: "Hugging Face", released: "2025/06", type: "SLM", arch: "Dense", params: "3B", active: "3B",
    attn: "GQA + periodic NoPE", modality: "Text", context: 131072, maxOut: 8192, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: [{ label: "Pre-training", tokens: "8T", detail: "Stage 1 pretraining; NoPE + intra-document masking chosen up front for long context." }, { label: "Mid-training", tokens: "3.2T", detail: "Stages 2-3 + long-context training (higher-quality and longer-sequence data)." }, { label: "Post-training", tokens: "37.5B", detail: "SFT + alignment on combined post-training datasets; fully open blueprint." }],
    note: "Fully open instruct + reasoning model with a published end-to-end training blueprint (architecture, data mix, post-training). At 3B it beats Llama 3.2 3B and Qwen2.5 3B on many benchmarks." },
  { name: "MiniCPM5-15B-A2.5B", provider: "OpenBMB", released: "2026/11", type: "SLM", arch: "Sparse MoE", params: "15B", active: "2.5B",
    attn: "Grouped-query attention", modality: "Text", context: 524288, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: null, detail: "A stable phase followed by a decay phase. No token count is given. Parts of the corpus are published as datasets: Ultra-FineWeb, Ultra-FineWeb-L3, UltraX, UltraData-Code and UltraData-Math." },
      { label: "Mid-training", tokens: null, detail: "Shifts the data toward the target capabilities before post-training. No token count." },
      { label: "Post-training", tokens: null, detail: "SFT, then reinforcement learning over millions of synthesised environments with OpenBMB's JustRL-II, run separately to produce 22 specialist teachers for agentic work, maths, code, writing and other domains. Multi-teacher on-policy distillation then merges the 22 into the released model, using reverse KL against each teacher's full vocabulary distribution as the advantage. Some SFT data is published." },
    ],
    note: "OpenBMB's on-device model, published 18 November 2026 with 2B and 1B siblings, and with its base, mid-training and SFT checkpoints released alongside the final one, so each training stage can be inspected separately. 28 layers, the first dense and the rest MoE with 160 routed experts, 16 active per token, plus one shared; attention is gated GQA with 32 query heads sharing 2 KV heads. The window is 524,288 tokens. OpenBMB trained the router to predict which experts the next layers will need, so a phone can fetch them from storage ahead of time; it reports about 30 tokens/s in roughly 3 GB of memory on a recent iPhone. It says the model scores 11 on the Artificial Analysis Intelligence Index, but AA's own page carries no figure for it, so the column is blank." },
  { name: "Flint 1.1", provider: "Recursive", released: "2026/12", type: "SLM", arch: "Sparse MoE", params: "39.8B", active: "2.5B",
    attn: "Sliding-window + global", modality: "Text", context: 262144, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "Recursive's coding-agent model, published 2 December 2026 as an update to Flint. 49 layers: two dense, then 47 MoE layers with 256 routed experts, 6 selected per token, plus a shared expert. Attention is 35 sliding-window layers with a 513-token window to 14 full-attention layers, which mostly fall one in four. Only the sliding layers use RoPE; the full layers carry no position encoding. Every head also has a learned attention sink. 32 query heads share 4 KV heads. Recursive's 2.5B active figure includes the output head; without it the active body is about 2.2B. The card claims fewer tool-call errors across six coding harnesses than Flint, and a smaller accuracy drop under 4-bit quantisation, but gives no training disclosure. Artificial Analysis has not rated it." },
  { name: "Relic-Y2K-20B", provider: "General Reasoning", released: "2026/12", type: "SLM", arch: "Dense", params: "20B", active: "20B",
    attn: "Sliding-window + global", modality: "Text", context: 131072, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: "1T", detail: "From scratch, only on text written before 1 January 2000, repetitions included: public-domain books, early web pages, government documents, scientific literature and source code. Later material is sampled more heavily. Each document is dated from source records, screened by a classifier trained to spot post-1999 text and a list of terms coined after 2000, and spot-checked by hand.",
        curriculum: "Sources are named but no shares are given, apart from the stated over-weighting of the late 1990s." },
      { label: "Mid-training", tokens: "28.2B", detail: "6.2B tokens of agent traces, 7.6B replayed from pre-training, and the rest new pre-2000 text, with context extended to 131K. The traces were produced by modern models solving pre-2000 maths and coding tasks in sandboxes set up as in 1999, then filtered for anything anachronistic." },
      { label: "Post-training", tokens: null, detail: "RL across 74 environments, including year-filtered maths, code ported to Perl 5.005, C and Pascal, agent tasks on an archive of the 1999 web, and in-character conversation. Rewards come from unit tests, rubrics and an AI judge." },
    ],
    note: "A model whose knowledge stops on 31 December 1999, published 17 December 2026 as the first open release in General Reasoning's Relic series. The point is to make predictions checkable: a forecast made by a model that has never seen the 21st century can be scored against what actually happened. The architecture is conventional: 50 dense layers in which every fifth attends globally and the other four use a 1,024-token sliding window, GQA with 64 query heads to 8 KV heads and QK-norm, RoPE \u03b8 of 1M on global layers and 10K on sliding ones. The config.json reuses the Qwen3 model type, but the weights are trained from scratch. Artificial Analysis has not rated it." },
  { name: "edama-petit 0.1 (preview)", provider: "Third Intelligence", released: "2026/12", type: "SLM", arch: "Sparse MoE", params: "31.2B", active: "3.2B",
    attn: "Mamba-2 SSM + GQA attn", modality: "Text", context: 262144, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "Pre-training", tokens: null, detail: "From scratch, mainly on public Japanese and English corpora chosen to comply with Japanese law. No token count." },
      { label: "Post-training", tokens: null, detail: "SFT and RL. No budget given." },
    ],
    note: "A research preview from Third Intelligence, a small Japanese team, published 14 December 2026, and labelled not for production use. It is trained from scratch but deliberately reuses NVIDIA's Nemotron 3 Nano architecture rather than designing its own: 52 layers, 23 Mamba-2, 23 MoE and 6 attention, with 128 routed experts plus one shared and 6 active per token. The tokenizer is adapted from CyberAgent's CALM3-22B, at 65,280 tokens, about half Nemotron's vocabulary, which is why the total is 31.2B rather than 30B. The config allows 262,144 tokens, but the team has only tested up to about 64K and does not support longer contexts in this preview. It also warns that on hard problems the model can keep reasoning without ending, and recommends cutting thinking off at 32,768 tokens. Artificial Analysis has not rated it." },
  { name: "Granite SWASH 2B", provider: "IBM", released: "2026/07", type: "SLM", arch: "Dense", params: "2.14B", active: "2.14B",
    attn: "Sliding-window + attention sinks", modality: "Text", context: 8192, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: null,
    note: "IBM published this as an experiment rather than a product: a base model with no safety alignment, released to show what the next Granite series is being built out of. Seven of its 24 layers see the whole sequence and the other 17 look back only 128 tokens. Every head also learns a sink — a parameter compared against the log-sum-exp of that head's own scores, scaling the head's output down when nothing in range was worth reading. The training mix is described only as open source and proprietary data, with no stages or token counts, so none are shown. The 8,192-token window is small for 2026, which is rather the point of a study model." },
  { name: "Granite SWASH 3B-A600M", provider: "IBM", released: "2026/07", type: "SLM", arch: "Sparse MoE", params: "3.02B", active: "0.6B",
    attn: "Sliding-window + attention sinks", modality: "Text", context: 8192, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, training: null,
    note: "The sparse half of the same experiment: 28 layers, 48 experts with 4 firing per token plus a shared one, so 3B of weights run at 0.6B of compute. Same sliding-window-plus-sinks attention as the dense 2B and the same 128-token window, which makes the pair a controlled comparison of dense against sparse at fixed attention design — the reason to publish both. Experts are narrow at 512 dimensions against a 1,280-wide shared expert. Base model, no alignment, no published training breakdown." },
  { name: "Tiny Aya", provider: "Cohere", released: "2026/02", type: "SLM", arch: "Dense", params: "3.35B", active: "3.35B",
    attn: "Sliding-window + global", modality: "Text", context: 8192, maxOut: 4096, license: "CC-BY-NC", open: true, intel: 1, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null, training: null,
    note: "Multilingual-first small model covering 70+ languages at 3.35B. Dense, non-commercial license." },
  { name: "Nemotron-Labs Cascade-3", provider: "NVIDIA", released: "2026/12", type: "SLM", arch: "Sparse MoE", params: "30B", active: "3B",
    attn: "Mamba-2 SSM + GQA attn", modality: "Text", context: 1048576, maxOut: null, license: "OpenMDW 1.1", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null, training: null,
    note: "A post-training release from NVIDIA's research arm, published 18 December 2026, and the third in its Cascade series. The architecture and pre-training are Nemotron 3 Nano's: it is post-trained from the Nemotron-3-Nano-30B-A3B base checkpoint, and the config.json has the same 52-layer pattern of Mamba-2, MoE and six GQA attention layers, so every architecture field here comes from that row. What is new is the post-training, aimed at agentic coding: NVIDIA says it built nearly a million environments and tasks across software engineering, terminal use, front-end code, security and 3D work, then trained with its Cascade RL method followed by multi-domain on-policy distillation. No token budget is given. Released under the OpenMDW 1.1 licence rather than Nemotron 3 Nano's own. Artificial Analysis has not rated it." },
  { name: "Nanbeige4.3-3B", provider: "Nanbeige", released: "2026/12", type: "SLM", arch: "Dense", params: "4.2B", active: "4.2B",
    attn: "Grouped-query attention", modality: "Text", context: 524288, maxOut: null, license: "Apache 2.0", open: true, intel: null, codingAgent: null, codingAgentVia: null, agentic: null, vision: null,
    training: [
      { label: "SFT", tokens: null, detail: "Continued from Nanbeige4.2-3B, the lab's own earlier model. No budget given." },
      { label: "On-policy distillation", tokens: null, detail: "Placed between SFT and RL. Teacher is Nanbeige4.3-33B, which is not public. Multi-turn agent trajectories are cut at each assistant turn, and a judge keeps the turns where the teacher does well and the 3B model does badly. The student then learns from token-level reverse KL against the teacher, weighted by how its reply compares with the teacher's." },
      { label: "RL", tokens: null, detail: "Follows distillation. No budget or environment count given." },
    ],
    note: "A looped transformer at small scale, published 8 December 2026: its config.json stores 22 layers and runs them twice per forward pass, so the model computes like a 44-layer network while storing the weights of a 22-layer one. Nanbeige describes it as 3B parameters excluding embeddings; the checkpoint totals 4.2B with a 166,144-token vocabulary, which is the figure recorded here. Attention is GQA, 48 query heads to 8 KV heads, with RoPE \u03b8 of 120M for a 524,288-token window. It is aimed at local agent use, coding and office work, and ships with a thinking mode that can be turned off. Artificial Analysis has not rated it." },
  { name: "Nemotron 3 Nano", provider: "NVIDIA", released: "2025/12", type: "SLM", arch: "Sparse MoE", params: "30B", active: "3B",
    attn: "Mamba-2 SSM + GQA attn", modality: "Text", context: 1000000, maxOut: 16000, license: "NVIDIA Nemotron Open Model License", open: true, intel: 15, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: 2, training: [{ label: "Pre-training P1", tokens: "23.5T", detail: "Diverse web/code/math/multilingual + synthetic; aux-loss-free MoE load balancing." }, { label: "Pre-training P2", tokens: "1.5T", detail: "High-quality curated sources (e.g. Wikipedia) to refine accuracy (25T total)." }, { label: "Long-context CPT", tokens: null, detail: "Continued pretraining at 512K sequence (mixed 4K/512K) to reach the 1M window." }, { label: "SFT + RL", tokens: null, detail: "Stage 1 SFT then Stage 2 RL; 13M-sample post-training corpus, GenRM-based RLHF." }],
    note: "Scaled-down hybrid: 52 layers = 23 Mamba-2 + 23 MoE (128 routed + 1 shared, 6 active) + 6 GQA attention layers. 30B total, 3.5B active, with a configurable thinking budget. Remarkably, it keeps a 1M-token window at SLM scale thanks to the linear-cost SSM layers (default capped at 262K to avoid OOM). 4-bit fits in ~3GB RAM." },
  { name: "Qwen3 235B-A22B", provider: "Alibaba", released: "2025/04", type: "Frontier", arch: "Sparse MoE", params: "235B", active: "22B",
    attn: "Grouped-query attention", modality: "Text", context: 131072, maxOut: null, license: "Apache 2.0", open: true, intel: 13, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null,
    training: [
      { label: "Pre-training S1", tokens: ">30T", detail: "General stage. All Qwen3 models train on over 30T tokens at a 4,096-token sequence length, building language proficiency and world knowledge across 119 languages and dialects — up from 29 in Qwen2.5.",
        curriculum: "The full 36T-token corpus spans coding, STEM, reasoning, books, multilingual text and synthetic data. Two pipelines expand it beyond what was scraped: Qwen2.5-VL performs text recognition over a large volume of PDF-like documents and Qwen2.5 then refines the output, yielding trillions of extra high-quality tokens; separately Qwen2.5, Qwen2.5-Math and Qwen2.5-Coder synthesise trillions more across textbooks, QA, instructions and code snippets covering dozens of domains. A multilingual annotation system then labels over 30T tokens along dimensions including educational value, field, domain and safety, so the mixture can be filtered and combined at instance level rather than by coarse source weighting." },
      { label: "Pre-training S2", tokens: "~5T", detail: "Reasoning stage. The corpus is re-weighted toward STEM, coding, reasoning and synthetic data, and the model trains on roughly 5T higher-quality tokens, still at 4,096 sequence length, with the learning-rate decay accelerated." },
      { label: "Long-context", tokens: null, detail: "Final pre-training stage, run on hundreds of billions of tokens at a 32,768 sequence length. The corpus is deliberately skewed long: 75% of text runs 16,384–32,768 tokens and 25% runs 4,096–16,384. RoPE base frequency is raised from 10,000 to 1,000,000 via ABF, and YARN plus Dual Chunk Attention give a four-fold sequence-length increase at inference time." },
      { label: "Post-training", tokens: null, detail: "Flagship models run a four-stage pipeline: Long-CoT Cold Start, then Reasoning RL, then Thinking Mode Fusion, then General RL. The first two build the thinking ability; the last two fold non-thinking behaviour back in, so one model serves both modes and the user can cap reasoning with a thinking budget. Lightweight models skip this entirely and instead take Strong-to-Weak Distillation from the flagships — distilling teacher output logits, which the report found gave both higher Pass@1 and better exploration than running the four stages per model." },
    ],
    note: "The 2025 flagship that established the modern Qwen line: 235B total, 22B active over 94 layers, 128 experts with 8 routed per token and — unlike Qwen2.5-MoE — no shared expert, balanced by a global-batch load-balancing loss. Attention is plain GQA (64 query / 4 KV heads) with QK-Norm and the QKV bias of Qwen2 removed. 151,669-token BBPE vocabulary. Its headline feature was merging thinking and non-thinking modes into a single checkpoint with a user-settable thinking budget, a pattern the whole industry copied. Context is 32K native, extended to 128K with YaRN." },
  { name: "Qwen3-VL 235B-A22B", provider: "Alibaba", released: "2025/09", type: "Frontier", arch: "Sparse MoE", params: "235B", active: "22B",
    attn: "Grouped-query attention", modality: "Text + image + video", context: 262144, maxOut: null, license: "Apache 2.0", open: true, intel: 21, intelVersion: "4.1", codingAgent: null, codingAgentVia: null, agentic: null,
    training: [
      { label: "S0 · VL alignment", tokens: "67B", detail: "Bridges the modality gap before any full-parameter training. Only the MLP vision–language merger is trainable; both the vision encoder and the LLM backbone stay frozen. Runs on ~67B tokens at 8,192 sequence length.",
        curriculum: "High-quality image–caption pairs, visual knowledge collections and OCR data — an alignment-first mix chosen to establish cross-modal grounding before the expensive stages unfreeze everything." },
      { label: "S1 · Multimodal pre-train", tokens: "~1T", detail: "Full-parameter multimodal pre-training: vision encoder, merger and LLM backbone all unfrozen, ~1T tokens at 8,192 sequence length." },
      { label: "S2 · Long-context", tokens: "~1T", detail: "Sequence length rises to 32,768 with all parameters still trainable, over another ~1T tokens. The mixture shifts — more text-only data to protect long-form text comprehension, and the remaining vision-language share weighted toward video and agent-oriented data." },
      { label: "S3 · Ultra-long-context", tokens: "100B", detail: "A short, expensive final stage: 100B tokens at a 262,144-token sequence length, which is what makes the native 256K interleaved window real rather than extrapolated. The model holds 100% accuracy on video up to 30 minutes (~256K tokens) and still degrades gracefully out to ~1M." },
      { label: "Post-training", tokens: null, detail: "Three stages. SFT first, itself in two phases — 32K context, then extended to 256K focused on long-document and long-video data — with the data split into standard formats for non-thinking models and Chain-of-Thought formats for thinking ones. Then Strong-to-Weak Distillation, notably performed on text-only data against the LLM backbone, which the report says lifted reasoning on multimodal tasks as well as text ones. Finally RL, split into Reasoning RL and General RL." },
    ],
    note: "The vision-language flagship of the Qwen3 generation, sharing the 235B-A22B MoE backbone with the text model. Three modules: a Qwen3-ViT vision encoder continued from SigLIP-2 with dynamic-resolution training, an MLP merger, and the Qwen3 LLM. Three architectural changes carry it: an enhanced interleaved-MRoPE for spatial–temporal modelling across images and video, DeepStack integration that feeds multi-level ViT features into the LLM for tighter alignment, and text-based time alignment. Natively handles 256K-token interleaved text/image/video context, extensible to ~1M. Also ships as dense 2B/4B/8B/32B and a 30B-A3B MoE." },
];

export const TYPE_COLORS = {
  Frontier: { fg: "var(--type-frontier-fg)", dot: "var(--type-frontier-dot)" },
  Mid: { fg: "var(--type-mid-fg)", dot: "var(--type-mid-dot)" },
  SLM: { fg: "var(--type-slm-fg)", dot: "var(--type-slm-dot)" },
};
export const ARCH_COLORS = {
  "Dense": "var(--arch-dense)",
  "Sparse MoE": "var(--arch-moe)",
  "MoE (reported)": "var(--arch-reported)",
  "Undisclosed": "var(--arch-undisclosed)",
};

// Architecture diagrams from Sebastian Raschka's LLM Architecture Gallery.
// Hot-linked, not copied: the images stay on his server and every use carries a
// visible credit linking back to the source card. Each pairing below was checked
// against the model's parameter count, and every URL was verified to resolve.
// Models with no confidently matching card are deliberately absent rather than
// guessed at - a near-miss card (e.g. Command A+ vs Command A) is not a match.
// Titles are our own model names; only the image itself comes from the gallery.
// Structured architecture specs, read from each model's own config.json on Hugging
// Face — the artefact the lab itself publishes. Kept as discrete comparable fields
// rather than prose so the comparison view can diff them, and so a later synthesis
// feature can recombine them.
//
// An earlier version of this map took its descriptions from a third-party gallery;
// it was replaced because the wording was that author's, not ours. The only outside
// inputs left in this project are the architecture images (credited, hot-linked) and
// the Artificial Analysis intelligence index.
//
// A missing field means the config does not declare it. Absence of rope_theta is NOT
// treated as proof of NoPE — that claim is only made where a technical report says so.
export const SPECS = {
  "MiniMax-M3.1-Flash": { vocab: "200,064", layers: 60, hidden: "6,144", heads: "64 Q / 4 KV (GQA 16:1)", experts: "128 routed \u00b7 4 active \u00b7 1 shared", layerMix: "MiniMax Sparse Attention on every layer", window: "\u2014", posEmb: "RoPE \u03b8=10M on 64 of 128 head dims", ffn: "3,072 per expert", activation: "swigluoai", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json (text_config)" },
  "Mistral Large 4": { vocab: "204,800", layers: 72, hidden: "6,144", heads: "64 Q / 64 KV; DSA indexer 32 heads, top-k 2,048", experts: "128 routed \u00b7 4 active \u00b7 1 shared", layerMix: "Indexed sparse attention on all 72 layers, indexer shared between layer pairs; RoPE skipped every fourth layer; first layer dense", window: "\u2014", posEmb: "RoPE \u03b8=10K + YaRN \u00d72048 over a 512 base, on 64 of 128 query/key dims; MLA latent 512", ffn: "24,576 dense \u00b7 6,144 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 64, source: "config.json (text_config)" },
  "Mistral 5 Flash": { vocab: "262,144", layers: 92, hidden: "5,632", heads: "32 Q / 1 KV on attention layers; DSA indexer 8 heads, top-k 2,048; GDP 40 heads", experts: "512 routed \u00b7 10 active \u00b7 1 shared (latent 1,536)", layerMix: "92 sublayers: 40 Gated DeltaProduct + 12 sparse attention mixers, 36 MoE + 4 dense FFN", window: "\u2014", posEmb: "None on attention layers (NoPE); indexer has no rotary dims", ffn: "22,528 dense \u00b7 7,168 per expert", activation: "squared ReLU", norm: "RMSNorm (\u03b5=1e-5)", headDim: 256, source: "params.json" },
  "Mistral 5 Nano": { vocab: "262,144", layers: 72, hidden: "3,072", heads: "16 Q / 1 KV on attention layers; DSA indexer 4 heads, top-k 2,048; GDP 24 heads", experts: "512 routed \u00b7 10 active \u00b7 1 shared (latent 768)", layerMix: "72 sublayers: 32 Gated DeltaProduct + 8 sparse attention mixers, 28 MoE + 4 dense FFN", window: "\u2014", posEmb: "None on attention layers (NoPE); indexer has no rotary dims", ffn: "12,288 dense \u00b7 4,096 per expert", activation: "squared ReLU", norm: "RMSNorm (\u03b5=1e-5)", headDim: 256, source: "params.json" },
  "Muse Spark Open": { vocab: "202,048", layers: 62, hidden: "8,192", heads: "128 Q / 16 KV (GQA 8:1)", experts: "256 routed \u00b7 8 active", layerMix: "Gated attention on every layer: output gate and output norm, QK-norm enabled", window: "\u2014", ffn: "\u2014", activation: "\u2014", norm: "\u2014", headDim: 64, source: "model card (config.json is gated)" },
  "Muse Glimmer 1.5": { vocab: "202,048", layers: 52, hidden: "6,656", heads: "32 Q / 2 KV (GQA 16:1), gated", layerMix: "3 sliding-window : 1 global, repeated (39:13)", window: "2,048", posEmb: "RoPE \u03b8=500K on sliding layers only; global layers unrotated", ffn: "19,968", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 128, source: "config.json (text_config)" },
  "Beam 1.0": { vocab: "151,936", layers: 52, hidden: "5,120", heads: "48 Q / 8 KV (GQA 6:1)", experts: "256 routed \u00b7 8 active", layerMix: "5 sliding-window : 1 full attention (43:9), last layer full; first 3 layers dense", window: "512", posEmb: "RoPE \u03b8=10K on sliding-window layers; config.json sets none for full-attention layers", ffn: "20,480 dense \u00b7 2,560 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json" },
  "DeepSeek V4.1 Flash": { vocab: "129,280", layers: 40, hidden: "5,120", heads: "64 Q / 1 KV (GQA 64:1)", experts: "384 routed · 6 active · 1 shared", layerMix: "20-layer causal encoder + 20-layer decoder; CSA2 assigns each layer Full, Reindex or Reuse mode", window: "128", posEmb: "RoPE θ=10K + yarn ×16 over a 65,536 base; 64 RoPE dims per head", ffn: "2,304 per expert", activation: "silu", norm: "RMSNorm (ε=1e-20, as published in config.json; V4 used 1e-6)", headDim: 512, source: "config.json (text_config)" },
  "MiMo-V2.6-Pro": { vocab: "152,576", layers: 70, hidden: "6,144", heads: "128 Q / 8 KV (GQA 16:1)", experts: "384 routed · 8 active · 0 shared", layerMix: "6 SWA : 1 GA across 70 layers (60 SWA, 10 GA); layer 0 is GA with a dense FFN, the rest MoE", window: "128", posEmb: "RoPE θ=10M (GA) / θ=10K (SWA); 64 of 192 head dims rotated", ffn: "16,384 dense · 2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-5)", headDim: 192, source: "config.json" },
  "MiMo-V2.6-Flash": { vocab: "152,576", layers: 48, hidden: "4,096", heads: "64 Q / 8 KV SWA, 64 Q / 4 KV GA (GQA 8:1 / 16:1)", experts: "256 routed · 8 active · 0 shared", layerMix: "39 SWA : 9 GA across 48 layers; layer 0 is GA with a dense FFN, the rest MoE", window: "128", posEmb: "RoPE θ=10M (GA) / θ=10K (SWA); 64 of 192 head dims rotated", ffn: "16,384 dense · 2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 192, source: "config.json" },
  "K2 Horizon 375B-A23B": { vocab: "250,624", layers: 61, hidden: "6,144", heads: "48 Q / 8 KV (GQA 6:1)", experts: "192 routed · 8 active · 1 shared", layerMix: "First 3 layers dense, 58 MoE; no sliding window", window: "—", posEmb: "RoPE θ=10M, 64 of 128 head dims rotated", ffn: "16,384 dense · 1,792 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "config.json" },
  "gpt-oss-120b": { vocab: "201,088", layers: 36, hidden: "2,880", heads: "64 Q / 8 KV (GQA 8:1)", experts: "128 routed · 4 active", layerMix: "18 sliding-window : 18 full attention, strictly alternating", window: "128", posEmb: "RoPE θ=150K + yarn ×32 over a 4,096 base", ffn: "2,880 per expert", activation: "silu (SwiGLU clamped at 7.0)", norm: "RMSNorm (ε=1e-5)", headDim: 64, source: "config.json" },
  "Mistral Medium 3.5": { vocab: "131,072", layers: 88, hidden: "12,288", heads: "96 Q / 8 KV (GQA 12:1)", experts: "— (dense)", window: "—", posEmb: "RoPE θ=1M + yarn ×64 over a 4,096 base", ffn: "28,672", activation: "silu", norm: "RMSNorm (ε=1e-5)", headDim: 128, source: "config.json (text_config)" },
  "DeepSeek V4 Flash": { vocab: "129,280", layers: 43, hidden: "4,096", heads: "64 Q / 1 KV (GQA 64:1)", experts: "256 routed \u00b7 6 active \u00b7 1 shared", window: "128", posEmb: "RoPE \u03b8=10K + yarn \u00d716; 64 RoPE dims per head (MLA)", ffn: "2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 512, source: "config.json" },
  "DeepSeek V4 Pro": { vocab: "129,280", layers: 61, hidden: "7,168", heads: "128 Q / 1 KV (GQA 128:1)", experts: "384 routed \u00b7 6 active \u00b7 1 shared", window: "128", posEmb: "RoPE \u03b8=10K + yarn \u00d716; 64 RoPE dims per head (MLA)", ffn: "3,072 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 512, source: "config.json" },
  "Gemma 4 (31B)": { vocab: "262,144", layers: 60, hidden: "5,376", heads: "32 Q / 16 KV (GQA 2:1)", layerMix: "50 sliding-window + 10 full attention", window: "1,024", posEmb: "full attention: partial RoPE (25% of head dims) \u03b8=1M + proportional \u00b7 sliding-window: RoPE \u03b8=10K", ffn: "21,504", activation: "gelu_pytorch_tanh", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Gemma 4 26B-A4B": { vocab: "262,144", layers: 30, hidden: "2,816", heads: "16 Q / 8 KV (GQA 2:1)", experts: "128 routed", layerMix: "25 sliding-window + 5 full attention", window: "1,024", posEmb: "full attention: partial RoPE (25% of head dims) \u03b8=1M + proportional \u00b7 sliding-window: RoPE \u03b8=10K", ffn: "2,112 dense · 704 per expert", activation: "gelu_pytorch_tanh", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Gemma 4 E4B": { vocab: "262,144", layers: 42, hidden: "2,560", heads: "8 Q / 2 KV (GQA 4:1)", layerMix: "35 sliding-window + 7 full attention", window: "512", posEmb: "full attention: partial RoPE (25% of head dims) \u03b8=1M + proportional \u00b7 sliding-window: RoPE \u03b8=10K", ffn: "10,240", activation: "gelu_pytorch_tanh", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "GLM-5": { vocab: "154,880", layers: 78, hidden: "6,144", heads: "64 Q / 64 KV (MHA)", experts: "256 routed \u00b7 8 active \u00b7 1 shared", posEmb: "RoPE \u03b8=1M; MLA head split 64 RoPE / 192 NoPE dims", ffn: "12,288 dense · 2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-5)", headDim: 64, source: "config.json" },
  "GLM-5.1": { vocab: "154,880", layers: 78, hidden: "6,144", heads: "64 Q / 64 KV (MHA)", experts: "256 routed \u00b7 8 active \u00b7 1 shared", posEmb: "RoPE \u03b8=1M; MLA head split 64 RoPE / 192 NoPE dims", ffn: "12,288 dense · 2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-5)", headDim: 64, source: "config.json" },
  "GLM-5.3": { vocab: "154,880", layers: 78, hidden: "6,144", heads: "64 Q / 64 KV; DSA indexer 32 heads, top-k 2,048", experts: "256 routed \u00b7 8 active \u00b7 1 shared", layerMix: "DeepSeek Sparse Attention throughout; first 3 layers dense FFN", window: "\u2014", posEmb: "RoPE on 64 of 256 head dims; MLA latent 512, query latent 2,048", ffn: "12,288 dense \u00b7 2,048 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 192, source: "config.json" },
  "Hy4 preview": { vocab: "120,832", layers: 78, hidden: "6,144", heads: "64 Q / 8 KV; DSA indexer 32 heads, top-k 2,048", experts: "256 routed \u00b7 8 active \u00b7 1 shared", layerMix: "Gated DSA on all 78 layers; layer 1 dense FFN, 77 MoE; 4 residual streams (iHC)", window: "\u2014", posEmb: "RoPE on 64 of 256 head dims; MLA latent 512, query latent 2,048", ffn: "18,432 dense \u00b7 2,048 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 64, source: "config.json" },
  "Hy4": { vocab: "120,832", layers: 78, hidden: "6,144", heads: "64 Q / 8 KV, learned sinks; DSA indexer 32 heads, top-k 2,048", experts: "256 routed \u00b7 8 active \u00b7 1 shared", layerMix: "Gated DSA on all 78 layers; indexer computed on 21, reused on 57 (IndexCache); layer 1 dense FFN, 77 MoE; 4 residual streams (iHC)", window: "\u2014", posEmb: "RoPE \u03b8=10M on 64 of 256 head dims, interleaved multimodal sections; MLA latent 512, query latent 2,048", ffn: "18,432 dense \u00b7 2,048 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 64, source: "config.json (text_config)" },
  "Ornith 1.5 397B": { vocab: "248,320", layers: 60, hidden: "4,096", heads: "32 Q / 2 KV", experts: "512 routed \u00b7 10 active", layerMix: "3 Gated DeltaNet : 1 full attention (45:15)", window: "\u2014", posEmb: "Partial RoPE (factor 0.25); YaRN \u00d74 offered at serve time for 1M", ffn: "1,024 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 256, source: "config.json (Qwen3.5-derived)" },
  "Ling 3.2 flash": { vocab: "157,184", layers: 72, hidden: "4,096", heads: "64 Q / 64 KV", experts: "512 routed \u00b7 8 active \u00b7 1 shared", layerMix: "7 KDA : 1 gated MLA (63:9), in groups of 8; first 4 layers dense", window: "\u2014", posEmb: "RoPE \u03b8=6M on 64 of 192 query/key dims; MLA latent 512, query latent 1,536", ffn: "10,240 dense \u00b7 1,280 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json (text_config)" },
  "Ling 3.3 flash": { vocab: "157,184", layers: 72, hidden: "4,096", heads: "64 Q / 64 KV; CSA indexer 32 heads, top-k 2,048 over keys compressed 4:1", experts: "512 routed \u00b7 8 active \u00b7 1 shared", layerMix: "7 KDA : 1 compressed sparse attention (63:9), in groups of 8; first 4 layers dense", window: "\u2014", posEmb: "RoPE \u03b8=20M on 64 of 192 query/key dims; MLA latent 512, query latent 1,536", ffn: "10,240 dense \u00b7 1,280 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json (text_config)" },
  "Ling 3.1 flash": { vocab: "157,184", layers: 72, hidden: "4,096", heads: "64 Q / 64 KV", experts: "512 routed \u00b7 8 active \u00b7 1 shared", layerMix: "7 KDA : 1 gated MLA (63:9), in groups of 8; first 4 layers dense", window: "\u2014", posEmb: "RoPE \u03b8=6M on 64 of 192 query/key dims; MLA latent 512, query latent 1,536", ffn: "10,240 dense \u00b7 1,280 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json" },
  "Ling 3.0 flash": { vocab: "157,184", layers: 42, hidden: "2,560", heads: "32 Q / 32 KV", experts: "512 routed \u00b7 8 active", layerMix: "5 KDA : 1 MLA, native from the first pre-training step; first 2 layers dense", window: "\u2014", posEmb: "RoPE \u03b8=6M, partial (half the head dims rotated); MLA latent 512", ffn: "6,144 dense \u00b7 768 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json" },
  "dots3-note preview": { vocab: "152,064", layers: 46, hidden: "5,120", heads: "128 Q / 128 KV", experts: "256 routed \u00b7 8 active \u00b7 1 shared", layerMix: "33 sliding-window : 13 global; first layer dense", window: "sliding on 33 of 46 layers", posEmb: "RoPE \u03b8=80M; MLA latent 512, query latent 1,024", ffn: "13,824 dense \u00b7 1,536 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 128, source: "config.json" },
  "Needle 2": { vocab: "8,192", layers: 27, hidden: "512", heads: "8 Q / 4 KV", experts: "\u2014 (dense)", layerMix: "Uniform sliding-window attention", window: "256", posEmb: "RoPE \u03b8=100K", ffn: "Hadamard MLP", activation: "\u2014", norm: "\u2014", headDim: 64, source: "config.json" },
  "GLM-5.3-Flash": { vocab: "154,880", layers: 45, hidden: "4,096", heads: "64 Q / 64 KV; DSA indexer 32 heads, top-k 2,048", experts: "288 routed \u00b7 8 active \u00b7 1 shared", layerMix: "3 linear (KDA) : 1 DeepSeek Sparse Attention, repeated; first 3 layers dense", window: "\u2014", posEmb: "None on the attention layers: qk_rope_head_dim is 0, so all 256 head dims are unrotated; MLA latent 512, query latent 1,536", ffn: "12,288 dense \u00b7 2,048 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: "256 (v 256)", source: "config.json" },
  "GLM-5.4": { vocab: "154,880", layers: 78, hidden: "6,144", heads: "64 Q / 64 KV; DSA indexer 32 heads, top-k 2,048", experts: "256 routed \u00b7 8 active \u00b7 1 shared", layerMix: "26 prelude + 28 looped (run twice, shared weights) + 24 coda; indexer computed on 21 layers, reused on 57; first 3 layers dense", window: "128 (per loop pass)", posEmb: "RoPE \u03b8=8M on 64 of 256 query/key dims, multimodal sections; MLA latent 512, query latent 2,048", ffn: "12,288 dense \u00b7 2,048 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: "256 (v 256)", source: "config.json (text_config)" },
  "Qwen3.8-Flash-Next": { vocab: "248,320", layers: 48, hidden: "2,560", heads: "24 Q / 2 KV softmax; 16 QK / 48 V linear; QSA indexer MQA 4 Q + 1 shared K", experts: "512 routed \u00b7 10 active \u00b7 1 shared", layerMix: "3 Gated DeltaNet : 1 Qwen Sparse Attention, repeated 12 times over 48 layers", window: "QSA budget 512 blocks / 2,048 tokens", posEmb: "Partial RoPE (factor 0.25; 64 of 256 head dims rotated)", ffn: "640 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 256, source: "config.json" },
  "GLM-5.2": { vocab: "154,880", layers: 78, hidden: "6,144", heads: "64 Q / 64 KV (MHA)", experts: "256 routed \u00b7 8 active \u00b7 1 shared", posEmb: "RoPE \u03b8=8M; MLA head split 64 RoPE / 192 NoPE dims", ffn: "12,288 dense · 2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-5)", headDim: 192, source: "config.json" },
  "Inkling": { vocab: "201,024", layers: 66, hidden: "6,144", heads: "64 Q / 8 KV (GQA 8:1)", experts: "256 routed \u00b7 6 active \u00b7 2 shared", ffn: "3,072", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "config.json" },
  "Kimi K2.6": { vocab: "163,840", layers: 61, hidden: "7,168", heads: "64 Q / 64 KV (MHA)", experts: "384 routed \u00b7 8 active \u00b7 1 shared", posEmb: "RoPE \u03b8=50K + yarn \u00d764; MLA head split 64 RoPE / 128 NoPE dims", ffn: "18,432 dense · 2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-5)", source: "config.json" },
  "Kimi K3.1 Pro": { vocab: "163,840", layers: 93, hidden: "7,168", heads: "96 Q / 96 KV (MHA); DSA indexer 32 heads, top-k 2,048", experts: "896 routed", layerMix: "69 KDA : 24 gated DSA (every fourth layer, plus the last)", posEmb: "No rope_theta in config, as for Kimi K3; the DSA indexer has no RoPE dims either", ffn: "33,792 dense \u00b7 3,072 per expert", activation: "situ \u2014 as published, the same unknown value Kimi K3's config gives", norm: "RMSNorm (\u03b5=1e-5)", source: "config.json" },
  "Amazon Ergo": { vocab: "262,144", layers: 64, hidden: "8,192", heads: "64 Q / 8 KV (GQA 8:1)", experts: "256 routed \u00b7 8 active \u00b7 1 shared", window: "\u2014", posEmb: "RoPE \u03b8=1M", ffn: "4,096 per expert", norm: "RMSNorm (\u03b5=1e-12)", headDim: 128, source: "config.json" },
  "ERNIE 5.5 Flash Preview": { vocab: "201,216", layers: 43, hidden: "4,096", heads: "64 Q / 1 KV; DSA indexer 64 heads, top-k 2,048", experts: "512 routed \u00b7 10 active \u00b7 1 shared", layerMix: "37 Heavily Compressed Attention : 6 MLA with DeepSeek Sparse Attention; first layer dense", window: "128", posEmb: "RoPE \u03b8=8M on 64 dims; MLA latent 512, query latent 1,024", ffn: "14,336 dense \u00b7 2,048 per expert", activation: "situ \u2014 as published", norm: "RMSNorm (\u03b5=1e-6)", headDim: 512, source: "config.json" },
  "Qwen4 35B-A3B": { vocab: "248,320", layers: 40, hidden: "2,048", heads: "16 Q / 2 KV sparse attention; 16 QK / 32 V linear", experts: "256 routed \u00b7 8 active \u00b7 1 shared", layerMix: "3 Gated DeltaNet : 1 Qwen Sparse Attention, repeated 10 times", window: "QSA budget 512 blocks / 2,048 tokens", posEmb: "Partial RoPE (factor 0.25), \u03b8=10M, interleaved multimodal sections", ffn: "512 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 256, source: "config.json (text_config)" },
  "Xing4.1-Preview": { vocab: "131,072", layers: 45, hidden: "4,096", heads: "128 Q / 128 KV; DSA indexer 64 heads, top-k 2,048", experts: "256 routed \u00b7 8 active \u00b7 1 shared", layerMix: "MLA with DeepSeek Sparse Attention throughout; first 3 layers dense", window: "\u2014", posEmb: "RoPE \u03b8=100K on 64 dims; MLA latent 512, query latent 1,536", ffn: "18,432 dense \u00b7 2,048 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", source: "config.json" },
  "Hy4 flash": { vocab: "120,832", layers: 42, hidden: "3,072", heads: "32 Q sparse / 64 Q sliding-window; DSA-style indexer 16 heads, top-k 2,048", experts: "512 routed \u00b7 16 active \u00b7 1 shared", layerMix: "12 IndexPool sparse : 30 sliding-window, interleaved 1:3; first layer dense", window: "512", posEmb: "RoPE \u03b8=10K on sliding layers, interleaved multimodal sections; MLA latent 512", ffn: "13,824 dense \u00b7 1,536 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 64, source: "config.json (text_config)" },
  "Hy4.1 flash": { vocab: "120,832", layers: 42, hidden: "3,072", heads: "32 Q sparse / 64 Q sliding-window; DSA-style indexer 16 heads, top-k 2,048", experts: "512 routed \u00b7 16 active \u00b7 1 shared", layerMix: "12 IndexPool sparse : 30 sliding-window, interleaved 1:3; first layer dense", window: "512", posEmb: "RoPE \u03b8=10K on sliding layers, interleaved multimodal sections; MLA latent 512", ffn: "13,824 dense \u00b7 1,536 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 64, source: "config.json (text_config)" },
  "Step 5 Preview": { vocab: "128,896", layers: 92, hidden: "4,096", heads: "64 Q / 4 KV groups", experts: "352 routed \u00b7 8 active", layerMix: "3 sliding-window : 1 full attention, with a sparse indexer enabled; 3 MTP layers", window: "512", posEmb: "RoPE \u03b8=10K on sliding layers, 10M on full layers", ffn: "13,824 dense \u00b7 1,536 per expert", norm: "RMSNorm (\u03b5=1e-5)", headDim: 192, source: "config.json (text_config)" },
  "Inkling 2 Small": { vocab: "201,024", layers: 48, hidden: "4,608", heads: "48 Q / 8 KV (GQA 6:1)", experts: "384 routed \u00b7 8 active", layerMix: "40 sliding-window : 8 global", window: "1,024", ffn: "2,304 per expert", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json (text_config)" },
  "Inkling 2 Mini": { vocab: "201,024", layers: 24, hidden: "2,304", heads: "24 Q / 8 KV (GQA 3:1)", experts: "128 routed \u00b7 8 active", layerMix: "20 sliding-window : 4 global; middle 12 layers looped 3 times (48 layer applications)", window: "1,024", ffn: "1,152 per expert", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json (text_config)" },
  "Kimi K3": { vocab: "163,840", layers: 93, hidden: "7,168", heads: "96 Q / 96 KV (MHA)", experts: "896 routed", posEmb: "NoPE \u2014 no rope_theta in config; the tech report (\u00a73.4) states position is carried implicitly by KDA's recurrent gating and decay", ffn: "33,792 dense · 3,072 per expert", activation: "situ — as published; not a known activation, and K2.6's config says silu", norm: "RMSNorm (ε=1e-5)", source: "config.json" },
  "Laguna S 2.1": { vocab: "100,352", layers: 48, hidden: "3,072", heads: "48 Q / 8 KV (GQA 6:1)", experts: "256 routed \u00b7 10 active", layerMix: "36 sliding-window + 12 full attention", window: "512", posEmb: "full attention: partial RoPE (50% of head dims) \u03b8=500K + yarn \u00d7128 \u00b7 sliding-window: RoPE \u03b8=10K", ffn: "12,288 dense · 1,024 per expert", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "config.json" },
  "Laguna XS 2.1": { vocab: "100,352", layers: 40, hidden: "2,048", heads: "48 Q / 8 KV (GQA 6:1)", experts: "256 routed \u00b7 8 active", layerMix: "30 sliding-window + 10 full attention", window: "512", posEmb: "full attention: partial RoPE (50% of head dims) \u03b8=500K + yarn \u00d732 \u00b7 sliding-window: RoPE \u03b8=10K", ffn: "8,192 dense · 512 per expert", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "config.json" },
  "Laguna XS.2": { vocab: "100,352", layers: 40, hidden: "2,048", heads: "48 Q / 8 KV (GQA 6:1)", experts: "256 routed \u00b7 8 active", layerMix: "30 sliding-window + 10 full attention", window: "512", posEmb: "full attention: partial RoPE (50% of head dims) \u03b8=500K + yarn \u00d764 \u00b7 sliding-window: RoPE \u03b8=10K", ffn: "8,192 dense · 512 per expert", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "config.json" },
  "Mistral Small 4": { vocab: "131,072", layers: 36, hidden: "4,096", heads: "32 Q / 32 KV (MHA)", experts: "128 routed \u00b7 4 active \u00b7 1 shared", posEmb: "RoPE \u03b8=10K + yarn \u00d7128; MLA head split 64 RoPE / 64 NoPE dims", ffn: "12,288 dense · 2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "config.json" },
  "Motif 3": { vocab: "220,160", layers: 53, hidden: "4,096", heads: "80 Q (64 signal / 16 noise) / 16 KV", experts: "384 routed · 8 active · 1 shared", layerMix: "1 full attention : 3 sliding-window, interleaved (period 4); first 2 layers dense", window: "128", posEmb: "RoPE θ=10K; MLA head split 64 RoPE / 128 NoPE dims; a yarn ×64 block is declared but apply_yarn_scaling is false", ffn: "12,288 dense · 1,280 per expert", activation: "poly_norm", norm: "RMSNorm (ε=1e-5)", headDim: 192, source: "config.json" },
  "Motif 3 Beta": { vocab: "220,160", layers: 53, hidden: "4,096", heads: "80 Q (64 signal / 16 noise) / 16 KV", experts: "384 routed · 8 active · 1 shared", layerMix: "1 full attention : 3 sliding-window, interleaved (period 4); first 2 layers dense", window: "128", posEmb: "RoPE θ=10K; MLA head split 64 RoPE / 128 NoPE dims; a yarn ×64 block is declared but apply_yarn_scaling is false", ffn: "12,288 dense · 1,280 per expert", activation: "poly_norm", norm: "RMSNorm (ε=1e-5)", headDim: 192, source: "config.json" },
  "Nemotron 3 Nano": { vocab: "131,072", layers: 52, hidden: "2,688", heads: "32 Q / 2 KV (GQA 16:1)", experts: "128 routed \u00b7 6 active \u00b7 1 shared", posEmb: "RoPE \u03b8=10K", ffn: "1,856", headDim: 128, source: "config.json" },
  "Nemotron-Labs Cascade-3": { vocab: "131,072", layers: 52, hidden: "2,688", heads: "32 Q / 2 KV (GQA 16:1)", experts: "128 routed \u00b7 6 active \u00b7 1 shared", layerMix: "23 Mamba-2 : 23 MoE : 6 attention", posEmb: "RoPE \u03b8=10K", ffn: "1,856", activation: "relu2", norm: "RMSNorm (\u03b5=1e-5)", headDim: 128, source: "config.json" },
  "Nanbeige4.3-3B": { vocab: "166,144", layers: 22, hidden: "3,072", heads: "48 Q / 8 KV (GQA 6:1)", layerMix: "22 layers run twice per forward pass (num_loops 2)", window: "\u2014", posEmb: "RoPE \u03b8=120M", ffn: "10,752", activation: "silu", norm: "RMSNorm (\u03b5=1e-5)", headDim: 128, source: "config.json" },
  "edama-petit 0.1 (preview)": { vocab: "65,280", layers: 52, hidden: "2,688", heads: "32 Q / 2 KV (GQA 16:1)", experts: "128 routed \u00b7 6 active \u00b7 1 shared", layerMix: "23 Mamba-2 : 23 MoE : 6 attention", posEmb: "RoPE \u03b8=10K", ffn: "1,856", activation: "relu2", norm: "RMSNorm (\u03b5=1e-5)", headDim: 128, source: "config.json" },
  "MiniCPM5-15B-A2.5B": { vocab: "130,560", layers: 28, hidden: "2,048", heads: "32 Q / 2 KV (GQA 16:1), gated", experts: "160 routed \u00b7 16 active \u00b7 1 shared", layerMix: "First layer dense, 27 MoE", window: "\u2014", posEmb: "RoPE \u03b8=5M", ffn: "8,192 dense \u00b7 512 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json" },
  "Flint 1.1": { vocab: "150,144", layers: 49, hidden: "2,048", heads: "32 Q / 4 KV (GQA 8:1), learned sinks", experts: "256 routed \u00b7 6 active \u00b7 1 shared", layerMix: "35 sliding-window : 14 full attention; first 2 layers dense", window: "513", posEmb: "RoPE \u03b8=10K on sliding layers; full layers unrotated", ffn: "6,144 dense \u00b7 512 per expert", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json" },
  "Relic-Y2K-20B": { vocab: "131,072", layers: 50, hidden: "4,480", heads: "64 Q / 8 KV (GQA 8:1), QK-norm", layerMix: "4 sliding-window : 1 global, repeated (40:10)", window: "1,024", posEmb: "RoPE \u03b8=1M global, 10K sliding", ffn: "22,400", activation: "silu", norm: "RMSNorm (\u03b5=1e-6)", headDim: 128, source: "config.json" },
  "Nemotron 3 Super": { vocab: "131,072", layers: 88, hidden: "4,096", heads: "32 Q / 2 KV (GQA 16:1)", experts: "512 routed \u00b7 22 active \u00b7 1 shared", posEmb: "RoPE \u03b8=10K", ffn: "2,688", headDim: 128, source: "config.json" },
  "Nemotron 3 Ultra": { vocab: "131,072", hidden: "8,192", heads: "64 Q / 2 KV (GQA 32:1)", experts: "512 routed \u00b7 22 active \u00b7 1 shared", posEmb: "RoPE \u03b8=10K", ffn: "5,120", headDim: 128, source: "config.json" },
  "Qwen3.8 2.4T-A95B": { vocab: "248,320", layers: 92, hidden: "8,192", heads: "64 Q / 4 KV (GQA 16:1)", experts: "512 routed \u00b7 10 active \u00b7 1 shared", layerMix: "69 linear attention + 23 full attention", posEmb: "partial RoPE (25% of head dims) \u03b8=10M", ffn: "2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Qwen3.8 (27B)": { vocab: "248,320", layers: 64, hidden: "5,120", heads: "24 Q / 4 KV (GQA 6:1)", layerMix: "48 linear attention + 16 full attention", posEmb: "partial RoPE (25% of head dims) \u03b8=10M; interleaved MRoPE, sections 11/11/10", ffn: "17,408", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Fara 1.5 27B": { vocab: "248,320", layers: 64, hidden: "5,120", heads: "24 Q / 4 KV (GQA 6:1)", layerMix: "48 linear attention + 16 full attention", posEmb: "partial RoPE (25% of head dims) θ=10M; interleaved MRoPE, sections 11/11/10", ffn: "17,408", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Fara 1.5 4B": { vocab: "248,320", layers: 32, hidden: "2,560", heads: "16 Q / 4 KV (GQA 4:1)", layerMix: "24 linear attention + 8 full attention", posEmb: "partial RoPE (25% of head dims) θ=10M; interleaved MRoPE, sections 11/11/10", ffn: "9,216", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Granite SWASH 2B": { vocab: "100,352", layers: 24, hidden: "2,560", heads: "20 Q / 4 KV (GQA 5:1)", layerMix: "17 sliding-window + 7 full attention", window: "128", posEmb: "RoPE θ=10K", ffn: "8,192", activation: "silu", norm: "RMSNorm (ε=1e-5)", source: "config.json" },
  "Granite SWASH 3B-A600M": { vocab: "100,352", layers: 28, hidden: "1,280", heads: "20 Q / 4 KV (GQA 5:1)", experts: "48 routed · 4 active · 1 shared", layerMix: "20 sliding-window + 8 full attention", window: "128", posEmb: "RoPE θ=10K", ffn: "512 per expert · 1,280 shared", activation: "silu", norm: "RMSNorm (ε=1e-5)", source: "config.json" },
  "Leanstral 1.5": { vocab: "131,072", layers: 36, hidden: "4,096", heads: "32 Q / 32 KV (MHA)", experts: "128 routed · 4 active · 1 shared", posEmb: "RoPE θ=10K + yarn ×128; MLA head split 64 RoPE / 64 NoPE dims", ffn: "12,288 dense · 2,048 per expert", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "params.json" },
  "Phi-4-mini": { vocab: "200,064", layers: 32, hidden: "3,072", heads: "24 Q / 8 KV (GQA 3:1)", window: "262,144", posEmb: "partial RoPE (75% of head dims) \u03b8=10K + longrope", ffn: "8,192", activation: "silu", norm: "RMSNorm (ε=1e-5)", source: "config.json" },
  "Qwen3 235B-A22B": { vocab: "151,936", layers: 94, hidden: "4,096", heads: "64 Q / 4 KV (GQA 16:1)", experts: "128 routed \u00b7 8 active", posEmb: "RoPE \u03b8=1M", ffn: "12,288 dense · 1,536 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "config.json" },
  "Qwen3-VL 235B-A22B": { vocab: "151,936", layers: 94, hidden: "4,096", heads: "64 Q / 4 KV (GQA 16:1)", experts: "128 routed \u00b7 8 active", posEmb: "Interleaved MRoPE across text, image and video (tech report)", ffn: "12,288 dense · 1,536 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 128, source: "config.json" },
  "Qwen3.5 (0.8B)": { vocab: "248,320", layers: 24, hidden: "1,024", heads: "8 Q / 2 KV (GQA 4:1)", layerMix: "18 linear attention + 6 full attention", posEmb: "partial RoPE (25% of head dims) \u03b8=10M", ffn: "3,584", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Qwen3.5 (9B)": { vocab: "248,320", layers: 32, hidden: "4,096", heads: "16 Q / 4 KV (GQA 4:1)", layerMix: "24 linear attention + 8 full attention", posEmb: "partial RoPE (25% of head dims) \u03b8=10M", ffn: "12,288", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Qwen3.5-Plus": { vocab: "248,320", layers: 60, hidden: "4,096", heads: "32 Q / 2 KV (GQA 16:1)", experts: "512 routed \u00b7 10 active", layerMix: "45 linear attention + 15 full attention", posEmb: "partial RoPE (25% of head dims) \u03b8=10M", ffn: "1,024 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Qwen3.6 (27B)": { vocab: "248,320", layers: 64, hidden: "5,120", heads: "24 Q / 4 KV (GQA 6:1)", layerMix: "48 linear attention + 16 full attention", posEmb: "partial RoPE (25% of head dims) \u03b8=10M", ffn: "17,408", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Qwen3.6 35B-A3B": { vocab: "248,320", layers: 40, hidden: "2,048", heads: "16 Q / 2 KV (GQA 8:1)", experts: "256 routed \u00b7 8 active", layerMix: "30 linear attention + 10 full attention", posEmb: "partial RoPE (25% of head dims) \u03b8=10M", ffn: "512 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 256, source: "config.json" },
  "Sarvam 105B": { vocab: "262,144", layers: 32, hidden: "4,096", heads: "64 Q", experts: "128 routed \u00b7 8 active", posEmb: "RoPE \u03b8=10K + deepseek yarn \u00d740; MLA head split 64 RoPE / 128 NoPE dims", ffn: "16,384 dense · 2,048 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 576, source: "config.json" },
  "Sarvam 30B": { vocab: "262,144", layers: 19, hidden: "4,096", heads: "64 Q / 4 KV (GQA 16:1)", experts: "128 routed \u00b7 6 active", posEmb: "RoPE \u03b8=8M", ffn: "8,192 dense · 1,024 per expert", activation: "silu", norm: "RMSNorm (ε=1e-6)", headDim: 64, source: "config.json" },
  "SmolLM3-3B": { vocab: "128,256", layers: 36, hidden: "2,048", heads: "16 Q / 4 KV (GQA 4:1)", layerMix: "36 full attention", posEmb: "RoPE \u03b8=5M; NoPE on 9 of 36 layers (every 4th)", ffn: "11,008", activation: "silu", norm: "RMSNorm (ε=1e-6)", source: "config.json" },
};

// Hugging Face repo for each open-weight model, for the ones that actually publish
// weights there. Every URL below was checked live (GET + og:title, since HuggingFace
// serves a 401 status on some missing repos rather than a clean 404) before being
// added - none of these are guessed from a naming pattern.
export const HF_LINKS = {
  "Command A": "CohereLabs/c4ai-command-a-03-2025",
  "DeepSeek V4 Flash": "deepseek-ai/DeepSeek-V4-Flash",
  "DeepSeek V4 Pro": "deepseek-ai/DeepSeek-V4-Pro",
  "DeepSeek V4.1 Flash": "deepseek-ai/DeepSeek-V4.1-Flash",
  "K2 Horizon 375B-A23B": "IFM/K2-Horizon-375B-A23B",
  "Beam 1.0": "reflection/Beam-1.0-501B-A23B",
  "MiMo-V2.6-Pro": "XiaomiMiMo/MiMo-V2.6-Pro-RL",
  "MiMo-V2.6-Flash": "XiaomiMiMo/MiMo-V2.6-Flash-RL",
  "gpt-oss-120b": "openai/gpt-oss-120b",
  "Mistral Medium 3.5": "mistralai/Mistral-Medium-3.5-128B",
  "Qwen3.8 2.4T-A95B": "Qwen/Qwen3.8-2.4T-A95B",
  "Qwen3.8 (27B)": "Qwen/Qwen3.8-27B",
  "Fara 1.5 27B": "microsoft/Fara1.5-27B",
  "Fara 1.5 4B": "microsoft/Fara1.5-4B",
  "Leanstral 1.5": "mistralai/Leanstral-1.5-119B-A6B",
  "Granite SWASH 2B": "ibm-granite/granite-swash-2b",
  "Granite SWASH 3B-A600M": "ibm-granite/granite-swash-3b-a600m",
  "FunctionGemma 270M": "google/functiongemma-270m-it",
  "GLM-5": "zai-org/GLM-5",
  "GLM-5.1": "zai-org/GLM-5.1",
  "GLM-5.3": "zai-org/GLM-5.3",
  "Hy4 preview": "tencent/Hy4-preview",
  "Hy4": "tencent/Hy4",
  "Ornith 1.5 397B": "ornith-ai/Ornith-1.5-397B",
  "Ling 3.2 flash": "inclusionAI/Ling-3.2-flash",
  "Ling 3.3 flash": "inclusionAI/Ling-3.3-flash",
  "Ling 3.1 flash": "inclusionAI/Ling-3.1-flash",
  "Ling 3.0 flash": "inclusionAI/Ling-3.0-flash",
  "dots3-note preview": "dots-studio/dots3-note-prev",
  "Needle 2": "Cactus-Compute/needle2",
  "GLM-5.3-Flash": "zai-org/GLM-5.3-Flash",
  "GLM-5.4": "zai-org/GLM-5.4",
  "Qwen3.8-Flash-Next": "Qwen/Qwen3.8-Flash-Next",
  "GLM-5.2": "zai-org/GLM-5.2",
  "Gemma 3 4B": "google/gemma-3-4b-it",
  "Muse Glimmer": "meta-models/Muse-Glimmer-30B",
  "Muse Glimmer 1.5": "meta-models/Muse-Glimmer-1.5-30B",
  "Muse Spark Open": "meta-models/Muse-Spark-Open-816B-A42B",
  "Kimi K3.1 Pro": "moonshotai/Kimi-K3.1-Pro",
  "Step 5 Preview": "stepfun-ai/Step-5-Preview",
  "Inkling 2 Small": "thinkingmachines/Inkling-2-Small",
  "Inkling 2 Mini": "thinkingmachines/Inkling-2-Mini",
  "Amazon Ergo": "Amazon-FMR/Ergo",
  "ERNIE 5.5 Flash Preview": "baidu/ERNIE-5.5-Flash-Preview",
  "Qwen4 35B-A3B": "Qwen/Qwen4-35B-A3B",
  "Xing4.1-Preview": "XingChen-AGI/Xing4.1-Preview",
  "Hy4 flash": "tencent/Hy4-flash",
  "Nemotron-Labs Cascade-3": "nvidia/Nemotron-Labs-Cascade-3-30B-A3B",
  "Nanbeige4.3-3B": "Nanbeige/Nanbeige4.3-3B",
  "edama-petit 0.1 (preview)": "third-intelligence/edama-petit-0.1-31b-a3b",
  "MiniCPM5-15B-A2.5B": "openbmb/MiniCPM5-15B-A2.5B",
  "Flint 1.1": "RecursiveSI/flint-v1.1",
  "Relic-Y2K-20B": "GeneralReasoning/Relic-Y2K-20B-Chat",
  "Hy4.1 flash": "tencent/Hy4.1-flash",
  "MiniMax-M3.1-Flash": "MiniMaxAI/MiniMax-M3.1-Flash",
  "MiniMax M3": "MiniMaxAI/MiniMax-M3",
  "Mistral Large 4": "mistralai/Mistral-Large-4-1T-A52B",
  "Mistral 5 Flash": "mistralai/NemoChonk-Flash-422B-A24B-Preview",
  "Mistral 5 Nano": "mistralai/NemoChonk-Nano-95B-A7B-Preview",
  "Nemotron 3.5 Super VL": "nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-BF16",
  "Solar Open 2": "upstage/Solar-Open2-250B",
  "Gemma 4 (31B)": "google/gemma-4-31b",
  "Gemma 4 26B-A4B": "google/gemma-4-26b-a4b",
  "Gemma 4 E4B": "google/gemma-4-e4b",
  "Inkling": "thinkingmachines/inkling",
  "Kimi K2.6": "moonshotai/Kimi-K2.6",
  "Kimi K3": "moonshotai/Kimi-K3",
  "Laguna S 2.1": "poolside/Laguna-S-2.1",
  "Laguna XS 2.1": "poolside/Laguna-XS-2.1",
  "Laguna XS.2": "poolside/Laguna-XS.2",
  "Llama 3.2 1B": "meta-llama/Llama-3.2-1B",
  "Llama 3.2 3B": "meta-llama/Llama-3.2-3B-Instruct",
  "Llama 4 Scout": "meta-llama/Llama-4-Scout-17B-16E",
  "Mistral Large 3": "mistralai/Mistral-Large-3",
  "Mistral Small 4": "mistralai/Mistral-Small-4-119B-2603",
  "Motif 3": "Motif-Technologies/Motif-3",
  "Motif 3 Beta": "Motif-Technologies/Motif-3-Beta",
  "Nemotron 3 Nano": "nvidia/NVIDIA-Nemotron-3-Nano-30B-A3B-BF16",
  "Nemotron 3 Super": "nvidia/NVIDIA-Nemotron-3-Super-120B-A12B-BF16",
  "Nemotron 3 Ultra": "nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B-BF16",
  "Phi-4-mini": "microsoft/Phi-4-mini-instruct",
  "Qwen3 235B-A22B": "Qwen/Qwen3-235B-A22B",
  "Qwen3-VL 235B-A22B": "Qwen/Qwen3-VL-235B-A22B-Instruct",
  "Qwen3.5 (0.8B)": "Qwen/Qwen3.5-0.8B",
  "Qwen3.5 (9B)": "Qwen/Qwen3.5-9B",
  "Qwen3.5-Plus": "Qwen/Qwen3.5-397B-A17B",
  "Qwen3.6 (27B)": "Qwen/Qwen3.6-27B",
  "Qwen3.6 35B-A3B": "Qwen/Qwen3.6-35B-A3B",
  "Sarvam 105B": "sarvamai/sarvam-105b",
  "Sarvam 30B": "sarvamai/sarvam-30b",
  "SmolLM3-3B": "HuggingFaceTB/SmolLM3-3B",
  "Tiny Aya": "CohereLabs/tiny-aya-base",
};

export const DIAGRAM_BASE = "https://sebastianraschka.com/llm-architecture-gallery";
export const DIAGRAM_CREDIT = "https://sebastianraschka.com/llm-architecture-gallery/";
// Local mirror of the same 28 diagrams, downloaded into public/diagrams/ as a fallback
// for if sebastianraschka.com ever renames or removes a file. The hotlink is tried
// first — it credits his traffic and always serves his latest version — and the
// <img> only falls back to this repo's copy on a load error. Credit line is
// identical either way.
export const LOCAL_DIAGRAM_BASE = `${import.meta.env.BASE_URL}diagrams`;
export const DIAGRAMS = {
  "DeepSeek V4 Flash": { slug: "deepseek-v4-flash", title: "DeepSeek V4 Flash" },
  "DeepSeek V4 Pro": { slug: "deepseek-v4-pro", title: "DeepSeek V4 Pro" },
  "DeepSeek V4.1 Flash": { slug: "deepseek-v4-1-flash", title: "DeepSeek V4.1 Flash" },
  "GLM-5.3-Flash": { slug: "glm-5.3-flash", title: "GLM-5.3-Flash" },
  "Ling 3.0 flash": { slug: "ling-3-0-flash", title: "Ling 3.0 flash" },
  "Gemma 4 (31B)": { slug: "gemma-4-31b", title: "Gemma 4 (31B)" },
  "Gemma 4 26B-A4B": { slug: "gemma-4-26b-a4b", title: "Gemma 4 26B-A4B" },
  "Gemma 4 E4B": { slug: "gemma-4-e4b", title: "Gemma 4 E4B" },
  "GLM-5": { slug: "glm-5-744b", title: "GLM-5" },
  "GLM-5.1": { slug: "glm-5-1", title: "GLM-5.1" },
  "GLM-5.2": { slug: "glm-5.2", title: "GLM-5.2" },
  "Inkling": { slug: "inkling", title: "Inkling" },
  "Kimi K2.6": { slug: "kimi-k2-6", title: "Kimi K2.6" },
  "Kimi K3": { slug: "kimi-k3", title: "Kimi K3" },
  "Laguna S 2.1": { slug: "laguna-s-2-1", title: "Laguna S 2.1" },
  "Laguna XS 2.1": { slug: "laguna-xs-2-1", title: "Laguna XS 2.1" },
  "Laguna XS.2": { slug: "laguna-xs2", title: "Laguna XS.2" },
  "Llama 3.2 1B": { slug: "llama-3-2-1b", title: "Llama 3.2 1B" },
  "Llama 3.2 3B": { slug: "llama-3-2-3b", title: "Llama 3.2 3B" },
  "MiniMax M3": { slug: "minimax-m3", title: "MiniMax M3" },
  "Muse Glimmer": { slug: "muse-glimmer-30b", title: "Muse Glimmer 30B" },
  "Mistral Large 3": { slug: "mistral-3-large-673-billion", title: "Mistral Large 3" },
  "Mistral Small 4": { slug: "mistral-small-4", title: "Mistral Small 4" },
  "Motif 3 Beta": { slug: "motif-3-beta", title: "Motif 3 Beta" },
  "Nemotron 3 Nano": { slug: "nemotron-3-nano-30b-a3b", title: "Nemotron 3 Nano" },
  "Nemotron 3 Super": { slug: "nemotron-3-super-120b-a12b", title: "Nemotron 3 Super" },
  "Nemotron 3 Ultra": { slug: "nemotron-3-ultra-550b-a55b", title: "Nemotron 3 Ultra" },
  "Qwen3 235B-A22B": { slug: "qwen3-235b-a22b", title: "Qwen3 235B-A22B" },
  "Qwen3.6 (27B)": { slug: "qwen3-6-27b", title: "Qwen3.6 (27B)" },
  "Qwen3.6 35B-A3B": { slug: "qwen3-6-35b-a3b", title: "Qwen3.6 35B-A3B" },
  "Qwen3.8 (27B)": { slug: "qwen3-8-27b", title: "Qwen3.8 27B" },
  "Sarvam 105B": { slug: "sarvam-105b", title: "Sarvam 105B" },
  "Sarvam 30B": { slug: "sarvam-30b", title: "Sarvam 30B" },
  "SmolLM3-3B": { slug: "smollm3-3b", title: "SmolLM3-3B" },
  "Tiny Aya": { slug: "tiny-aya-3-35b", title: "Tiny Aya" },
};

// Per-model technical report / model card / official source. null = none published.
export const REPORTS = {
  "Sarvam 105B": { label: "Sarvam 30B/105B tech report", url: "https://www.sarvam.ai/blogs/sarvam-30b-105b" },
  "Sarvam 30B": { label: "Sarvam 30B/105B tech report", url: "https://www.sarvam.ai/blogs/sarvam-30b-105b" },
  "Kimi K2.6": { label: "Kimi K2.6 tech blog", url: "https://www.kimi.com/blog/kimi-k2-6.html" },
  "DeepSeek V4.1 Flash": { label: "DeepSeek-V4.1 technical report (PDF)", url: "https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash/blob/main/DeepSeek_V41_Tech_Report.pdf" },
  // IFM's launch blog at ifm.ai/blog/k2/ answered 403 and could not be verified, so
  // the model card — which carries the full stage-by-stage training table anyway —
  // is cited in its place rather than an unchecked link.
  "K2 Horizon 375B-A23B": { label: "K2-Horizon-375B-A23B model card", url: "https://huggingface.co/IFM/K2-Horizon-375B-A23B" },
  // Resolved against the arXiv API on 19 September 2026: the id returns "gpt-oss-120b
  // & gpt-oss-20b Model Card", which is what the label says. It was cited to the
  // Hugging Face card for a week because arXiv was rate-limiting and an unverified id
  // is worse than none.
  "gpt-oss-120b": { label: "gpt-oss-120b & gpt-oss-20b model card (arXiv 2508.10925)", url: "https://arxiv.org/abs/2508.10925" },
  "Mistral Medium 3.5": { label: "Mistral Medium 3.5 announcement", url: "https://mistral.ai/news/vibe-remote-agents-mistral-medium-3-5" },
  "GLM-5.1": { label: "GLM-5 tech report (arXiv 2602.15763)", url: "https://arxiv.org/pdf/2602.15763" },
  "Laguna XS.2": { label: "Laguna M.1 / XS.2 tech report (PDF)", url: "https://poolside.ai/assets/laguna/laguna-m1-xs2-technical-report.pdf" },
  "Gemma 4 26B-A4B": { label: "Gemma 4 model card", url: "https://ai.google.dev/gemma/docs/core/model_card_4" },
  "Muse Spark": { label: "Introducing Muse Spark — Meta AI blog", url: "https://ai.meta.com/blog/introducing-muse-spark-msl/" },
  "Opus 5": { label: "Anthropic model page", url: "https://www.anthropic.com/claude" },
  "Haiku 5.5": { label: "Claude Haiku 5.5 \u2014 Claude Platform Docs", url: "https://docs.claude.com/en/docs/models/haiku-5-5/overview" },
  "GPT-6 Luna": { label: "GPT-6 Luna model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-6-luna" },
  "Muse Wonder": { label: "Muse Wonder model card (PDF)", url: "https://research.meta.ai/static/muse-wonder-model-card" },
  "Muse Spark 1.3": { label: "Models \u2014 Meta Model API docs", url: "https://dev.meta.ai/docs/models" },
  "Muse Spark Open": { label: "Build with Muse Spark Open \u2014 Meta developer blog", url: "https://dev.meta.ai/resources/blog/build-with-muse-spark-open" },
  "Beam 1.0": { label: "Introducing Beam: Reflection\u2019s 501B open-weight model", url: "https://reflection.ai/blog/introducing-beam" },
  "Gemini 4 Carbon": { label: "Gemini 4 Carbon: our next frontier model \u2014 Google blog", url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-carbon/" },
  "GPT-6.1 Terra": { label: "GPT-6.1 Terra model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-6.1-terra" },
  "Kimi K3.1 Pro": { label: "Kimi K3.1 Pro tech blog", url: "https://www.kimi.com/en/blog/kimi-k3-1-pro" },
  "MiniMax-M3.1-Flash": { label: "MiniMax-M3.1-Flash model card", url: "https://huggingface.co/MiniMaxAI/MiniMax-M3.1-Flash" },
  "Mistral Large 4": { label: "Mistral Large 4 (Le Chonk) is now open weight \u2014 Mistral", url: "https://mistral.ai/news/mistral-large-4-oss/" },
  "Mistral 5 Flash": { label: "Mistral 5. Nano and Flash \u2014 Mistral", url: "https://mistral.ai/news/mistral-5/" },
  "Mistral 5 Nano": { label: "Mistral 5. Nano and Flash \u2014 Mistral", url: "https://mistral.ai/news/mistral-5/" },
  "Nemotron 3.5 Super VL": { label: "Nemotron 3.5 Super VL model card", url: "https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-BF16" },
  "Inkling 2 Small": { label: "Inkling 2 Small model card", url: "https://thinkingmachines.ai/model-card/inkling-2-small/" },
  "Fable 5.2": { label: "Claude Fable 5.2 \u2014 Claude Platform Docs", url: "https://docs.claude.com/en/docs/models/fable-5-2/overview" },
  "GPT-6.2 Astra": { label: "GPT-6.2 Astra model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-6.2-astra" },
  "GPT-6.3 Astra": { label: "GPT-6.3 Astra model page (OpenAI API docs)", url: "https://developers.openai.com/api/docs/models/gpt-6.3-astra" },
  "GPT-6.2 Sol": { label: "GPT-6.2 Sol model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-6.2-sol" },
  "Gemini 4 Neon": { label: "Introducing Gemini 4 Neon \u2014 Google blog", url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/" },
  "Gemini 4 Hydrogen": { label: "Introducing Gemini 4 Hydrogen \u2014 Google blog", url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/" },
  "Gemini Helium": { label: "Introducing Gemini Helium \u2014 Google blog", url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/" },
  "Muse Ember 1.1": { label: "Muse Ember \u2014 Meta developer site", url: "https://dev.meta.ai/models/muse-ember" },
  "Muse Ember": { label: "Muse Ember \u2014 Meta developer site", url: "https://dev.meta.ai/models/muse-ember" },
  "Qwen4 Max": { label: "Qwen4-Max \u2014 Alibaba Cloud Model Studio docs", url: "https://www.alibabacloud.com/help/en/model-studio/qwen4-max" },
  "Qwen4 35B-A3B": { label: "Qwen4-35B-A3B model card", url: "https://huggingface.co/Qwen/Qwen4-35B-A3B" },
  "GLM-5.4": { label: "GLM-5.4 overview \u2014 Z.ai developer docs", url: "https://docs.z.ai/guides/llm/glm-5.4" },
  "MiniMax-M4": { label: "MiniMax M4 \u2014 MiniMax blog", url: "https://www.minimax.io/blog/m4" },
  "Amazon Ergo": { label: "Amazon Ergo model card", url: "https://huggingface.co/Amazon-FMR/Ergo" },
  "ERNIE 5.5 Flash Preview": { label: "ERNIE-5.5-Flash-Preview model card", url: "https://huggingface.co/baidu/ERNIE-5.5-Flash-Preview" },
  "Xing4.1-Preview": { label: "Xing4.1-Preview model card", url: "https://huggingface.co/XingChen-AGI/Xing4.1-Preview" },
  "Step 5": { label: "Step 5 \u2014 StepFun platform docs", url: "https://platform.stepfun.com/docs/zh/guides/models/step-5" },
  "Step 5 Preview": { label: "Step-5-Preview model card", url: "https://huggingface.co/stepfun-ai/Step-5-Preview" },
  "Hy4 flash": { label: "Hy4 flash model card", url: "https://huggingface.co/tencent/Hy4-flash" },
  "Nemotron-Labs Cascade-3": { label: "Nemotron-Labs Cascade-3-30B-A3B model card", url: "https://huggingface.co/nvidia/Nemotron-Labs-Cascade-3-30B-A3B" },
  "Nanbeige4.3-3B": { label: "Nanbeige4.3-3B model card", url: "https://huggingface.co/Nanbeige/Nanbeige4.3-3B" },
  "edama-petit 0.1 (preview)": { label: "edama-petit-0.1-31b-a3b model card", url: "https://huggingface.co/third-intelligence/edama-petit-0.1-31b-a3b" },
  "MiniCPM5-15B-A2.5B": { label: "MiniCPM5-15B-A2.5B model card", url: "https://huggingface.co/openbmb/MiniCPM5-15B-A2.5B" },
  "Flint 1.1": { label: "Recursive Flint 1.1 model card", url: "https://huggingface.co/RecursiveSI/flint-v1.1" },
  "Relic-Y2K-20B": { label: "Introducing Relic: point-in-time models \u2014 General Reasoning", url: "https://gr.inc/releases/relic" },
  "Hy4.1 flash": { label: "Hy4.1 flash model card", url: "https://huggingface.co/tencent/Hy4.1-flash" },
  "Inkling 2 Mini": { label: "Inkling-2-Mini model card", url: "https://huggingface.co/thinkingmachines/Inkling-2-Mini" },
  "Solar Mini 4.5": { label: "Solar Mini 4.5: Hybrid Attention for Efficient Long-Context Inference \u2014 Upstage", url: "https://www.upstage.ai/blog/en/solar-mini-4-5-tech-blog" },
  "Opus 5.5": { label: "Claude Opus 5.5 — Claude Platform Docs", url: "https://docs.claude.com/en/docs/models/opus-5-5/overview" },
  "Opus 5.6": { label: "Claude Opus 5.6 \u2014 Claude Platform Docs", url: "https://docs.claude.com/en/docs/models/opus-5-6/overview" },
  "Sonnet 5.6": { label: "Claude Sonnet 5.6 \u2014 Claude Platform Docs", url: "https://docs.claude.com/en/docs/models/sonnet-5-6/overview" },
  "Sonnet 5.5": { label: "Claude Sonnet 5.5 — Claude Platform Docs", url: "https://docs.claude.com/en/docs/models/sonnet-5-5/overview" },
  "GPT-6.1 Sol": { label: "GPT-6.1 Sol model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-6.1-sol" },
  "Grok 4.7": { label: "Grok 4.7 — SpaceXAI docs", url: "https://docs.x.ai/docs/models/grok-4.7" },
  "Gemini 4 Argon": { label: "Introducing Gemini 4 Argon — Google blog", url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-argon/" },
  "MiMo-V2.6-Pro": { label: "MiMo-V2.6-Pro-RL technical report (PDF)", url: "https://huggingface.co/XiaomiMiMo/MiMo-V2.6-Pro-RL/blob/main/MiMo_V2_6_technical_report.pdf" },
  "MiMo-V2.6-Flash": { label: "MiMo-V2.6-Flash-RL model card", url: "https://huggingface.co/XiaomiMiMo/MiMo-V2.6-Flash-RL" },
  "Sonnet 5": { label: "Anthropic model page", url: "https://www.anthropic.com/claude" },
  "GPT-5.6 Sol": { label: "GPT-5.6 Sol model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-5.6-sol" },
  "GPT-5.6 Terra": { label: "GPT-5.6 Terra model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-5.6-terra" },
  "GPT-5.6 Luna": { label: "GPT-5.6 Luna model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-5.6-luna" },
  "Grok 4.5": { label: "xAI news", url: "https://x.ai/news" },
  "Grok 4.6": { label: "xAI API release notes", url: "https://docs.x.ai/developers/release-notes" },
  "Muse Spark 1.1": { label: "Introducing Muse Spark 1.1 — Meta AI blog", url: "https://ai.meta.com/blog/introducing-muse-spark-meta-model-api/" },
  "Muse Glimmer": { label: "Introducing Muse Glimmer — Meta AI Research", url: "https://research.meta.ai/blog/introducing-muse-glimmer-open-agentic-model" },
  "Muse Glimmer 1.5": { label: "Muse Glimmer 1.5 \u2014 Meta developer site", url: "https://dev.meta.ai/models/muse-glimmer" },
  "Kimi K3": { label: "Kimi K3 tech report (arXiv 2607.24653)", url: "https://arxiv.org/abs/2607.24653" },
  "Hy4 preview": { label: "Hy4 preview model card", url: "https://huggingface.co/tencent/Hy4-preview" },
  "Hy4": { label: "Hy4 model card", url: "https://huggingface.co/tencent/Hy4" },
  "Ornith 1.5 397B": { label: "Ornith-1.5-397B model card", url: "https://huggingface.co/ornith-ai/Ornith-1.5-397B" },
  "Ling 3.2 flash": { label: "Ling-3.2-flash model card", url: "https://huggingface.co/inclusionAI/Ling-3.2-flash" },
  "Ling 3.3 flash": { label: "Ling-3.3-flash model card", url: "https://huggingface.co/inclusionAI/Ling-3.3-flash" },
  "Ling 3.1 flash": { label: "Ling-3.1-flash model card", url: "https://huggingface.co/inclusionAI/Ling-3.1-flash" },
  "Ling 3.0 flash": { label: "Ling-3.0-flash model card", url: "https://huggingface.co/inclusionAI/Ling-3.0-flash" },
  "dots3-note preview": { label: "dots3-note preview model card", url: "https://huggingface.co/dots-studio/dots3-note-prev" },
  "Needle 2": { label: "Needle: a small model for tool calling (arXiv 2607.18363)", url: "https://arxiv.org/abs/2607.18363" },
  "GLM-5.3-Flash": { label: "GLM-5.3-Flash model overview (Z.ai docs)", url: "https://docs.z.ai/guides/llm/glm-5.3-flash" },
  "Qwen3.8-Flash-Next": { label: "Qwen3.8-Flash-Next technical report", url: "https://github.com/QwenLM/Qwen3.8-Flash-Next/blob/main/tech_report.pdf" },
  "GLM-5.3": { label: "GLM-5.3 model overview (Z.ai docs)", url: "https://docs.z.ai/guides/llm/glm-5.3" },
  "GLM-5.2": { label: "Z.ai / Zhipu on Hugging Face", url: "https://huggingface.co/zai-org" },
  "Inkling": { label: "Inkling model card", url: "https://thinkingmachines.ai/model-card/inkling/" },
  "Motif 3": { label: "Motif 3: Technical Report", url: "https://arxiv.org/abs/2608.09119" },
  "Motif 3 Beta": { label: "Motif-3-Beta model card", url: "https://huggingface.co/Motif-Technologies/Motif-3-Beta" },
  "Laguna S 2.1": { label: "Introducing Laguna S 2.1", url: "https://poolside.ai/blog/introducing-laguna-s-2-1" },
  "Laguna XS 2.1": { label: "Laguna XS 2.1 model card", url: "https://build.nvidia.com/poolside/laguna-xs-2.1/modelcard" },
  "Fable 5": { label: "Anthropic model page", url: "https://www.anthropic.com/claude" },
  "Fable 5.1": { label: "Introducing Claude Fable 5.1 and Claude Mythos 5.1", url: "https://www.anthropic.com/claude-fable-and-mythos-5-1" },
  "GPT-6 Astra": { label: "GPT-6 Astra model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-6-astra" },
  "Opus 4.8": { label: "Anthropic model page", url: "https://www.anthropic.com/claude" },
  "Sonnet 4.6": { label: "Anthropic model page", url: "https://www.anthropic.com/claude" },
  "Haiku 4.5": { label: "Anthropic model page", url: "https://www.anthropic.com/claude" },
  "GPT-5.5": { label: "GPT-5.5 model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-5.5" },
  "GPT-5 mini": { label: "GPT-5 mini model page (OpenAI API docs)", url: "https://platform.openai.com/docs/models/gpt-5-mini" },
  "Gemini 3.1 Pro": { label: "Google DeepMind", url: "https://deepmind.google/models/gemini/" },
  "Gemini 3.5 Flash": { label: "Google DeepMind", url: "https://deepmind.google/models/gemini/" },
  "Gemini 3.5 Flash-Lite": { label: "Gemini 3.5 Flash-Lite model card", url: "https://deepmind.google/models/model-cards/gemini-3-5-flash-lite/" },
  "Gemini 3.6 Flash": { label: "Gemini 3.6 Flash model card", url: "https://deepmind.google/models/model-cards/gemini-3-6-flash/" },
  "Gemini 3.7 Flash": { label: "Gemini 3.7 Flash model card", url: "https://deepmind.google/models/model-cards/gemini-3-7-flash/" },
  "Gemini 3.8 Flash": { label: "Gemini 3.8 Flash model card", url: "https://deepmind.google/models/model-cards/gemini-3-8-flash/" },
  "Grok 4.3": { label: "xAI", url: "https://x.ai/news" },
  "DeepSeek V4 Pro": { label: "DeepSeek-V4 tech report (arXiv 2606.19348)", url: "https://arxiv.org/abs/2606.19348" },
  "Fara 1.5 27B": { label: "Fara-1.5 tech report (arXiv 2606.20785)", url: "https://arxiv.org/abs/2606.20785" },
  "Fara 1.5 4B": { label: "Fara-1.5 tech report (arXiv 2606.20785)", url: "https://arxiv.org/abs/2606.20785" },
  "Leanstral 1.5": { label: "Mistral model card", url: "https://huggingface.co/mistralai/Leanstral-1.5-119B-A6B" },
  "Granite SWASH 2B": { label: "IBM Granite model card", url: "https://huggingface.co/ibm-granite/granite-swash-2b" },
  "Granite SWASH 3B-A600M": { label: "IBM Granite model card", url: "https://huggingface.co/ibm-granite/granite-swash-3b-a600m" },
  "DeepSeek V4 Flash": { label: "DeepSeek-V4 tech report (arXiv 2606.19348)", url: "https://arxiv.org/abs/2606.19348" },
  "Qwen3.5-Plus": { label: "Qwen3.5 blog — Qwen Team, Feb 2026", url: "https://qwen.ai/blog?id=qwen3.5" },
  "Qwen3.6 Plus": { label: "Qwen model card", url: "https://huggingface.co/Qwen" },
  "Qwen3.8 Max": { label: "Qwen3.8 blog post", url: "https://qwen.ai/blog?id=qwen3.8" },
  "Qwen3.8 2.4T-A95B": { label: "Qwen3.8 blog post", url: "https://qwen.ai/blog?id=qwen3.8" },
  "Qwen3.8 (27B)": { label: "Qwen3.8 blog post", url: "https://qwen.ai/blog?id=qwen3.8" },
  "Qwen3.7 Max": { label: "Qwen blog", url: "https://qwen.ai/blog" },
  "Qwen3.7 Plus": { label: "Qwen blog", url: "https://qwen.ai/blog" },
  "MiniMax M3": { label: "MiniMax-M3 model card", url: "https://huggingface.co/MiniMaxAI/MiniMax-M3" },
  "Llama 4 Scout": { label: "Llama 4 model card", url: "https://huggingface.co/meta-llama/Llama-4-Scout-17B-16E" },
  "Mistral Large 3": { label: "Mistral docs", url: "https://docs.mistral.ai/models/mistral-large-3-25-12" },
  "GLM-5": { label: "Zhipu / Z.ai", url: "https://huggingface.co/zai-org" },
  "Command A": { label: "Cohere model card", url: "https://huggingface.co/CohereLabs/c4ai-command-a-03-2025" },
  "Nemotron 3 Ultra": { label: "Nemotron 3 Ultra tech report (PDF)", url: "https://research.nvidia.com/labs/nemotron/files/NVIDIA-Nemotron-3-Ultra-Technical-Report.pdf" },
  "Nemotron 3 Super": { label: "Nemotron 3 white paper (PDF)", url: "https://research.nvidia.com/labs/nemotron/files/NVIDIA-Nemotron-3-White-Paper.pdf" },
  "Nemotron 3 Nano": { label: "Nemotron 3 Nano paper (arXiv 2512.20848)", url: "https://arxiv.org/abs/2512.20848" },
  "Gemma 4 (31B)": { label: "Gemma 4 (see Gemma 3 report 2503.19786)", url: "https://arxiv.org/abs/2503.19786" },
  "Gemma 4 E4B": { label: "Gemma 4 (see Gemma 3 report 2503.19786)", url: "https://arxiv.org/abs/2503.19786" },
  "Gemma 3 4B": { label: "Gemma 3 tech report (arXiv 2503.19786)", url: "https://arxiv.org/abs/2503.19786" },
  "FunctionGemma 270M": { label: "Gemma model page", url: "https://ai.google.dev/gemma" },
  "Phi-4-mini": { label: "Phi-4-Mini tech report (arXiv 2503.01743)", url: "https://arxiv.org/abs/2503.01743" },
  "Qwen3.5 (9B)": { label: "Qwen3.5 blog — Qwen Team, Feb 2026", url: "https://qwen.ai/blog?id=qwen3.5" },
  "Qwen3.5 (0.8B)": { label: "Qwen3.5 blog — Qwen Team, Feb 2026", url: "https://qwen.ai/blog?id=qwen3.5" },
  "Qwen3 235B-A22B": { label: "Qwen3 tech report (arXiv 2505.09388)", url: "https://arxiv.org/abs/2505.09388" },
  "Qwen3-VL 235B-A22B": { label: "Qwen3-VL tech report (arXiv 2511.21631)", url: "https://arxiv.org/abs/2511.21631" },
  "Qwen3.6 (27B)": { label: "Qwen3.6-27B model card", url: "https://huggingface.co/Qwen/Qwen3.6-27B" },
  "Qwen3.6 35B-A3B": { label: "Qwen model card", url: "https://huggingface.co/Qwen" },
  "Llama 3.2 3B": { label: "Llama 3.2 model card", url: "https://huggingface.co/meta-llama/Llama-3.2-3B" },
  "Llama 3.2 1B": { label: "Llama 3.2 model card", url: "https://huggingface.co/meta-llama/Llama-3.2-1B" },
  "Mistral Small 4": { label: "Mistral docs", url: "https://docs.mistral.ai/models/" },
  "SmolLM3-3B": { label: "SmolLM3 (HF blog + playbook)", url: "https://huggingface.co/blog/smollm3" },
  "Tiny Aya": { label: "Cohere Labs Aya", url: "https://cohere.com/research/aya" },
};

// Attention-mechanism dictionary: hover tooltip + the foundational paper that introduced it.
export const ATTENTION_INFO = {
  "Gated DSA + IndexCache": {
    desc: "DeepSeek Sparse Attention with a gate, on every layer rather than some of them: a 32-head indexer picks 2,048 blocks per query and the rest of the sequence is never read. Tencent's addition is IndexCache, which reuses one layer's sparse index in the layers above instead of recomputing the selection at each one \u2014 the selection, not the attention, being the part that was repeated.",
    paper: { label: "IndexCache \u2014 cross-layer index reuse (arXiv 2603.12201)", url: "https://arxiv.org/abs/2603.12201" },
  },
  "KDA + CSA (7:1 layers)": {
    desc: "Ling 3.3 flash keeps Ling 3.2's seven Kimi Delta Attention layers to every exact one, but the exact layer changes from gated MLA over the whole context to compressed sparse attention: a 32-head indexer scores keys compressed four to one and the layer reads only the top 2,048. So the nine exact layers in seventy-two now read a fixed number of tokens at any context length, alongside linear layers whose state is fixed-size to begin with.",
    paper: { label: "Native Sparse Attention \u2014 compressed sparse attention's lineage (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "GDP + DSA (40:12 layers)": {
    desc: "Mistral 5 Flash's mixers: 40 Gated DeltaProduct layers, linear attention that updates a fixed-size state with three Householder steps per token instead of DeltaNet's one, and 12 softmax attention layers that read only the 2,048 tokens a sparse indexer selects. The attention layers share a single KV head and carry no rotary embedding, which leaves position to the recurrent layers.",
    paper: { label: "DeltaProduct \u2014 Householder-product linear RNNs (arXiv 2502.10297)", url: "https://arxiv.org/abs/2502.10297" },
  },
  "GDP + DSA (32:8 layers)": {
    desc: "The same mixer design as Mistral 5 Flash at Nano's scale: 32 Gated DeltaProduct linear layers and 8 sparse softmax attention layers with one shared KV head and no rotary embedding, so one mixer in five reads exact past tokens, and then only the 2,048 its indexer picks.",
    paper: { label: "DeltaProduct \u2014 Householder-product linear RNNs (arXiv 2502.10297)", url: "https://arxiv.org/abs/2502.10297" },
  },
  "KDA + gated MLA (7:1 layers)": {
    desc: "Seven Kimi Delta Attention layers, each holding a constant-size recurrent state, to every one Multi-head Latent Attention layer, with that MLA layer's output now gated per head. Ling 3.1 flash thins the exact layers from Ling 3.0's one in six to one in eight while growing the model four and a half times, so a larger share of the stack than before carries no growing cache at all.",
    paper: { label: "Gated DeltaNet \u2014 KDA's lineage (arXiv 2412.06464)", url: "https://arxiv.org/abs/2412.06464" },
  },
  "KDA + MLA (5:1 layers)": {
    desc: "Five Kimi Delta Attention layers, each carrying a constant-size recurrent state, to every one Multi-head Latent Attention layer that keeps a real KV cache compressed into a low-rank latent. Ant Group's claim for Ling 3.0 is that the ratio is native \u2014 present from the first pre-training step rather than reached by converting a trained softmax model afterwards, which is how most hybrids of this shape are built.",
    paper: { label: "Gated DeltaNet \u2014 KDA's lineage (arXiv 2412.06464)", url: "https://arxiv.org/abs/2412.06464" },
  },
  "KDA + DSA (34:11 layers)": {
    desc: "Two economies stacked rather than one: 34 of GLM-5.3-Flash's 45 layers are Kimi-style linear delta attention with a fixed recurrent state, and the other 11 are DeepSeek Sparse Attention, which keeps a full cache but reads only the top 2,048 blocks its indexer selects. Neither layer type pays the quadratic cost, so the exact layers are cheap enough to place every fourth.",
    paper: { label: "Native Sparse Attention \u2014 DSA's lineage (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "Gated DeltaNet + QSA (36:12 layers)": {
    desc: "Qwen's hybrid with the softmax half replaced. Three Gated DeltaNet layers still carry a constant-size state, but the fourth is Qwen Sparse Attention, which scores micro-blocks rather than individual tokens and reads a budget of 512 blocks or 2,048 tokens. Selecting blocks rather than tokens is what cuts the long-context latency; the cost is that relevance is judged a block at a time.",
    paper: { label: "Gated DeltaNet (arXiv 2412.06464)", url: "https://arxiv.org/abs/2412.06464" },
  },
  "HCA + MLA-DSA (37:6 layers)": {
    desc: "Baidu's split for ERNIE 5.5 Flash: 37 Heavily Compressed Attention layers, each caching a single entry per 128 tokens, to 6 Multi-head Latent Attention layers with DeepSeek Sparse Attention, which keep full-context access but read only what an indexer selects. Head dimensions follow cost: the cheap compressed layers get the wider heads.",
    paper: { label: "Native Sparse Attention \u2014 DSA's lineage (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "Gated DeltaNet + QSA (30:10 layers)": {
    desc: "The Qwen4 layout at small scale: ten repeats of three Gated DeltaNet layers, which carry a constant-size state, to one Qwen Sparse Attention layer, which scores micro-blocks and reads a budget of 512 blocks or 2,048 tokens. The same 3:1 shape as Qwen3.8-Flash-Next over 40 layers instead of 48.",
    paper: { label: "Gated DeltaNet (arXiv 2412.06464)", url: "https://arxiv.org/abs/2412.06464" },
  },
  "IndexPool + SWA (12:30 layers)": {
    desc: "Tencent's hybrid for Hy4 flash, built on Multi-head Latent Attention in every layer. One layer in four uses IndexPool sparse attention, selecting up to 2,048 tokens by group, and the other three use a 512-token sliding window. Tencent reports a KV cache a twenty-fourth the size of Hy3's.",
    paper: { label: "Native Sparse Attention \u2014 sparse selection's lineage (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "MSA2 sparse attention": {
    desc: "MiniMax Sparse Attention 2, used on all 68 attention layers of MiniMax-M4. MiniMax describes it as KV-sharing multi-query attention combined with fine-grained block-sparse attention, a compressed multi-head indexer and a two-level cache, aimed at cutting per-token memory, and pairs it with a serving system called MFlashKV.",
    paper: { label: "MiniMax Sparse Attention (arXiv 2606.13392)", url: "https://arxiv.org/abs/2606.13392" },
  },
  "SDA + SSA (30:10 layers)": {
    desc: "Upstage's hybrid for Solar Mini 4.5: ten blocks of three Solar Delta Attention layers, a linear attention with a fixed-size state whose decay gates Upstage made cheaper to compute, and one Solar Sparse Attention layer, softmax attention that reads only a selected subset of past tokens. Upstage reports the pair cuts long-context compute with a small measured effect on quality.",
    paper: { label: "Gated DeltaNet \u2014 linear delta attention's lineage (arXiv 2412.06464)", url: "https://arxiv.org/abs/2412.06464" },
  },
  "KDA + gated DSA (69:24 layers)": {
    desc: "Kimi K3's layer split with its exact layers made sparse. 69 of Kimi K3.1 Pro's 93 layers are Kimi Delta Attention with a fixed recurrent state, as in K3; the other 24, which were full-attention Gated MLA in K3, are gated DeepSeek Sparse Attention, which keeps a full cache but reads only the top 2,048 positions its indexer selects. No layer in the stack now attends to the whole context at full cost.",
    paper: { label: "Native Sparse Attention \u2014 DSA's lineage (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "KDA + full attn (69:24 layers)": {
    desc: "Kimi Delta Attention: a linear-attention layer using the delta rule with gating, interleaved with full softmax attention. The 69:24 is a count of layers, not heads — of Kimi K3's 93 layers, 69 are KDA and 24 are full-attention Gated MLA, roughly a 3:1 alternation. Linear layers carry a fixed-size recurrent state instead of a KV cache that grows with sequence length, which is where the saving comes from; the periodic full-attention layers restore exact long-range recall. Moonshot reports it cuts KV-cache memory up to 75% and decodes up to 6x faster at 1M context. Paired with Attention Residuals, which let each layer selectively pull representations from arbitrary earlier layers instead of accumulating them uniformly.",
    paper: { label: "Gated DeltaNet — KDA's lineage (arXiv 2412.06464)", url: "https://arxiv.org/abs/2412.06464" },
  },
  "DSA + MLA (IndexShare)": {
    desc: "DeepSeek-style sparse attention combined with Multi-head Latent Attention, which compresses the KV cache into a low-rank latent. Zhipu adds IndexShare, which it reports reduces per-token FLOPs by 2.9x at 1M-token context.",
    paper: { label: "DeepSeek-V3 / MLA (arXiv 2412.19437)", url: "https://arxiv.org/abs/2412.19437" },
  },
  "MLA (Multi-head Latent Attn)": {
    desc: "Multi-head Latent Attention compresses keys and values into a low-rank latent vector that is cached instead of the full K/V tensors, cutting KV-cache memory dramatically while keeping quality close to full attention. Introduced by DeepSeek and since adopted by Mistral, Kimi and GLM.",
    paper: { label: "DeepSeek-V2 / MLA (arXiv 2405.04434)", url: "https://arxiv.org/abs/2405.04434" },
  },
  "GDLA (Grouped Differential Latent Attn)": {
    desc: "Motif's own scheme, folding grouped differential attention into MLA's compressed key/value latent. The differential half splits the query heads unevenly — Motif 3 runs 64 signal heads against 16 noise heads — and subtracts the noise path's attention from the signal path's to cancel what neither agreed was relevant, scaled per token by a learned sigmoid coefficient. The grouping is what makes that affordable: signal heads are repeated against the noise heads at a ratio of 4, so the noise estimate costs a quarter of the capacity rather than half, as symmetric differential attention would. Both paths then read one shared low-rank KV latent instead of keeping separate caches, with position carried on a decoupled rotary slice of each head.",
    paper: { label: "Grouped Differential Attention — GDLA's lineage (arXiv 2510.06949)", url: "https://arxiv.org/abs/2510.06949" },
  },
  "MLA + DeepSeek Sparse Attn": {
    desc: "Multi-head Latent Attention combined with DeepSeek Sparse Attention: on top of the low-rank KV cache, each query attends to only a selected subset of positions, cutting long-context cost further. Used by GLM-5 and DeepSeek V3.2.",
    paper: { label: "Native Sparse Attention (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "GQA + periodic NoPE": {
    desc: "Grouped-query attention where every fourth layer omits rotary position embeddings entirely (NoPE). Removing positional signal from some layers has been found to improve length generalisation on long contexts.",
    paper: { label: "NoPE — positional encoding & length generalization (arXiv 2305.19466)", url: "https://arxiv.org/abs/2305.19466" },
  },
  "Grouped-query attention": {
    desc: "Query heads share a smaller number of key/value heads, cutting KV-cache memory vs full multi-head attention with almost no quality loss. Standard in most 2024–26 models.",
    paper: { label: "GQA (arXiv 2305.13245)", url: "https://arxiv.org/abs/2305.13245" },
  },
  "Hybrid: CSA + HCA": {
    desc: "DeepSeek V4's two-branch scheme: Compressed Sparse Attention (compress the KV cache, then a lightning indexer selects the top-k blocks per query) interleaved with Heavily/Hierarchical Compressed Attention. Cuts 1M-context cost to a fraction of dense attention.",
    paper: { label: "Native Sparse Attention (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "CSA2 (Compressed Sparse Attn 2)": {
    desc: "DeepSeek V4.1's successor to CSA, and the change is what gets shared rather than what gets skipped. Every layer is assigned one of three static modes — Full, Reindex or Reuse — so that main KV and indexer keys are projected once and read by the layers above instead of being recomputed at each one. In the decoder a hierarchical indexer restricts later selection to a candidate pool built by the first Full-mode layer, which bounds indexing cost independently of how long the context is. With the main KV cached in FP4, DeepSeek reports 890 bytes per token.",
    paper: { label: "Native Sparse Attention (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "Hybrid linear + full": {
    desc: "Most layers use linear-cost attention (constant-size recurrent state) with periodic full-attention layers inserted to recover exact long-range recall. Keeps long-context compute near-linear.",
    paper: { label: "Gated Linear Attention (arXiv 2312.06635)", url: "https://arxiv.org/abs/2312.06635" },
  },
  "Gated DeltaNet + gated attn": {
    desc: "Gated DeltaNet is a linear-attention layer that combines a gating signal (fast memory erasure) with the delta rule (targeted memory edits), improving on Mamba-2. Paired with periodic gated softmax-attention layers for exact local recall.",
    paper: { label: "Gated DeltaNet (arXiv 2412.06464)", url: "https://arxiv.org/abs/2412.06464" },
  },
  "Mamba-2 SSM + GQA attn": {
    desc: "Interleaves Mamba-2 state-space layers — whose memory scales linearly with sequence length rather than quadratically — with a few grouped-query attention layers for exact recall. Basis of the Nemotron 3 hybrid.",
    paper: { label: "Mamba-2 (arXiv 2405.21060)", url: "https://arxiv.org/abs/2405.21060" },
  },
  "iRoPE (interleaved RoPE/NoPE)": {
    desc: "Llama 4 Scout's long-context trick: interleaves layers using rotary position embeddings (RoPE) with layers that use no positional encoding (NoPE), plus inference-time attention-temperature scaling, enabling length generalization to 10M tokens.",
    paper: { label: "RoPE / RoFormer (arXiv 2104.09864)", url: "https://arxiv.org/abs/2104.09864" },
  },
  "Sliding-window + global": {
    desc: "Alternates cheap local sliding-window attention, where each token attends only to a fixed nearby window, with occasional global-attention layers that see the whole context. The ratio of local to global layers, the window size and which layers are global all vary by model, from strict 1:1 alternation to six local layers per global one; each model's spec panel gives its own.",
    paper: { label: "Longformer sliding window (arXiv 2004.05150)", url: "https://arxiv.org/abs/2004.05150" },
  },
  "Sliding-window + attention sinks": {
    desc: "Most layers read only a short window of recent tokens, with a few full-attention layers interleaved to carry information further. Every head additionally learns a sink: somewhere for attention to go when nothing in range is worth reading, instead of the softmax being forced to spread its mass over whatever happens to be nearby.",
    paper: { label: "Attention sinks — Efficient Streaming Language Models (arXiv 2309.17453)", url: "https://arxiv.org/abs/2309.17453" },
  },
  "MSA sparse attention": {
    desc: "MiniMax Sparse Attention — a sparse scheme that restricts each query to a selected subset of keys, making the 1M-token window tractable. Vendor-specific; limited public detail.",
    paper: { label: "Native Sparse Attention (arXiv 2502.11089)", url: "https://arxiv.org/abs/2502.11089" },
  },
  "Sparse + long-context": {
    desc: "Reported sparse-attention family used by the closed flagships for long context; exact mechanism unpublished. Generally restricts attention to a subset of positions to avoid quadratic cost.",
    paper: null,
  },
  "Undisclosed": {
    desc: "The provider has not published its attention mechanism. Assumed to be a transformer attention variant, but specifics are unknown.",
    paper: null,
  },
};

/**
 * Papers behind each positional-encoding scheme, matched against the posEmb string
 * that SPECS derives from config.json. A model can hit several: DeepSeek V4 is RoPE
 * + YaRN + the MLA rope/nope head split, so it cites all three.
 *
 * Every arXiv id below was resolved against the arXiv API and its title checked —
 * a citation that points at the wrong paper is worse than no citation.
 */
export const POSITIONAL_PAPERS = [
  { match: /NoPE|no rope_theta|NoPE on \d+ of/i,
    label: "NoPE — The Impact of Positional Encoding on Length Generalization (arXiv 2305.19466)",
    url: "https://arxiv.org/abs/2305.19466" },
  { match: /\bRoPE\b|θ=/,
    label: "RoPE — RoFormer: Rotary Position Embedding (arXiv 2104.09864)",
    url: "https://arxiv.org/abs/2104.09864" },
  { match: /partial RoPE/i,
    label: "Partial RoPE — Round and Round We Go! What makes RoPE useful? (arXiv 2410.06205)",
    url: "https://arxiv.org/abs/2410.06205" },
  { match: /yarn/i,
    label: "YaRN — Efficient Context Window Extension (arXiv 2309.00071)",
    url: "https://arxiv.org/abs/2309.00071" },
  { match: /MRoPE/i,
    label: "MRoPE — Qwen2-VL, multimodal rotary position embedding (arXiv 2409.12191)",
    url: "https://arxiv.org/abs/2409.12191" },
  { match: /ABF/,
    label: "ABF base-frequency rescaling — Effective Long-Context Scaling (arXiv 2309.16039)",
    url: "https://arxiv.org/abs/2309.16039" },
  { match: /\bDCA\b/,
    label: "Dual Chunk Attention — Training-Free Long-Context Scaling (arXiv 2402.17463)",
    url: "https://arxiv.org/abs/2402.17463" },
  { match: /longrope/i,
    label: "LongRoPE — Extending the Context Window Beyond 2M Tokens (arXiv 2402.13753)",
    url: "https://arxiv.org/abs/2402.13753" },
  { match: /MLA head split|RoPE dims per head \(MLA\)/,
    label: "MLA rope/nope head split — DeepSeek-V2 (arXiv 2405.04434)",
    url: "https://arxiv.org/abs/2405.04434" },
];

export function positionalPapers(model) {
  const scheme = (SPECS[model.name] || {}).posEmb;
  if (!scheme) return [];
  return POSITIONAL_PAPERS.filter((p) => p.match.test(scheme));
}

// Foundational papers per architecture component, keyed by arch string.
export const ARCH_PAPERS = {
  "Dense": [{ label: "Transformer — Attention Is All You Need (1706.03762)", url: "https://arxiv.org/abs/1706.03762" }],
  "Sparse MoE": [{ label: "Sparse MoE layer (1701.06538)", url: "https://arxiv.org/abs/1701.06538" }, { label: "Switch Transformer (2101.03961)", url: "https://arxiv.org/abs/2101.03961" }],
  "MoE (reported)": [{ label: "Sparse MoE layer (1701.06538)", url: "https://arxiv.org/abs/1701.06538" }],
  "Undisclosed": [],
};


/**
 * Column presets. The table carries sixteen columns because the data warrants it,
 * but almost nobody needs all of them at once: someone sizing a deployment wants
 * different columns from someone choosing a training recipe. "All" stays the default
 * so the full table is still what you land on.
 */
export const PRESETS = {
  All: null,
  Serving: ["name", "intel", "codingAgent", "agentic", "vision", "params", "context", "maxOut", "license"],
  Training: ["name", "arch", "params", "attn", "released", "provider"],
  Architecture: ["name", "arch", "params", "attn", "context", "modality"],
};

/**
 * The filter funnel, drawn rather than typed.
 *
 * A glyph would have been simpler, but the ones that look like a funnel are not
 * in every system font and fall back to a box. Nine points of SVG always render.
 */
function FilterIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false"
      style={{ display: "block", flexShrink: 0 }}>
      <path d="M1 2h10L7 6.6V11L5 9.6V6.6L1 2z" fill="currentColor" />
    </svg>
  );
}

/**
 * A model name, one span per character, carrying its own index.
 *
 * The index is what makes the hover read as a wave rather than a jump: the CSS
 * delays each character by `--i` steps, so the name lifts left to right as the
 * pointer arrives. It costs one span per letter — around 850 across the table,
 * which is nothing next to the fifteen cells each row already renders.
 *
 * Splitting is invisible to everything that reads the table: `textContent` is
 * unchanged, so the column suite still diffs the cell against the source data,
 * and selecting a name still copies a name.
 *
 * Search hits are marked here too, on the same spans. Only a literal,
 * case-insensitive hit is marked: the filter is looser — it strips separators, so
 * "qwen 3.8" matches Qwen3.8 — and it reads columns this never touches, so a row
 * can match with nothing lit up. A highlight over characters the reader did not
 * type would be worse than no highlight at all.
 */
function SplitName({ text, query }) {
  const q = query.trim();
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return (
    <>
      {Array.from(text).map((ch, i) => (
        // The character goes in verbatim. The span's `white-space: pre` is what
        // keeps a space a space, so nothing is substituted for one and the cell's
        // text stays byte-identical to the model's name.
        <span key={i} className={at >= 0 && i >= at && i < at + q.length ? "atlas-char atlas-hit" : "atlas-char"}
          style={{ "--i": i }}>{ch}</span>
      ))}
    </>
  );
}

/**
 * One of the three Artificial Analysis scores, as a bar plus its number.
 *
 * All three are 0-100 on the same footing, so they share one cell and one set of
 * thresholds — a reader comparing Intelligence against Coding agent is comparing
 * bars drawn to the same scale. A blank is an em dash, never a zero-width bar:
 * the score is absent, not low.
 *
 * `via` names the harness for the coding-agent score, and it is printed in the
 * cell rather than tucked into a tooltip. That index scores a harness driving a
 * model, not a model: GLM-5.2 is 43 through Claude Code and would be a different
 * number through its own CLI. A reader who sees the figure has to see whose
 * scaffolding produced it, or the column is quietly attributing one company's
 * agent engineering to another company's model.
 *
 * `unit` exists for the same reason. Three of these columns are index points on a
 * 0-100 scale and the fourth is a percentage on a single benchmark; printing them
 * identically would invite a reader to treat MMMU-Pro as a fourth index.
 *
 * `basis` names the index version a figure was measured under, and it is printed
 * for the same reason `via` is. Artificial Analysis re-based the Intelligence Index
 * at v4.2 and again at v4.3, adding evaluations rather than re-testing models, which
 * moved every score down 12-18 points. It has re-rated only some of the models here,
 * so this column necessarily holds figures from two scales at once. A reader who
 * sees 51 beside 57 has to see that the 57 was measured on a scale AA has since
 * replaced, or the column silently claims the older model is the stronger one.
 */
function ScoreCell({ value, via, lead, basis, unit = "" }) {
  return (
    <td style={{ ...S.td }}>
      {value == null ? (
        <span style={S.intelNA}>—</span>
      ) : (
        <>
          <span style={S.intelWrap}>
            <span style={S.intelTrack} className={lead ? "atlas-meter atlas-meter-lead" : "atlas-meter"}>
              {/* backgroundColor, not the background shorthand: the shorthand comes
                  after the spread and would reset backgroundImage, taking the block
                  gaps with it and leaving one solid bar. */}
              {/* --fill carries the target width so the recharge keyframes can animate
                  up to the real score; the inline width is what shows when the
                  animation is off, so a reduced-motion reader still sees 63%. */}
              <span style={{ ...S.intelFill, width: `${value}%`, "--fill": `${value}%`,
                backgroundColor: lead ? "var(--meter-lead)"
                  : value >= 55 ? "var(--intel-hi)" : value >= 40 ? "var(--intel-mid)" : "var(--intel-lo)" }} />
            </span>
            <span style={{ ...S.intelVal, ...(lead ? S.intelValLead : null) }}>{value}{unit}</span>
          </span>
          {/* The space is a text node, not decoration: the tag is display:block, so
              without it the cell's textContent — what a copy-paste or a scraper gets
              — reads "55via Codex". */}
          {via && <>{" "}<span style={S.viaTag}>via {via}</span></>}
          {basis && <>{" "}<span style={S.viaTag}>v{basis} scoring</span></>}
        </>
      )}
    </td>
  );
}

/**
 * The highest score in each of the four Artificial Analysis columns.
 *
 * Computed from the whole table rather than from whatever the current filter shows,
 * so "lead" means the best in the atlas and does not change when someone ticks
 * "Open weights". Ties are all marked — two models really are level.
 *
 * Intelligence is restricted to rows measured on the current index version, because
 * a lead across two versions is not a lead at all. AA's v4.3 re-based the index
 * downward, so the largest number in the column belongs to a model rated under the
 * superseded v4.1 — marking it would crown whichever model happened not to be
 * re-tested. Comparing only within the live basis is the one honest reading, and
 * the tooltip says so.
 */
/**
 * The AA index versions this table treats as live, per column.
 *
 * Two of the four AA columns are versioned indexes that AA re-bases by changing
 * which evaluations go into them, and it re-rates only some models when it does.
 * So both columns hold figures from two scales at once, and every place that
 * compares one score to another — the lead marker, the sort — has to know which
 * scale a figure is on. A column absent from this map is not versioned: MMMU-Pro
 * is a single benchmark, and the Agentic Index is one AA has withdrawn, so its
 * figures are frozen on one basis rather than split across two.
 */
const CURRENT_INDEX = { intel: "5.1", codingAgent: "2.1" };
const VERSION_FIELD = { intel: "intelVersion", codingAgent: "codingAgentVersion" };
/** The index version a figure was measured under, or null for unversioned columns. */
const basisOf = (m, key) => (VERSION_FIELD[key] ? m[VERSION_FIELD[key]] ?? null : null);
/** Whether a figure sits on the version the column currently treats as live. */
const onLiveBasis = (m, key) => !CURRENT_INDEX[key] || basisOf(m, key) === CURRENT_INDEX[key];

const LEADERS = Object.fromEntries(["intel", "codingAgent", "agentic", "vision"].map((k) =>
  [k, Math.max(...MODELS
    .filter((m) => onLiveBasis(m, k))
    .map((m) => (m[k] == null ? -1 : m[k])))]));

const COLUMNS = [
  { key: "name", label: "Model", numeric: false },
  { key: "intel", label: "Intelligence", numeric: true, sub: "Artificial Analysis",
    tip: { lead: "Artificial Analysis Intelligence Index v5.1 — nine evaluations combined into one 0-100 score.",
      points: [
        "AA-Briefcase v1.1 · AutomationBench-AA v1.5 · Terminal-Bench 4.1 · FrontierCode 2.0 · AA-Omniscience v1.1",
        "GDP.pdf v1.1 · HLE-Diamond · FrontierPhysics · Terminal-Bench-Science 0.1",
        "Leaderboard snapshot 28 December 2026, taken at v5.1.1; AA treats patch versions as the same index",
        "v5.1 replaced CritPt v2 (hard subset) with FrontierPhysics at the same 10% weight, and upgraded AutomationBench-AA to v1.5 and GDP.pdf to v1.1. Most re-rated models moved down three to five points",
        "v5.0 changed which evaluations make up the index, not just their difficulty: FrontierCode, HLE-Diamond and Terminal-Bench-Science came in, GDPval, SciCode and AA-LCR went out. So it re-orders models rather than shifting them all one way, as v4.3 did",
        "AA has re-rated only some of the models here. A figure marked “v5.0 scoring”, “v4.3 scoring” or “v4.1 scoring” was measured on a superseded scale and is not comparable to an unmarked one, or to each other",
        "The lead marker compares only within v5.1, since a lead across scales is not a lead",
        "Sorting groups by index version before score: v5.1 rows first, then v5.0, v4.3 and v4.1",
        "Where AA lists several reasoning-effort variants, the highest-scoring one is shown",
        "“—” = not on the AA leaderboard",
      ] } },
  { key: "codingAgent", label: "Coding agent", numeric: true, sub: "AA · best harness",
    tip: { lead: "Artificial Analysis Coding Agent Index v2.1 — three benchmarks, equally weighted.",
      points: [
        "FrontierCode-AA 2.0 · Terminal-Bench 4.1 · SWE-Atlas-QnA-AA",
        "Scores an agent driving a model, not the model — the harness is named under each figure",
        "GLM-5.3 is 40 through OpenCode; the same model scores differently elsewhere",
        "Where AA publishes several pairings, the highest is shown",
        "Replaced the Coding Index, which AA has withdrawn from its site",
        "AA re-based this index at v2.1, moving to FrontierCode-AA 2.0 and Terminal-Bench 4.1; earlier figures are on superseded scales",
        "A figure marked “v2.0 scoring”, “v1.5 scoring” or “v1.3 scoring” is on one of those, and is not comparable to an unmarked one",
        "The lead marker compares only within v2.1, and the sort groups by version before score",
        "“—” = AA publishes no pairing for this model",
      ] } },
  { key: "agentic", label: "Agentic", numeric: true, sub: "Artificial Analysis",
    tip: { lead: "Artificial Analysis Agentic Index — two evaluations of long-horizon, tool-using work, equally weighted.",
      points: [
        "GDPval-AA v2 — real tasks across 44 occupations, run in an agentic loop with shell and browser, scored by blind pairwise Elo",
        "𝜏³-Banking — multi-step tool calls against a large unstructured knowledge base",
        "Both also sit inside the Intelligence Index, so this is that score re-cut for tool use, not a second opinion",
        "Leaderboard snapshot 16 August 2026",
        "AA no longer publishes this composite — as of the v4.3 re-base its page carries the underlying evaluations only, and GDPval-AA v2 now counts toward Intelligence directly. These figures are the last published ones and no longer reconcile against a live source",
        "“—” = AA does not score this model here",
      ] } },
  // What the model is, right after what it scores: architecture, size, attention
  // and context are the four fields someone comparing designs actually reads
  // together. Provenance — when, who, what class — follows them.
  { key: "vision", label: "Vision", numeric: true, sub: "AA · MMMU-Pro",
    tip: { lead: "MMMU-Pro, as published by Artificial Analysis — the one vision benchmark it reports per model.",
      points: [
        "College-level questions across 30 subjects, each needing a diagram, chart or photo to answer",
        "A single benchmark, not an index — the other three columns each combine several",
        "None of those three includes a vision evaluation, so a model can lead them and be blank here",
        "Shown as a percentage; the highest-scoring reasoning-effort variant is used, as elsewhere",
        "“—” = AA publishes no MMMU-Pro score for this model, which text-only models never have",
      ] } },
  { key: "arch", label: "Architecture", numeric: false },
  { key: "params", label: "Params", numeric: false, sub: "total / active",
    tip: { lead: "Total parameters, and how many of them actually run for a given token.",
      points: [
        "Dense models show one figure — the two are equal",
        "On a mixture of experts the active figure is what sets speed and cost",
        "Active is coloured so the gap is visible down the column",
        "Sorting this column sorts by the total",
      ] } },
  { key: "attn", label: "Attention", numeric: false },
  { key: "context", label: "Context", numeric: true },
  { key: "released", label: "Released", numeric: true },
  { key: "provider", label: "Provider", numeric: false },
  { key: "type", label: "Class", numeric: false },
  { key: "modality", label: "Modality", numeric: false },
  { key: "maxOut", label: "Max out", numeric: true },
  { key: "license", label: "License", numeric: false },
];

/**
 * Break an architecture note into separate statements for bullet rendering.
 *
 * Purely presentational — rejoining the result reproduces the original exactly.
 * The hard part is not splitting inside the things these notes are full of:
 * decimals and scales ("1.6T", "3.7%"), version numbers ("K2.5", "GPT-5.6",
 * "v4.1"), and abbreviations ("e.g.", "vs.").
 */
const SENTENCE_ABBREV = new Set([
  "e.g", "i.e", "vs", "etc", "approx", "cf", "al", "no", "fig", "eq", "ref",
  "inc", "ltd", "co", "dr", "prof", "st", "vol", "ch", "pp", "ca", "est",
]);

export function splitNote(note) {
  if (!note) return [];
  const out = [];
  let buf = "";
  for (let i = 0; i < note.length; i++) {
    const c = note[i];
    buf += c;
    if (c !== "." && c !== "!" && c !== "?") continue;
    const after = note.slice(i + 1);
    const m = /^\s+(["“'(]?[A-Z0-9])/.exec(after);
    if (!m) continue;
    // inside a decimal or version number
    if (c === "." && /\d$/.test(note.slice(0, i)) && /^\s*\d/.test(after)) continue;
    // after a known abbreviation
    const lastWord = (buf.match(/([A-Za-z.]+)\.$/) || [])[1];
    if (lastWord && SENTENCE_ABBREV.has(lastWord.replace(/\.$/, "").toLowerCase())) continue;
    // after a single-letter initial
    if (/(^|\s)[A-Za-z]\.$/.test(buf)) continue;
    out.push(buf.trim());
    buf = "";
    i += m[0].length - m[1].length;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

/**
 * A token count in the table's short form.
 *
 * Millions keep up to two decimals and drop trailing zeros. One decimal, as this
 * used to round, printed 1,048,576 as "1.0M" beside a plain "1M" for 1,000,000 —
 * which read as a typo — and printed GPT-6's 1,050,000 as "1.1M", overstating it.
 * Both are now "1.05M", and the cell carries the exact count on hover, because
 * those two figures differ and the short form cannot show it.
 */
export function fmtTokens(n) {
  if (n == null) return "—";
  if (n >= 1000000) return `${+(n / 1000000).toFixed(2)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return `${n}`;
}
function paramSort(v) {
  if (v === "—") return -1;
  const m = String(v).match(/([\d.]+)\s*([TBM]?)/);
  if (!m) return 0;
  let n = parseFloat(m[1]);
  if (m[2] === "T") n *= 1000;
  if (m[2] === "M") n /= 1000;
  return n;
}
// Sum disclosed token counts across stages -> { total: "XXT"|null, hasEst: bool }.
export function totalTokens(training) {
  if (!training) return null;
  let billions = 0, sawNum = false, hasEst = false;
  for (const st of training) {
    if (!st.tokens) continue;
    const m = String(st.tokens).match(/([\d.]+)\s*([TBM])/);
    if (!m) continue;
    sawNum = true;
    if (String(st.tokens).startsWith("~")) hasEst = true;
    let n = parseFloat(m[1]);
    if (m[2] === "T") n *= 1000;
    else if (m[2] === "M") n /= 1000;
    billions += n;
  }
  if (!sawNum) return null;
  let total;
  if (billions >= 1000) {
    const t = billions / 1000;
    total = `${(t % 1 === 0 ? t : t.toFixed(1))}T`;
  } else {
    total = `${Math.round(billions)}B`;
  }
  return { total, hasEst };
}

/** Fold a name to what someone would actually type: no spaces, no punctuation. */
const searchKey = (s) => s.toLowerCase().replace(/[^a-z0-9.]/g, "");

export default function FrontierModelsTable({ focus } = {}) {
  const [sortKey, setSortKey] = useState("intel");
  const [sortDir, setSortDir] = useState("desc");
  const [typeFilter, setTypeFilter] = useState("All");
  const [archFilter, setArchFilter] = useState("All");
  const [weightFilter, setWeightFilter] = useState("All");
  const [yearFilter, setYearFilter] = useState("All");
  // Class, architecture, year and the column presets fold away: five button groups
  // in a row was most of what the page looked like. Weights stays out because it is
  // the split people actually come here to make.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchFocus, setSearchFocus] = useState(false);
  const searchRef = useRef(null);
  // #/model/<name> lands here: open that row so the link is worth sharing.
  const [expanded, setExpanded] = useState(() =>
    (focus && MODELS.some((m) => m.name === focus)) ? focus : null);
  const [preset, setPreset] = useState("All");
  const hiddenCols = useMemo(() => {
    const keep = PRESETS[preset];
    return keep ? COLUMNS.map((c, i) => (keep.includes(c.key) ? -1 : i)).filter((i) => i >= 0) : [];
  }, [preset]);
  const [tip, setTip] = useState(null); // { text, x, y }
  const [lightbox, setLightbox] = useState(null); // { src, alt, href }
  const [reader, setReader] = useState(null); // full-text reading view for one model
  const [selected, setSelected] = useState([]); // model names queued for comparison

  const MAX_COMPARE = 4;
  const toggleCompare = useCallback((name) => {
    setSelected((cur) =>
      cur.includes(name)
        ? cur.filter((n) => n !== name)
        : cur.length >= MAX_COMPARE ? cur : [...cur, name]
    );
  }, []);
  const openCompare = useCallback(() => {
    if (selected.length < 2) return;
    window.location.hash = `#/compare/${selected.map(encodeURIComponent).join("|")}`;
  }, [selected]);

  // The detail row's <td> spans the full 1240px+ table, so its contents would
  // scroll sideways with the table. Pinning the panel to the scrollport instead
  // needs the wrapper's visible width, remeasured on resize.
  const wrapRef = useRef(null);
  const [wrapW, setWrapW] = useState(0);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setWrapW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /**
   * "/" jumps to the search field, Escape leaves it — the two keys every reader
   * already has in their fingers from every other search box on the internet.
   *
   * The guard matters more than the shortcut: typing a slash inside any field must
   * type a slash. So the handler stands down whenever the event came from an input,
   * a textarea or anything contenteditable, and whenever a modifier is held, which
   * is where the browser's own shortcuts live.
   */
  useEffect(() => {
    const onKey = (e) => {
      const el = e.target;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === "Escape" && el === searchRef.current) {
        if (query) setQuery("");
        else searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [query]);

  // A row expanded near the bottom of the scrollport would open off-screen, so
  // park its top just under the sticky header whenever the panel doesn't fit.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!expanded || !wrap) return;
    const row = Array.from(wrap.querySelectorAll("tr[data-model]"))
      .find((el) => el.dataset.model === expanded);
    const panel = row && row.nextElementSibling;
    if (!panel) return;
    const wrapRect = wrap.getBoundingClientRect();
    const headerH = wrap.querySelector("th") ? wrap.querySelector("th").offsetHeight : 0;
    const delta = row.getBoundingClientRect().top - (wrapRect.top + headerH);
    if (delta < 0 || panel.getBoundingClientRect().bottom > wrapRect.bottom) {
      wrap.scrollBy({ top: delta, behavior: "smooth" });
    }
  }, [expanded]);

  // Esc closes whichever overlay is open.
  useEffect(() => {
    if (!lightbox && !reader) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (lightbox) setLightbox(null);
      else setReader(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, reader]);

  // Buttons are divided by rules rather than gaps, so the last one in a group must
  // drop its divider or it doubles up with the group's own edge.
  const segOf = (on, last) => ({ ...S.seg, ...(last ? { borderRight: "none" } : null), ...(on ? S.segOn : null) });

  // What the folded-away groups are currently doing, for the button that hides them.
  const narrowed = [typeFilter, archFilter, yearFilter].filter((v) => v !== "All")
    .concat(preset === "All" ? [] : [`${preset} cols`]);

  const types = ["All", "Frontier", "Mid", "SLM"];
  const archs = ["All", "Dense", "MoE", "Undisclosed"];
  const weights = ["All", "Open weights", "Proprietary"];
  const years = ["All", ...Array.from(new Set(MODELS.map((m) => m.released.split("/")[0]))).sort()];

  const rows = useMemo(() => {
    let r = MODELS.filter((m) => {
      if (typeFilter !== "All" && m.type !== typeFilter) return false;
      if (archFilter === "Dense" && m.arch !== "Dense") return false;
      if (archFilter === "MoE" && !m.arch.includes("MoE")) return false;
      if (archFilter === "Undisclosed" && m.arch !== "Undisclosed") return false;
      if (weightFilter === "Open weights" && !m.open) return false;
      if (weightFilter === "Proprietary" && m.open) return false;
      if (yearFilter !== "All" && m.released.split("/")[0] !== yearFilter) return false;
      if (query) {
        // Labs punctuate their own names inconsistently — Qwen3.8 against GPT-5.6
        // against Muse Spark 1.2 — so a raw substring match makes finding a model
        // depend on guessing where its lab put the spaces. Compare with the
        // separators removed from both sides; "qwen 3.8" then finds Qwen3.8.
        //
        // The fields searched are exactly the ones the table displays. Searching the
        // notes as well would find more, and every extra hit would be a row with no
        // visible reason to be there; a reader cannot see why "distillation" matched
        // when the word is three clicks away inside a panel.
        //
        // Two fields are added for the reader who arrives with a model in hand rather
        // than a word for it. The Hugging Face repo, because pasting a repo id or its
        // URL is how someone checks whether an open model is here, and a repo name is
        // usually longer than the row's own: "Muse-Spark-Open-816B-A42B" contains
        // "Muse Spark Open", so matching against the name alone could never find it,
        // and the model looked missing from a table that had carried it for days. And
        // the parameter counts, which the table displays, so "816B" finds that row too.
        const q = searchKey(query.trim().replace(/^https?:\/\/(www\.)?huggingface\.co\//i, ""));
        const hit = [m.name, m.provider, m.arch, m.attn, m.license, m.modality, m.type,
          HF_LINKS[m.name], m.params, m.active]
          .some((f) => f && searchKey(f).includes(q));
        if (!hit) return false;
      }
      return true;
    });
    r = [...r].sort((a, b) => {
      let av, bv;
      if (sortKey === "context" || sortKey === "maxOut") {
        av = a[sortKey] == null ? -1 : +a[sortKey];
        bv = b[sortKey] == null ? -1 : +b[sortKey];
      }
      else if (sortKey === "released") {
        const toNum = (s) => { const [y, m] = String(s).split("/").map(Number); return y * 12 + (m - 1); };
        av = toNum(a.released); bv = toNum(b.released);
      }
      // The two versioned columns sort on two keys, index version before score,
      // because each holds two scales and a single numeric sort silently ranks
      // across them. Sorted on the number alone the table opened on Qwen3.8 Max at
      // 58 — top of the atlas only because AA had not re-tested it — while Opus 5
      // at 51 on the current index sat six rows down. That is the same cross-scale
      // comparison the lead marker refuses to make, and the default view is where
      // it misleads most, since it is the order nobody chose. Coding agent went the
      // same way a week later, when AA re-based it from v1.3 to v1.5.
      else if (sortKey === "intel" || sortKey === "codingAgent") {
        // Rank by the version number itself, not just live against everything else:
        // after the v5.1 re-base the column holds four scales, and the superseded
        // ones are no more comparable to each other than to the live one.
        const rank = (m) => (m[sortKey] == null ? -1 : parseFloat(basisOf(m, sortKey)) || 0);
        const ar = rank(a), br = rank(b);
        if (ar !== br) return sortDir === "asc" ? ar - br : br - ar;
        av = a[sortKey] == null ? -1 : a[sortKey];
        bv = b[sortKey] == null ? -1 : b[sortKey];
      }
      else if (sortKey === "agentic" || sortKey === "vision") {
        av = a[sortKey] == null ? -1 : a[sortKey];
        bv = b[sortKey] == null ? -1 : b[sortKey];
      }
      else if (sortKey === "params") { av = paramSort(a.params); bv = paramSort(b.params); }
      else { av = String(a[sortKey]).toLowerCase(); bv = String(b[sortKey]).toLowerCase(); }
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return r;
  }, [sortKey, sortDir, typeFilter, archFilter, weightFilter, yearFilter, query]);

  function toggleSort(key) {
    if (key === sortKey) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      const numericish = ["context", "maxOut", "params", "active"].includes(key);
      setSortDir(numericish ? "desc" : "asc");
    }
  }

  return (
    <div style={S.page}>
      <div style={S.shell}>
        <SiteNav current="table" />

        <header style={S.header}>
          <div style={S.titleRow}>
            <img src={`${import.meta.env.BASE_URL}logo-atlas.png`} alt="" aria-hidden="true" style={S.logo} />
            <h1 style={{ ...S.title, margin: 0 }}>The Model Atlas</h1>
          </div>
        </header>

        <div style={S.controls}>
          <div style={{ ...S.searchWrap, ...(searchFocus ? S.searchWrapOn : null) }}>
            <span aria-hidden="true" style={{ ...S.searchLegend, ...(searchFocus ? S.searchLegendOn : null) }}>
              search
            </span>
            <span aria-hidden="true" style={S.searchPrompt}>&gt;</span>
            {!query && !searchFocus && (
              <span aria-hidden="true" className="atlas-cursor" style={S.searchCursor}>█</span>
            )}
            <input ref={searchRef} data-search style={S.search}
              placeholder="model, lab, architecture, attention, licence…"
              aria-label="Search models" value={query}
              onFocus={() => setSearchFocus(true)} onBlur={() => setSearchFocus(false)}
              onChange={(e) => setQuery(e.target.value)} />
            {query ? (
              <>
                <span style={S.searchCount} data-search-count>{rows.length}/{MODELS.length}</span>
                <button type="button" style={S.searchClear} aria-label="Clear search"
                  onClick={() => { setQuery(""); searchRef.current?.focus(); }}>×</button>
              </>
            ) : (
              // The shortcut is only advertised where it works: pressing it while the
              // field already has focus would type a slash, not focus anything.
              !searchFocus && <span aria-hidden="true" style={S.searchKey}>/</span>
            )}
          </div>
          <div style={S.segGroup}>
            {weights.map((w, i) => (
              <button key={w} onClick={() => setWeightFilter(w)}
                style={segOf(weightFilter === w, i === weights.length - 1)}>{w}</button>
            ))}
          </div>
          {/* Anything set while the panel is shut would otherwise be invisible, so the
              button names it rather than just counting. */}
          <button type="button" data-filters-toggle aria-expanded={filtersOpen}
            aria-label={narrowed.length ? `Filters: ${narrowed.join(", ")}` : "More filters"}
            title="More filters"
            onClick={() => setFiltersOpen((o) => !o)}
            style={{ ...S.moreFilters, ...(narrowed.length ? S.moreFiltersOn : null) }}>
            <FilterIcon />
            {/* The icon alone when nothing is set; the active filters named when
                something is, because a filter you cannot see is a filter you forget
                you applied. */}
            {narrowed.length ? <span>{narrowed.join(" · ")}</span> : null}
            <span aria-hidden="true" style={S.moreCaret}>{filtersOpen ? "−" : "+"}</span>
          </button>
        </div>

        {filtersOpen && (
          <div style={S.filterPanel} data-filter-panel>
            <div style={S.filterRow}>
              <span style={S.filterLabel}>Class</span>
              <div style={S.segGroup}>
                {types.map((t, i) => (
                  <button key={t} onClick={() => setTypeFilter(t)}
                    style={segOf(typeFilter === t, i === types.length - 1)}>{t}</button>
                ))}
              </div>
            </div>
            <div style={S.filterRow}>
              <span style={S.filterLabel}>Architecture</span>
              <div style={S.segGroup}>
                {archs.map((a, i) => (
                  <button key={a} onClick={() => setArchFilter(a)}
                    style={segOf(archFilter === a, i === archs.length - 1)}>{a}</button>
                ))}
              </div>
            </div>
            <div style={S.filterRow}>
              <span style={S.filterLabel}>Released</span>
              <div style={S.segGroup}>
                {years.map((y, i) => (
                  <button key={y} onClick={() => setYearFilter(y)}
                    style={segOf(yearFilter === y, i === years.length - 1)}>{y}</button>
                ))}
              </div>
            </div>
            <div style={S.filterRow}>
              <span style={S.filterLabel}>Columns</span>
              <div style={S.segGroup} data-presets>
                {Object.keys(PRESETS).map((p, i, all) => (
                  <button key={p} onClick={() => setPreset(p)} title={`Show the ${p.toLowerCase()} columns`}
                    style={segOf(preset === p, i === all.length - 1)}>
                    {p === "All" ? "All cols" : p}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {rows.length > 0 && (
          <div style={S.count}>
            {rows.length} model{rows.length !== 1 ? "s" : ""} · tap a row to expand · tick up to {MAX_COMPARE} to compare side by side
          </div>
        )}

        {/* A table with no rows and no explanation reads as a broken page. Say what
            was searched for, and put the way out one tap away. */}
        {rows.length === 0 && (
          <div style={S.empty} data-empty>
            <div style={S.emptyLine}>
              Nothing matches <span style={S.emptyQuery}>{query}</span>
              {narrowed.length ? <> with {narrowed.join(" · ").toLowerCase()} set</> : null}.
            </div>
            <div style={S.emptyHint}>
              Search reads the model, lab, architecture, attention, licence, modality
              and class columns.
            </div>
            <button type="button" style={S.emptyBtn}
              onClick={() => { setQuery(""); searchRef.current?.focus(); }}>
              Clear the search
            </button>
          </div>
        )}

        {/* Presets hide columns with generated CSS rather than by dropping cells from the
            markup. Every row keeps all fifteen cells in the same positions, so the header
            and body cannot drift out of alignment — the one bug this table has actually
            shipped. Detail rows are spared via :not([colspan]). */}
        {hiddenCols.length > 0 && (
          <style>{hiddenCols.map((i) =>
            `#atlas-table > thead > tr > th:nth-child(${i + 1}),` +
            `#atlas-table > tbody > tr > td:not([colspan]):nth-child(${i + 1})` +
            `{display:none}`).join("")}</style>
        )}
        {/* Hidden rather than emptied when nothing matches: a header row standing over
            no rows reads as the table having failed, not as the search having. */}
        <div style={{ ...S.tableWrap, ...(rows.length === 0 ? S.hidden : null) }} ref={wrapRef}>
          <table style={S.table} id="atlas-table">
            <thead>
              <tr>
                {COLUMNS.map((c) => {
                  const active = c.key === sortKey;
                  return (
                    <th key={c.key} onClick={() => toggleSort(c.key)}
                      style={{ ...S.th, textAlign: c.numeric ? "right" : "left",
                        color: active ? "var(--ink)" : "var(--ink-faint)" }}
                      onMouseEnter={c.tip ? (e) => setTip({ text: c.tip, x: e.clientX, y: e.clientY }) : undefined}
                      onMouseMove={c.tip ? (e) => setTip({ text: c.tip, x: e.clientX, y: e.clientY }) : undefined}
                      onMouseLeave={c.tip ? () => setTip(null) : undefined}>
                      <span style={S.thInner}>{c.label}
                        <span style={{ ...S.arrow, opacity: active ? 1 : 0.25 }}>
                          {active ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
                        </span>
                      </span>
                      {c.sub && <span style={S.thSub}>{c.sub}</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => {
                const tc = TYPE_COLORS[m.type];
                const ac = ARCH_COLORS[m.arch] || "var(--fallback)";
                const isOpen = expanded === m.name;
                return (
                  <React.Fragment key={m.name}>
                    <tr onClick={() => setExpanded(isOpen ? null : m.name)}
                      data-model={m.name}
                      className={isOpen ? "atlas-row atlas-row-open" : "atlas-row"}
                      style={{ ...S.tr, background: isOpen ? "var(--row-open)" : i % 2 ? "var(--row-alt)" : "transparent",
                        cursor: "pointer" }}>
                      <td style={{ ...S.td, ...S.modelCell }}>
                        <input
                          type="checkbox"
                          checked={selected.includes(m.name)}
                          disabled={!selected.includes(m.name) && selected.length >= MAX_COMPARE}
                          onChange={() => toggleCompare(m.name)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Select ${m.name} for comparison`}
                          title={
                            selected.includes(m.name) ? "Remove from comparison"
                              : selected.length >= MAX_COMPARE ? `Limit is ${MAX_COMPARE} models`
                              : "Add to comparison"
                          }
                          style={S.compareBox}
                        />
                        <span style={{ ...S.caret, transform: isOpen ? "rotate(90deg)" : "none" }}>▸</span>
                        <span style={S.modelName}>
                          {/* The characters need their own box: the row above is an
                              inline-flex with a gap, and without this each letter
                              would be a flex item with 7px of air after it. */}
                          <span style={S.modelNameText}>
                            <SplitName text={m.name} query={query} />
                          </span>
                          {/* The mark is hidden until the row is hovered, then jumps out
                              of the end of the name. Its slot stays in the layout while
                              invisible: dropping it out of flow would reflow the column
                              on every hover, and a table that twitches under the pointer
                              is worse than one with a little trailing space. --n is the
                              name's length, so the mark lands just after the last
                              character finishes its own wave. */}
                          <span className="atlas-mark" style={{ "--n": m.name.length }}>
                            <ProviderMark provider={m.provider} />
                          </span>
                        </span>
                      </td>
                      {/* The basis has to gate the lead as well as label the cell: a
                          superseded score can equal the live leader numerically
                          without being level with it. */}
                      <ScoreCell value={m.intel}
                        basis={onLiveBasis(m, "intel") ? null : basisOf(m, "intel")}
                        lead={onLiveBasis(m, "intel") && m.intel === LEADERS.intel} />
                      <ScoreCell value={m.codingAgent} via={m.codingAgentVia}
                        basis={onLiveBasis(m, "codingAgent") ? null : basisOf(m, "codingAgent")}
                        lead={onLiveBasis(m, "codingAgent") && m.codingAgent === LEADERS.codingAgent} />
                      <ScoreCell value={m.agentic} lead={m.agentic === LEADERS.agentic} />
                      <ScoreCell value={m.vision} lead={m.vision === LEADERS.vision} unit="%" />
                      <td style={S.td}>
                        <span style={{ ...S.archTag, color: ac }}>{m.arch}</span>
                      </td>
                      {/* Total and active in one cell. They are one fact about a model —
                          how much of it exists against how much of it runs — and reading
                          them as a pair is the only way the sparsity is visible. Active
                          takes the MoE colour exactly when it differs from total, which
                          is what makes a sparse model legible at a glance. */}
                      <td style={S.td}>
                        <span style={S.paramTotal}>{m.params}</span>
                        {m.active !== "—" && m.active !== m.params && (
                          <>
                            {" "}<span style={S.paramSep}>/</span>{" "}
                            <span style={S.paramActive}>{m.active}</span>
                          </>
                        )}
                      </td>
                      <td style={S.td}>
                        {(() => {
                          const info = ATTENTION_INFO[m.attn];
                          return info ? (
                            <span style={S.attnHover}
                              onMouseEnter={(e) => setTip({ text: info.desc, x: e.clientX, y: e.clientY })}
                              onMouseMove={(e) => setTip({ text: info.desc, x: e.clientX, y: e.clientY })}
                              onMouseLeave={() => setTip(null)}>
                              {m.attn}
                            </span>
                          ) : m.attn;
                        })()}
                      </td>
                      <td style={{ ...S.td, ...S.num }} title={m.context == null ? undefined : `${m.context.toLocaleString("en-US")} tokens`}>{fmtTokens(m.context)}</td>
                      <td style={{ ...S.td, ...S.num, ...S.releasedCell }}>{m.released}</td>
                      <td style={S.td}>{m.provider}</td>
                      <td style={S.td}>
                        <span style={{ ...S.pill, color: tc.fg }}>
                          <span style={{ ...S.pillDot, background: tc.dot }} />{m.type}
                        </span>
                      </td>
                      <td style={S.td}>{m.modality}</td>
                      <td style={{ ...S.td, ...S.num }} title={m.maxOut == null ? undefined : `${m.maxOut.toLocaleString("en-US")} tokens`}>{fmtTokens(m.maxOut)}</td>
                      <td style={{ ...S.td, color: m.open ? "var(--open-fg)" : "var(--ink-faint)" }}>{m.license}</td>
                    </tr>
                    {isOpen && (
                      <tr style={{ background: "var(--detail-bg)" }}>
                        <td colSpan={COLUMNS.length} style={S.detailCell}>
                          <div style={{ ...S.detailSticky, width: wrapW || "100%" }}>
                          <div style={S.detailInner}>
                            <div style={S.detailCols}>
                              <div style={S.detailArchCol}>
                                <span style={{ ...S.detailLabel, color: ac }}>Architecture notes</span>
                                {(() => {
                                  // One statement per bullet: a wall of prose is the
                                  // last thing anyone wants to read in a reference table.
                                  const bits = splitNote(m.note);
                                  const LIMIT = 3;
                                  const shown = bits.slice(0, LIMIT);
                                  const rest = bits.length - shown.length;
                                  return (
                                    <>
                                      <ul style={S.noteList}>
                                        {shown.map((b, bi) => (
                                          <li key={bi} style={S.noteItem}>
                                            <span style={S.noteMark} aria-hidden="true" />
                                            <span>{b}</span>
                                          </li>
                                        ))}
                                      </ul>
                                      {rest > 0 && (
                                        <button type="button" style={S.moreBtn}
                                          onClick={(e) => { e.stopPropagation(); setReader(m); }}>
                                          {rest} more {rest === 1 ? "note" : "notes"} <span aria-hidden="true">→</span>
                                        </button>
                                      )}
                                    </>
                                  );
                                })()}
                                {DIAGRAMS[m.name] && (() => {
                                  const d = DIAGRAMS[m.name];
                                  const thumb = `${DIAGRAM_BASE}/images/architectures/thumbnails/${d.slug}.webp`;
                                  const full = `${DIAGRAM_BASE}/images/architectures/${d.slug}.webp`;
                                  const localThumb = `${LOCAL_DIAGRAM_BASE}/thumbnails/${d.slug}.webp`;
                                  const localFull = `${LOCAL_DIAGRAM_BASE}/full/${d.slug}.webp`;
                                  const alt = `Architecture diagram of ${d.title}`;
                                  return (
                                    <div style={S.diagramBlock}>
                                      <span style={{ ...S.detailLabel, color: "var(--ink-faint)" }}>Architecture diagram</span>
                                      <button
                                        type="button"
                                        style={S.diagramBtn}
                                        title="Click to enlarge"
                                        aria-label={`Enlarge ${alt}`}
                                        onClick={(e) => { e.stopPropagation(); setLightbox({ src: full, localSrc: localFull, alt, title: d.title }); }}
                                      >
                                        <img src={thumb} alt={alt} loading="lazy" decoding="async" style={S.diagramImg}
                                          onError={(e) => { if (!e.currentTarget.dataset.fallenBack) { e.currentTarget.dataset.fallenBack = "1"; e.currentTarget.src = localThumb; } }} />
                                        <span style={S.diagramZoom} aria-hidden="true">⤢</span>
                                      </button>
                                      <div style={S.diagramCredit}>
                                        Diagram © <a style={S.creditLink} href={DIAGRAM_CREDIT} target="_blank"
                                          rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>Sebastian Raschka</a>
                                        {" "}· LLM Architecture Gallery
                                      </div>
                                    </div>
                                  );
                                })()}
                                <span style={{ ...S.detailLabel, color: "var(--ink-faint)", marginTop: 16 }}>Sources</span>
                                <div style={S.linkRow}>
                                  <span style={S.linkTag}>Report</span>
                                  {REPORTS[m.name] ? (
                                    <a style={S.link} href={REPORTS[m.name].url} target="_blank" rel="noopener noreferrer">
                                      {REPORTS[m.name].label} ↗
                                    </a>
                                  ) : <span style={S.linkNA}>none published</span>}
                                </div>
                                {m.open && HF_LINKS[m.name] && (
                                  <div style={S.linkRow}>
                                    <span style={S.linkTag}>Weights</span>
                                    <a style={S.link} href={`https://huggingface.co/${HF_LINKS[m.name]}`}
                                      target="_blank" rel="noopener noreferrer">
                                      {HF_LINKS[m.name]} ↗
                                    </a>
                                  </div>
                                )}
                                {(() => {
                                  const posPapers = positionalPapers(m);
                                  if (posPapers.length === 0) return null;
                                  return (
                                    <div style={S.linkRow}>
                                      <span style={S.linkTag} title="Papers behind this model's positional-encoding scheme">
                                        Position
                                      </span>
                                      <span style={S.linkList}>
                                        {posPapers.map((p, pi) => (
                                          <a key={pi} style={S.link} href={p.url} target="_blank" rel="noopener noreferrer">
                                            {p.label} ↗
                                          </a>
                                        ))}
                                      </span>
                                    </div>
                                  );
                                })()}
                                {(() => {
                                  const archPapers = ARCH_PAPERS[m.arch] || [];
                                  const attnPaper = ATTENTION_INFO[m.attn] && ATTENTION_INFO[m.attn].paper;
                                  const all = [...archPapers];
                                  if (attnPaper && !all.some((p) => p.url === attnPaper.url)) all.push(attnPaper);
                                  if (all.length === 0) return null;
                                  return (
                                    <div style={S.linkRow}>
                                      <span style={S.linkTag}>Papers</span>
                                      <span style={S.linkList}>
                                        {all.map((p, pi) => (
                                          <a key={pi} style={S.link} href={p.url} target="_blank" rel="noopener noreferrer">
                                            {p.label} ↗
                                          </a>
                                        ))}
                                      </span>
                                    </div>
                                  );
                                })()}
                              </div>
                              <div style={S.detailTrainCol}>
                                <span style={{ ...S.detailLabel, color: "var(--clay)" }}>
                                  {(() => {
                                    // Never present an inherited pipeline's budgets as this model's own disclosure.
                                    if (m.trainingSource) return "Training pipeline · inherited, not reported";
                                    const tt = totalTokens(m.training);
                                    return tt
                                      ? `Training pipeline · ~${tt.total} disclosed${tt.hasEst ? " (incl. est.)" : ""}`
                                      : "Training pipeline";
                                  })()}
                                </span>
                                {m.trainingSource && (
                                  <div style={S.provenance}>
                                    <span style={S.provenanceTag}>Not this model's own figures</span>
                                    <p style={S.provenanceText}>{m.trainingSource}</p>
                                  </div>
                                )}
                                {m.training ? (
                                  <>
                                  <div style={S.pipeline}>
                                    {m.training.map((st, si) => (
                                      <React.Fragment key={si}>
                                        <div style={S.stage}>
                                          <div style={S.stageHead}>
                                            <span style={S.stageNum}>{si + 1}</span>
                                            <span style={S.stageName}>{st.label}</span>
                                          </div>
                                          {st.tokens && (
                                            <span style={{ ...S.stageTokens, ...(String(st.tokens).startsWith("~") ? S.stageTokensEst : {}) }}>
                                              {st.tokens} tokens{String(st.tokens).startsWith("~") ? " (est.)" : ""}
                                            </span>
                                          )}
                                          <p style={{ ...S.stageDetail, ...(st.detail.length > 190 ? S.clampStage : {}) }}>{st.detail}</p>
                                          {st.curriculum && <span style={S.curriculumFlag}>◆ data curriculum available</span>}
                                        </div>
                                        {si < m.training.length - 1 && <span style={S.pipeArrow}>→</span>}
                                      </React.Fragment>
                                    ))}
                                  </div>
                                  {(m.training.some((st) => st.detail.length > 190 || st.curriculum) ) && (
                                    <button type="button" style={S.moreBtn}
                                      onClick={(e) => { e.stopPropagation(); setReader(m); }}>
                                      Read full pipeline <span aria-hidden="true">→</span>
                                    </button>
                                  )}
                                  </>
                                ) : (
                                  <p style={S.detailNA}>
                                    {m.open
                                      ? "This lab hasn't published a detailed training breakdown or token counts."
                                      : "Closed model — the provider publishes no training stages or token counts."}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <footer style={{ ...S.footer, paddingBottom: selected.length > 0 ? 96 : undefined }}>
          <span>Intelligence — the Artificial Analysis Intelligence Index v5.1, a composite of nine evaluations. Where AA lists a model at several reasoning efforts, the highest-scoring one is shown. AA has re-based this index three times, at v4.3, v5.0 and v5.1, and has re-rated only some of the models here: a figure marked “v5.0 scoring”, “v4.3 scoring” or “v4.1 scoring” was measured on a superseded scale and cannot be compared to an unmarked one, or to a figure on another old scale.</span>
          <span>Coding agent — the Artificial Analysis Coding Agent Index v2.1, which scores a coding agent driving a model rather than the model on its own. The harness is named under every figure, because the same model scores very differently through a different one. As with Intelligence, AA has re-based this index and re-rated only some pairings, so a figure marked with an older version was measured on a superseded scale.</span>
          <span>Agentic — the Artificial Analysis Agentic Index, the average of GDPval-AA v2 and 𝜏³-Banking. Both also count toward Intelligence, so it is that score re-cut for long-horizon tool use, not a second opinion. AA withdrew this composite at the v4.3 re-base and now publishes the underlying evaluations only, so these are the last figures it reported rather than current ones.</span>
          <span>Vision — MMMU-Pro as published by Artificial Analysis, the one vision benchmark it reports per model. It is a single benchmark rather than an index, and none of the three columns above includes a vision evaluation, so a model can lead them and still be blank here.</span>
          <span style={S.copyright}>© 2026 José Vicente Egas López</span>
        </footer>
      </div>
      {tip && (
        <div style={{ ...S.tooltip,
          left: Math.min(tip.x + 14, (typeof window !== "undefined" ? window.innerWidth : 1200) - 360),
          top: tip.y + 16 }}>
          {typeof tip.text === "string" ? tip.text : (
            <>
              <div style={S.tipLead}>{tip.text.lead}</div>
              <ul style={S.tipList}>
                {tip.text.points.map((pt, i) => <li key={i} className="atlas-tip-point" style={S.tipPoint}>{pt}</li>)}
              </ul>
            </>
          )}
        </div>
      )}

      {selected.length > 0 && (
        <div style={S.compareBar} role="region" aria-label="Model comparison tray">
          <div style={S.compareBarInner}>
            <span style={S.compareCount}>
              {selected.length} of {MAX_COMPARE} selected
            </span>
            <div style={S.compareChips}>
              {selected.map((n) => (
                <button key={n} type="button" style={S.compareChip}
                  onClick={() => toggleCompare(n)} title={`Remove ${n}`}>
                  {n} <span aria-hidden="true" style={{ opacity: 0.6 }}>✕</span>
                </button>
              ))}
            </div>
            <div style={S.compareActions}>
              <button type="button" style={S.compareClear} onClick={() => setSelected([])}>
                Clear
              </button>
              <button
                type="button"
                style={{ ...S.compareGo, ...(selected.length < 2 ? S.compareGoOff : {}) }}
                onClick={openCompare}
                disabled={selected.length < 2}
                title={selected.length < 2 ? "Select at least two models" : "Compare selected models"}
              >
                Compare {selected.length >= 2 ? `${selected.length} models` : ""} →
              </button>
            </div>
          </div>
        </div>
      )}

      {reader && (
        <div style={S.lightbox} role="dialog" aria-modal="true"
          aria-label={`${reader.name} — full detail`} onClick={() => setReader(null)}>
          <div style={S.readerInner} onClick={(e) => e.stopPropagation()}>
            <div style={S.readerBar}>
              <div>
                <div style={S.readerEyebrow}>{reader.provider} · {reader.released}</div>
                <h2 style={S.readerTitle}>{reader.name}</h2>
              </div>
              <button type="button" style={S.lightboxClose} onClick={() => setReader(null)} aria-label="Close">✕</button>
            </div>

            <div style={S.readerSection}>
              <span style={{ ...S.detailLabel, color: ARCH_COLORS[reader.arch] || "var(--fallback)" }}>Architecture notes</span>
              <ul style={{ ...S.noteList, marginTop: 4 }}>
                {splitNote(reader.note).map((b, bi) => (
                  <li key={bi} style={{ ...S.noteItem, ...S.noteItemReader }}>
                    <span style={S.noteMark} aria-hidden="true" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            {reader.training && (
              <div style={S.readerSection}>
                <span style={{ ...S.detailLabel, color: CLAY }}>
                  Training pipeline{reader.trainingSource ? " · inherited, not reported" : ""}
                </span>
                {reader.trainingSource && (
                  <div style={S.provenance}>
                    <span style={S.provenanceTag}>Not this model's own figures</span>
                    <p style={S.provenanceText}>{reader.trainingSource}</p>
                  </div>
                )}
                <ol style={S.readerStages}>
                  {reader.training.map((st, si) => (
                    <li key={si} style={S.readerStage}>
                      <div style={S.readerStageHead}>
                        <span style={S.stageNum}>{si + 1}</span>
                        <span style={S.readerStageName}>{st.label}</span>
                        {st.tokens && (
                          <span style={{ ...S.stageTokens, ...(String(st.tokens).startsWith("~") ? S.stageTokensEst : {}), marginBottom: 0 }}>
                            {st.tokens} tokens{String(st.tokens).startsWith("~") ? " (est.)" : ""}
                          </span>
                        )}
                      </div>
                      <p style={S.readerBody}>{st.detail}</p>
                      {st.curriculum && (
                        <div style={S.curriculum}>
                          <span style={S.curriculumLabel}>Data curriculum</span>
                          <p style={S.curriculumText}>{st.curriculum}</p>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div style={S.readerFoot}>
              <span style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                {REPORTS[reader.name] && (
                  <a style={S.creditLink} href={REPORTS[reader.name].url} target="_blank" rel="noopener noreferrer">
                    {REPORTS[reader.name].label} ↗
                  </a>
                )}
                {reader.open && HF_LINKS[reader.name] && (
                  <a style={S.creditLink} href={`https://huggingface.co/${HF_LINKS[reader.name]}`} target="_blank" rel="noopener noreferrer">
                    {HF_LINKS[reader.name]} ↗
                  </a>
                )}
              </span>
              <span style={{ color: INK_FAINT }}>Press Esc to close</span>
            </div>
          </div>
        </div>
      )}

      {lightbox && (
        <div
          style={S.lightbox}
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.alt}
          onClick={() => setLightbox(null)}
        >
          <div style={S.lightboxInner} onClick={(e) => e.stopPropagation()}>
            <div style={S.lightboxBar}>
              <span style={S.lightboxTitle}>{lightbox.title}</span>
              <button type="button" style={S.lightboxClose} onClick={() => setLightbox(null)} aria-label="Close diagram">
                ✕
              </button>
            </div>
            <img src={lightbox.src} alt={lightbox.alt} style={S.lightboxImg}
              onError={(e) => { if (lightbox.localSrc && !e.currentTarget.dataset.fallenBack) { e.currentTarget.dataset.fallenBack = "1"; e.currentTarget.src = lightbox.localSrc; } }} />
            <div style={S.lightboxCredit}>
              Diagram © <a style={S.creditLink} href={DIAGRAM_CREDIT} target="_blank" rel="noopener noreferrer">
                Sebastian Raschka
              </a>{" "}· LLM Architecture Gallery · press Esc to close
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ===== Theme: near-black surfaces, electric blue accent, grotesque display =====
export const mono = "ui-monospace, 'SF Mono', 'Cascadia Code', Menlo, monospace";
/**
 * One neutral grotesque for the whole page, controls included, set tight.
 *
 * These are all fonts a reader already has. The face this theme is modelled on is
 * a licensed squeezed grotesque, and buying it would mean shipping a webfont: this
 * site deliberately makes no third-party requests at runtime and hosts no binaries
 * it does not need. Helvetica Neue is the closest thing already installed, and the
 * tight negative tracking on the display sizes does most of the work anyway — the
 * squeeze reads as tracking long before it reads as a different typeface.
 */
export const display = "'Helvetica Neue', Helvetica, Inter, 'Segoe UI', Arial, sans-serif";
const CLAY = "var(--clay)";      // the one spot colour: a proof-correction red
const CLAY_SOFT = "var(--clay-soft)"; // soft tint of it
const PAPER = "var(--paper)";     // the page
const CARD = "var(--card)";      // same as the page; nothing here is raised
const INK = "var(--ink)";       // primary text
const INK_SOFT = "var(--ink-soft)";  // secondary text
const INK_FAINT = "var(--ink-faint)"; // tertiary
const LINE = "var(--line)";      // hairline border
const LINE_SOFT = "var(--line-soft)";
export const S = {
  // Transparent on purpose: the fixed parallax field behind the app paints the
  // page colour, and a solid background here would cover it.
  page: { background: "transparent", minHeight: "100vh", padding: "40px 22px", color: INK,
    fontFamily: display },
  shell: { maxWidth: 1240, margin: "0 auto" },
  header: { marginBottom: 26 },
  eyebrow: { fontFamily: mono, fontSize: 11.5, letterSpacing: "0.04em", textTransform: "uppercase",
    color: CLAY, marginBottom: 14 },
  titleRow: { display: "flex", alignItems: "center", gap: 16, margin: "0 0 14px", flexWrap: "wrap" },
  // Decorative: the adjacent <h1> already carries the name, so the img is aria-hidden.
  // The mark is wider than tall, so it is sized to sit against the cap height of
  // the title rather than to a square box.
  logo: { width: "clamp(62px, 9vw, 104px)", height: "auto", flexShrink: 0, display: "block",
    borderRadius: 0 },
  title: { fontFamily: display, fontSize: "clamp(38px, 7vw, 76px)", fontWeight: 500, letterSpacing: "-0.035em",
    margin: "0 0 14px", lineHeight: 1.02, color: INK },
  sub: { color: INK_SOFT, fontSize: 15.5, lineHeight: 1.6, maxWidth: 700, margin: 0 },
  controls: { display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 },
  // Underlined rather than boxed: a rule under a field is the form convention, and
  // it removes one more rectangle from a page that had a great many.
  // A terminal prompt, boxed, with its label cut into the top rule the way a
  // fieldset legend sits in its border. Everything inside is monospace: the whole
  // point of the old-school register is that the field looks like somewhere you
  // type commands rather than somewhere you fill in a form.
  searchWrap: { position: "relative", display: "flex", alignItems: "center", gap: 8,
    flex: "1 1 300px", minWidth: 240, padding: "9px 11px", border: `1px solid ${LINE}`,
    borderRadius: 0, background: "transparent", transition: "border-color 120ms ease" },
  searchWrapOn: { borderColor: CLAY },
  searchLegend: { position: "absolute", top: -7, left: 9, padding: "0 5px",
    background: PAPER, fontFamily: mono, fontSize: 9, letterSpacing: "0.14em",
    textTransform: "uppercase", color: INK_FAINT, transition: "color 120ms ease" },
  searchLegendOn: { color: CLAY },
  searchPrompt: { fontFamily: mono, fontSize: 13, lineHeight: 1, color: CLAY },
  searchCursor: { fontFamily: mono, fontSize: 12, lineHeight: 1, color: CLAY,
    marginLeft: -3, animation: "atlas-blink 1.1s step-end infinite" },
  search: { background: "transparent", border: "none", borderRadius: 0, padding: 0,
    color: INK, fontSize: 13, flex: 1, minWidth: 0, outline: "none", fontFamily: mono,
    letterSpacing: "0.01em", caretColor: CLAY },
  searchCount: { fontFamily: mono, fontSize: 11, color: INK_FAINT,
    fontVariantNumeric: "tabular-nums" },
  searchClear: { background: "transparent", border: "none", cursor: "pointer", padding: "0 2px",
    fontFamily: mono, fontSize: 16, lineHeight: 1, color: INK_FAINT },
  // A key cap, sized like one. Hidden on focus, where pressing it would type it.
  searchKey: { fontFamily: mono, fontSize: 10, color: INK_FAINT, border: `1px solid ${LINE}`,
    borderRadius: 0, padding: "1px 6px", lineHeight: 1.4 },
  mark: { background: CLAY_SOFT, color: "inherit", padding: "0 1px", borderRadius: 2 },
  hidden: { display: "none" },
  empty: { border: `1px solid ${LINE}`, background: CARD, padding: "26px 24px", marginBottom: 20 },
  emptyLine: { fontSize: 16, color: INK, marginBottom: 7 },
  emptyQuery: { fontFamily: mono, fontSize: 14, color: CLAY },
  emptyHint: { fontSize: 13, color: INK_FAINT, marginBottom: 16, maxWidth: 520, lineHeight: 1.6 },
  emptyBtn: { background: "transparent", border: `1px solid ${LINE}`, borderRadius: 0,
    padding: "7px 15px", cursor: "pointer", fontFamily: mono, fontSize: 10.5,
    letterSpacing: "0.03em", textTransform: "uppercase", color: INK_SOFT },
  // Wraps because the widest group (the column presets) is itself wider than a
  // 380px screen; without this the whole page picks up a horizontal scrollbar.
  segGroup: { display: "inline-flex", flexWrap: "wrap", background: "transparent",
    border: `1px solid ${LINE}`, borderRadius: 0, padding: 0 },
  seg: { background: "transparent", border: "none", borderRight: `1px solid ${LINE}`,
    color: INK_SOFT, padding: "6px 13px", fontSize: 13, borderRadius: 0, cursor: "pointer",
    fontWeight: 400, whiteSpace: "nowrap", fontFamily: display },
  segOn: { background: "var(--accent-fill)", color: "var(--on-clay)" },
  moreFilters: { display: "inline-flex", alignItems: "center", gap: 8, background: "transparent",
    border: "none", borderBottom: `1px solid ${LINE}`, borderRadius: 0, padding: "7px 2px",
    fontFamily: mono, fontSize: 11.5, letterSpacing: "0.03em", textTransform: "uppercase",
    color: INK_FAINT, cursor: "pointer", whiteSpace: "nowrap" },
  moreFiltersOn: { color: CLAY, borderBottomColor: CLAY },
  moreCaret: { fontFamily: mono, fontSize: 13, lineHeight: 1 },
  filterPanel: { display: "flex", flexDirection: "column", gap: 10, marginBottom: 16,
    paddingLeft: 14, borderLeft: `2px solid ${LINE}` },
  filterRow: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" },
  filterLabel: { fontFamily: mono, fontSize: 10.5, letterSpacing: "0.03em",
    textTransform: "uppercase", color: INK_FAINT, minWidth: 92 },
  count: { fontFamily: mono, fontSize: 12, color: INK_FAINT, marginBottom: 10 },
  // The table is its own scrollport in both directions: 66 rows would otherwise
  // push the footer a couple of screens down the page. No box around it: a printed
  // table is delimited by its rules, not by a frame, and the scrollport does not
  // need to announce itself.
  tableWrap: { overflow: "auto", maxHeight: "clamp(380px, 72vh, 900px)",
    borderBottom: `2px solid ${INK}`, background: CARD },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 1180 },
  // Booktabs: a heavy rule above the header, a light one below it, a heavy one under
  // the last row, and no vertical rules anywhere. borderCollapse paints a cell's
  // border on the table rather than the cell, so a sticky header's own borders
  // scroll away with the rows — both of its rules are inset shadows instead.
  th: { padding: "13px 12px 9px", fontWeight: 400, fontSize: 11, cursor: "pointer", userSelect: "none",
    fontFamily: mono, letterSpacing: "0.03em", textTransform: "uppercase",
    boxShadow: `inset 0 2px 0 ${INK}, inset 0 -1px 0 ${INK}`,
    position: "sticky", top: 0, zIndex: 2, background: CARD,
    whiteSpace: "nowrap", color: INK_SOFT },
  modelName: { display: "inline-flex", alignItems: "center", gap: 7 },
  modelNameText: { display: "inline-block", whiteSpace: "nowrap" },
  paramTotal: { color: INK },
  paramSep: { color: "var(--dim)", margin: "0 5px", fontFamily: mono, fontSize: 11 },
  paramActive: { fontVariantNumeric: "tabular-nums", color: "var(--arch-moe)" },
  compareBox: { width: 14, height: 14, marginRight: 9, cursor: "pointer", flexShrink: 0,
    accentColor: CLAY, verticalAlign: "middle" },
  // Fixed tray so the selection survives scrolling a 56-row table.
  compareBar: { position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 60,
    background: CARD, borderTop: `1px solid ${LINE}`, boxShadow: "0 -6px 18px rgba(0,0,0,0.08)",
    padding: "12px 22px" },
  compareBarInner: { maxWidth: 1240, margin: "0 auto", display: "flex", alignItems: "center",
    gap: 14, flexWrap: "wrap" },
  compareCount: { fontFamily: mono, fontSize: 11, letterSpacing: "0.03em",
    textTransform: "uppercase", color: INK_FAINT, flexShrink: 0 },
  compareChips: { display: "flex", gap: 7, flexWrap: "wrap", flex: "1 1 auto", minWidth: 0 },
  compareChip: { display: "inline-flex", alignItems: "center", gap: 7, background: "var(--detail-bg)",
    border: `1px solid ${LINE}`, borderRadius: 0, padding: "5px 11px", cursor: "pointer",
    fontSize: 12.5, color: INK, fontFamily: display },
  compareActions: { display: "flex", gap: 9, flexShrink: 0, alignItems: "center" },
  compareClear: { background: "transparent", border: "none", cursor: "pointer",
    fontFamily: mono, fontSize: 11, letterSpacing: "0.03em", textTransform: "uppercase",
    color: INK_FAINT, padding: "8px 6px" },
  compareGo: { background: "var(--accent-fill)", color: "var(--on-clay)", border: "none", borderRadius: 0,
    padding: "9px 18px", cursor: "pointer", fontFamily: mono, fontSize: 11.5,
    letterSpacing: "0.03em", textTransform: "uppercase", fontWeight: 600 },
  compareGoOff: { opacity: 0.42, cursor: "not-allowed" },
  thInner: { display: "inline-flex", alignItems: "center", gap: 5 },
  // Attribution for the Intelligence column, sitting under its header label.
  thSub: { display: "block", fontFamily: mono, fontSize: 9, letterSpacing: "0.02em",
    textTransform: "none", color: INK_FAINT, fontWeight: 400, marginTop: 2, cursor: "help" },
  arrow: { fontFamily: mono, fontSize: 11 },
  tr: { transition: "background 0.1s" },
  td: { padding: "12px 12px", borderBottom: `1px solid ${LINE_SOFT}`, color: INK, whiteSpace: "nowrap",
    verticalAlign: "middle" },
  modelCell: { fontWeight: 600, color: INK },
  releasedCell: { color: INK_SOFT, fontSize: 12.5 },
  caret: { display: "inline-block", marginRight: 8, color: CLAY, fontSize: 10, transition: "transform 0.15s", verticalAlign: "middle" },
  num: { textAlign: "right", fontFamily: mono, fontVariantNumeric: "tabular-nums", color: INK },
  intelWrap: { display: "inline-flex", alignItems: "center", gap: 8, minWidth: 92 },
  // The meter is a Windows 95 progress bar: a sunken trough — dark bevel on the
  // top and left, light on the bottom and right — filled with solid blocks that
  // have the trough showing between them.
  //
  // The blocks are drawn as a repeating gradient over an exact-width fill rather
  // than by rounding the score into whole lit blocks, so a 63 is still exactly 63%
  // of the track long with the last block clipped mid-stride. The retro reading
  // costs no precision, which quantising into ten segments would have.
  intelTrack: { position: "relative", width: 58, height: 11, borderRadius: 0,
    background: "var(--meter-trough)", padding: 1, flexShrink: 0, boxSizing: "border-box",
    borderTop: "1px solid var(--meter-shadow)", borderLeft: "1px solid var(--meter-shadow)",
    borderRight: "1px solid var(--meter-highlight)", borderBottom: "1px solid var(--meter-highlight)",
    overflow: "hidden" },
  intelFill: { position: "absolute", left: 1, top: 1, bottom: 1, borderRadius: 0,
    backgroundImage: "repeating-linear-gradient(90deg, transparent 0 5px, var(--meter-trough) 5px 7px)" },
  intelVal: { fontFamily: mono, fontSize: 12, fontVariantNumeric: "tabular-nums", color: INK, minWidth: 18 },
  intelValLead: { color: "var(--meter-lead)" },
  intelNA: { fontFamily: mono, fontSize: 12, color: INK_FAINT },
  // The harness that produced the coding-agent figure, printed under it: the score
  // belongs to the pair, and a bare number would read as a property of the model.
  viaTag: { display: "block", fontFamily: mono, fontSize: 9, letterSpacing: "0.02em",
    color: INK_FAINT, marginTop: 3, whiteSpace: "nowrap" },
  pill: { display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600 },
  pillDot: { width: 6, height: 6, borderRadius: "50%", display: "inline-block" },
  // No box. The colour already says which family this is, the legend above says what
  // the colours mean, and a rectangle drawn 66 times down a column is pure furniture.
  archTag: { fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap" },
  detailCell: { padding: 0, borderBottom: `1px solid ${LINE}` },
  // Pinned to the left edge of the scrollport so the panel stays put while the
  // table scrolls sideways underneath it. Width is set from the wrapper at runtime.
  // zIndex below the header's: this row sits after <thead> in the DOM, so
  // without it the panel would paint over the sticky header on vertical scroll.
  detailSticky: { position: "sticky", left: 0, zIndex: 1 },
  diagramBlock: { marginTop: 16 },
  diagramBtn: { display: "block", padding: 0, border: `1px solid ${LINE}`, borderRadius: 0,
    background: CARD, cursor: "zoom-in", overflow: "hidden", position: "relative",
    width: "100%", maxWidth: 300, lineHeight: 0 },
  diagramImg: { width: "100%", height: "auto", display: "block" },
  diagramZoom: { position: "absolute", right: 7, bottom: 7, width: 24, height: 24,
    display: "grid", placeItems: "center", borderRadius: 0, fontSize: 12,
    background: "var(--card)", border: `1px solid ${LINE}`, color: INK_SOFT, lineHeight: 1 },
  diagramCredit: { fontSize: 11, color: INK_FAINT, marginTop: 7, lineHeight: 1.5 },
  creditLink: { color: INK_SOFT, textDecoration: "underline", textUnderlineOffset: 2 },
  lightbox: { position: "fixed", inset: 0, zIndex: 100, background: "rgba(20,19,17,0.72)",
    display: "flex", alignItems: "center", justifyContent: "center", padding: 20, cursor: "zoom-out" },
  // Reading view: generous measure and leading so long stage text is comfortable.
  readerInner: { background: CARD, border: `1px solid ${LINE}`, borderRadius: 0,
    padding: "26px 30px 24px", width: "min(760px, 94vw)", maxHeight: "92vh",
    overflow: "auto", cursor: "auto", boxShadow: "0 18px 50px rgba(0,0,0,0.35)" },
  readerBar: { display: "flex", alignItems: "flex-start", justifyContent: "space-between",
    gap: 18, marginBottom: 22, paddingBottom: 18, borderBottom: `1px solid ${LINE}` },
  readerEyebrow: { fontFamily: mono, fontSize: 10.5, letterSpacing: "0.03em",
    textTransform: "uppercase", color: INK_FAINT, marginBottom: 6 },
  readerTitle: { fontFamily: display, fontSize: 27, fontWeight: 500, margin: 0,
    color: INK, letterSpacing: "-0.01em", lineHeight: 1.15 },
  readerSection: { marginBottom: 26 },
  readerBody: { margin: "0 0 0", fontSize: 14.5, lineHeight: 1.8, color: INK,
    maxWidth: "68ch", letterSpacing: "0.002em" },
  readerStages: { listStyle: "none", margin: "4px 0 0", padding: 0,
    display: "flex", flexDirection: "column", gap: 22 },
  readerStage: { paddingLeft: 0 },
  readerStageHead: { display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap", marginBottom: 9 },
  readerStageName: { fontSize: 15, fontWeight: 650, color: INK },
  curriculum: { marginTop: 11, padding: "11px 14px", background: "var(--detail-bg)",
    border: `1px solid ${LINE_SOFT}`, borderRadius: 0, borderLeft: `2px solid ${CLAY}` },
  curriculumLabel: { display: "block", fontFamily: mono, fontSize: 9.5, letterSpacing: "0.03em",
    textTransform: "uppercase", color: CLAY, marginBottom: 5 },
  curriculumText: { margin: 0, fontSize: 13, lineHeight: 1.7, color: INK_SOFT, maxWidth: "66ch" },
  readerFoot: { display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center",
    justifyContent: "space-between", paddingTop: 16, borderTop: `1px solid ${LINE}`,
    fontSize: 12, color: INK_SOFT },
  lightboxInner: { background: CARD, border: `1px solid ${LINE}`, borderRadius: 0, padding: 14,
    maxWidth: "min(1100px, 96vw)", maxHeight: "94vh", overflow: "auto", cursor: "auto",
    boxShadow: "0 18px 50px rgba(0,0,0,0.35)" },
  lightboxBar: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, marginBottom: 10 },
  lightboxTitle: { fontFamily: mono, fontSize: 12, letterSpacing: "0.03em", textTransform: "uppercase", color: INK_SOFT },
  lightboxClose: { background: "transparent", border: `1px solid ${LINE}`, borderRadius: 0,
    width: 28, height: 28, cursor: "pointer", color: INK_SOFT, fontSize: 13, lineHeight: 1, flexShrink: 0 },
  lightboxImg: { display: "block", maxWidth: "100%", height: "auto", borderRadius: 0 },
  lightboxCredit: { fontSize: 11, color: INK_FAINT, marginTop: 10, lineHeight: 1.5 },
  detailInner: { padding: "18px 18px 22px 34px", boxSizing: "border-box" },
  detailCols: { display: "flex", flexWrap: "wrap", gap: 30, alignItems: "flex-start" },
  detailArchCol: { flex: "1 1 280px", minWidth: 260, maxWidth: 460 },
  detailTrainCol: { flex: "2 1 480px", minWidth: 300 },
  detailLabel: { fontFamily: mono, fontSize: 10.5, letterSpacing: "0.03em", textTransform: "uppercase",
    fontWeight: 700, display: "block", marginBottom: 10 },
  detailText: { margin: 0, fontSize: 14, lineHeight: 1.78, color: INK, letterSpacing: "0.002em" },
  // Architecture notes as separate statements rather than one block of prose.
  noteList: { listStyle: "none", margin: 0, padding: 0, display: "flex",
    flexDirection: "column", gap: 11 },
  noteItem: { display: "flex", gap: 11, alignItems: "flex-start", fontSize: 13.5,
    lineHeight: 1.72, color: INK, letterSpacing: "0.002em" },
  noteItemReader: { fontSize: 14.5, lineHeight: 1.8, maxWidth: "68ch" },
  noteMark: { width: 5, height: 5, borderRadius: "50%", background: CLAY,
    flexShrink: 0, marginTop: "0.55em", opacity: 0.75 },
  // Collapsed previews: keep the panel scannable, full text lives in the reader.
  clampNote: { display: "-webkit-box", WebkitLineClamp: 7, WebkitBoxOrient: "vertical",
    overflow: "hidden" },
  clampStage: { display: "-webkit-box", WebkitLineClamp: 5, WebkitBoxOrient: "vertical",
    overflow: "hidden" },
  moreBtn: { marginTop: 12, display: "inline-flex", alignItems: "center", gap: 7,
    background: "transparent", border: `1px solid ${LINE}`, borderRadius: 0,
    padding: "7px 15px", cursor: "pointer", fontFamily: mono, fontSize: 10.5,
    letterSpacing: "0.03em", textTransform: "uppercase", color: INK_SOFT },
  attnHover: { borderBottom: `1px dotted ${INK_FAINT}`, cursor: "help" },
  tooltip: { position: "fixed", zIndex: 50, maxWidth: 340, background: INK,
    border: "none", borderRadius: 0, padding: "11px 13px 12px",
    fontSize: 12.5, lineHeight: 1.5, color: "var(--paper)", pointerEvents: "none",
    boxShadow: "0 6px 20px rgba(20,18,14,0.18)" },
  // A column tip is a definition, not an essay: one line saying what the number is,
  // then the parts as separate points. The wall of prose it replaced said the same
  // things in the same order and nobody could find any of them.
  tipLead: { fontSize: 12.5, lineHeight: 1.45, marginBottom: 7 },
  tipList: { margin: 0, padding: 0, listStyle: "none" },
  tipPoint: { position: "relative", paddingLeft: 12, marginTop: 4, fontSize: 11.5,
    lineHeight: 1.45, opacity: 0.86 },
  linkRow: { display: "flex", gap: 9, alignItems: "baseline", marginTop: 8, fontSize: 12.5, lineHeight: 1.5 },
  linkTag: { fontFamily: mono, fontSize: 10, letterSpacing: "0.03em", textTransform: "uppercase",
    color: INK_FAINT, flexShrink: 0, paddingTop: 1, minWidth: 44 },
  linkList: { display: "flex", flexDirection: "column", gap: 4 },
  link: { color: CLAY, textDecoration: "none", borderBottom: `1px solid ${CLAY_SOFT}` },
  linkNA: { color: INK_FAINT, fontStyle: "italic" },
  detailNA: { margin: 0, fontSize: 13.5, lineHeight: 1.6, color: INK_SOFT, fontStyle: "italic" },
  pipeline: { display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 10 },
  stage: { flex: "1 1 210px", minWidth: 200, maxWidth: 310, background: CARD,
    border: `1px solid ${LINE}`, borderRadius: 0, padding: "14px 16px 16px" },
  stageHead: { display: "flex", alignItems: "center", gap: 7, marginBottom: 8 },
  stageNum: { fontFamily: mono, fontSize: 11, fontWeight: 700, color: "var(--on-clay)", background: "var(--accent-fill)",
    width: 18, height: 18, borderRadius: "50%", display: "inline-flex", alignItems: "center",
    justifyContent: "center", flexShrink: 0 },
  stageName: { fontSize: 13, fontWeight: 650, color: INK, lineHeight: 1.2 },
  stageTokens: { display: "inline-block", fontFamily: mono, fontSize: 11.5, fontWeight: 700,
    color: "var(--tok-ok-fg)", background: "var(--tok-ok-bg)", border: "1px solid var(--tok-ok-line)", borderRadius: 0,
    padding: "1px 6px", marginBottom: 6 },
  stageTokensEst: { color: "var(--tok-est-fg)", background: "var(--tok-est-bg)", border: "1px solid var(--tok-est-line)" },
  stageDetail: { margin: 0, fontSize: 12.5, lineHeight: 1.72, color: INK_SOFT },
  curriculumFlag: { display: "block", marginTop: 8, fontFamily: mono, fontSize: 9.5,
    letterSpacing: "0.04em", color: CLAY },
  // Shown when a pipeline is borrowed from a predecessor: has to read as a warning,
  // not as this model's own disclosure.
  provenance: { margin: "0 0 14px", padding: "12px 15px", borderRadius: 0,
    background: "var(--tok-est-bg)", border: `1px solid var(--tok-est-line)`,
    borderLeft: `3px solid var(--tok-est-fg)` },
  provenanceTag: { display: "block", fontFamily: mono, fontSize: 9.5, letterSpacing: "0.03em",
    textTransform: "uppercase", color: "var(--tok-est-fg)", marginBottom: 6, fontWeight: 700 },
  provenanceText: { margin: 0, fontSize: 12.5, lineHeight: 1.7, color: INK_SOFT, maxWidth: "68ch" },
  pipeArrow: { display: "flex", alignItems: "center", color: CLAY, fontSize: 16, fontWeight: 700 },
  copyright: { marginTop: 6, paddingTop: 12, borderTop: `1px solid ${LINE_SOFT}`,
    fontFamily: mono, fontSize: 11.5, color: INK_FAINT, letterSpacing: "0.02em" },
  footer: { marginTop: 30, display: "flex", flexDirection: "column", gap: 5,
    fontSize: 11.5, color: INK_FAINT, lineHeight: 1.55 },
};
