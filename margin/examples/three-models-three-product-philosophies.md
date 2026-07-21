# Three Models, Three Product Philosophies

The least interesting way to compare frontier models is to line up their benchmark scores and crown a winner. It is also the way the companies selling them would most like us to think.

A benchmark produces a number. A number travels well: onto a launch slide, into a screenshot, across a social feed. What it does not tell you is what kind of product the model wants to become. That question now matters more than a few points on a coding test, because the leading models are no longer interchangeable text engines. They come with different ideas about cost, control, patience, and the proper relationship between a user and a machine that can act on the user’s behalf.

The new trio makes the split unusually clear. [GPT‑5.6 Sol](https://openai.com/index/gpt-5-6/) is a general-purpose professional system built to finish difficult work efficiently. [Claude Fable 5](https://www.anthropic.com/claude/fable) is a patient, premium-priced agent designed to stay with ambitious work for days. [Kimi K3](https://www.kimi.com/blog/kimi-k3) is a 2.8-trillion-parameter argument that frontier capability should also be open infrastructure.

Those are not three versions of the same proposition. They are three propositions.

## Sol: intelligence as leverage

OpenAI’s pitch for Sol is not simply that it is smarter. The company keeps returning to useful work per token, time, and dollar. Sol sits at the top of a three-model family, above Terra and Luna, and exposes effort as something the user can choose. At the high end, its `ultra` setting coordinates multiple agents across parallel workstreams. In the API it costs $5 per million input tokens and $30 per million output tokens.

That combination says a lot. Sol is meant to be the engine inside a workbench: Codex, ChatGPT Work, the API, and whatever developers build on top. The model is expensive enough to reserve for consequential work, but cheap enough that OpenAI can argue about throughput rather than ceremony. Its unit of value is the completed artifact—a patch, a deck, a research memo—not the conversation that preceded it.

This is the most software-like vision of the three. The model should be fast, inspect the environment, use tools, divide work, and hand back something finished.

## Fable: intelligence as judgment

Anthropic describes Fable 5 in more human terms: thorough, proactive, and able to test its own work. The defining promise is duration. Fable is intended for large migrations, asynchronous agents, document-heavy analysis, and projects a team can hand off rather than supervise one step at a time.

The price reinforces the positioning. At $10 per million input tokens and $50 per million output tokens, Fable costs twice as much as Sol on input and two-thirds more on output. Anthropic is not presenting it as a background utility. It is presenting it as the model you assign when the job is important enough to justify sustained attention.

Fable’s safeguards are part of the product, too. Anthropic says some sensitive cyber and biological requests may fall back to a less capable model unless the customer is in a trusted-access program. That can be read as a limitation, because it is one. It can also be read as a declaration that judgment includes deciding which work not to do.

The Fable proposition is that a frontier model should feel less like a function call and more like a senior collaborator: slower to delegate to, more expensive to keep around, and trusted with a wider span of the project.

#[research Compare GPT-5.6 Sol, Claude Fable 5, and Kimi K3 using only official vendor sources. Include API input and output prices per million tokens, context window, product availability, model-weight status as of July 20 2026, and the vendor’s stated strongest use cases. Format as a compact table and distinguish released facts from announced future plans.]

## Kimi: intelligence as infrastructure

Kimi K3 is the outlier, and its own launch post is refreshingly direct about it. Moonshot says K3 still trails Sol and Fable overall and has a noticeable gap in user experience. Then it makes the more important claim: K3 is the first open model at this scale, with 2.8 trillion parameters, native vision, and a one-million-token context window. The full weights are promised for July 27.

Its architecture is built around extreme sparsity—16 active experts out of 896—and its API price is correspondingly aggressive: $3 per million cache-miss input tokens and $15 per million output tokens, with cache-hit input at thirty cents. Kimi is trying to make “frontier” describe an ecosystem, not merely a hosted service.

That changes what a buyer is buying. With Sol or Fable, the vendor remains part of every call. Pricing, policy, product availability, and model updates are continuing facts of the relationship. Open weights do not eliminate operational difficulty—K3 recommends supernode configurations with at least 64 accelerators—but they create another kind of possibility. A capable organization can inspect, adapt, and eventually run the model on terms that are not defined entirely by an API provider.

The tradeoff is right there in Kimi’s candid limitations. Open infrastructure can be more demanding. Harness compatibility matters. The model may improvise too freely unless its boundaries are made explicit. A product polished for everyone and a system malleable by experts are not the same thing.

## The choice behind the choice

Most people should not choose a model by ideology. They should choose the one that does their work best. But “best” is already becoming inseparable from product philosophy.

Do you want the model that treats every token and tool call as part of an efficiency problem? The one designed to hold a difficult assignment for days? Or the one whose deepest promise is that you may eventually possess and modify the machinery yourself?

Benchmarks can tell us whether a model is capable enough to enter the conversation. They cannot settle what kind of relationship we want after it gets there.

That is the frontier now: not one finish line, but three directions.

Sources:

1. [OpenAI — GPT‑5.6: Frontier intelligence that scales with your ambition](https://openai.com/index/gpt-5-6/)
2. [OpenAI API — GPT‑5.6 Sol model](https://developers.openai.com/api/docs/models/gpt-5.6-sol)
3. [Anthropic — Claude Fable 5](https://www.anthropic.com/claude/fable)
4. [Moonshot AI — Kimi K3: Open Frontier Intelligence](https://www.kimi.com/blog/kimi-k3)
