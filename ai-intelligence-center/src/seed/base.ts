export interface ProviderSeed { id: string; name: string; website: string; docs: string | null }
const p = (id: string, name: string, website: string, docs: string | null): ProviderSeed => ({ id, name, website, docs })

export const PROVIDERS: ProviderSeed[] = [
  p('openai', 'OpenAI', 'https://openai.com', 'https://platform.openai.com/docs/'), p('anthropic', 'Anthropic', 'https://www.anthropic.com', 'https://platform.claude.com/docs/'),
  p('google', 'Google', 'https://deepmind.google', 'https://ai.google.dev/gemini-api/docs'), p('meta', 'Meta', 'https://ai.meta.com', 'https://www.llama.com/docs/'),
  p('xai', 'xAI', 'https://x.ai', 'https://docs.x.ai'), p('mistral', 'Mistral AI', 'https://mistral.ai', 'https://docs.mistral.ai'),
  p('deepseek', 'DeepSeek', 'https://www.deepseek.com', 'https://api-docs.deepseek.com'), p('alibaba', 'Alibaba (Qwen)', 'https://qwen.ai', 'https://www.alibabacloud.com/help/en/model-studio/'),
  p('moonshot', 'Moonshot AI', 'https://www.moonshot.ai', 'https://platform.moonshot.ai/docs'), p('microsoft', 'Microsoft', 'https://www.microsoft.com/ai', 'https://learn.microsoft.com/azure/ai-foundry/'),
  p('nvidia', 'NVIDIA', 'https://www.nvidia.com/ai', 'https://docs.api.nvidia.com'), p('cohere', 'Cohere', 'https://cohere.com', 'https://docs.cohere.com'),
  p('ai21', 'AI21 Labs', 'https://www.ai21.com', 'https://docs.ai21.com'), p('zhipu', 'Zhipu AI (Z.ai)', 'https://z.ai', 'https://docs.z.ai'),
  p('bytedance', 'ByteDance Seed', 'https://seed.bytedance.com', null), p('amazon', 'Amazon', 'https://aws.amazon.com/nova/', 'https://docs.aws.amazon.com/nova/'),
]

export interface TopicSeed { slug: string; name: string; scope: 'specifiek' | 'algemeen'; area: 'openai' | 'modellen' | 'algemeen' | 'focus'; keywords: string[]; description?: string }
const t = (slug: string, name: string, scope: TopicSeed['scope'], area: TopicSeed['area'], keywords: string, description?: string): TopicSeed => ({ slug, name, scope, area, keywords: keywords.split('|'), description })

/** Onderwerpen met area 'openai' tellen alleen bij berichten die over OpenAI of ChatGPT gaan. Zie server/sync/link.ts. */
export const TOPICS: TopicSeed[] = [
  t('chatgpt-algemeen', 'ChatGPT algemeen', 'specifiek', 'openai', 'chatgpt'),
  t('gpt-modellen', 'GPT-modellen', 'specifiek', 'openai', 'gpt-*|gpt-oss|o1|o3|o4-mini|codex'),
  t('chatgpt-agents', 'ChatGPT Agents', 'specifiek', 'openai', 'agent|agents|agent mode|operator|agentkit|agentic'),
  t('chatgpt-deep-research', 'Deep Research', 'specifiek', 'openai', 'deep research'),
  t('chatgpt-voice', 'Voice', 'specifiek', 'openai', 'voice|advanced voice|speech|realtime'),
  t('chatgpt-image', 'Image Generation', 'specifiek', 'openai', 'image generation|images|image|dall-e|gpt-image-*|sora'),
  t('chatgpt-memory', 'Memory', 'specifiek', 'openai', 'memory|personalization|personalisation|custom instructions'),
  t('chatgpt-connectors', 'Connectors', 'specifiek', 'openai', 'connector|connectors|integrations|apps sdk|apps in chatgpt|plugins'),
  t('chatgpt-work', 'ChatGPT Work', 'specifiek', 'openai', 'enterprise|business|team plan|workspace|projects|edu|admin|compliance', 'Zakelijk gebruik, werkruimtes en projecten'),
  t('openai-api', 'API-ontwikkelingen', 'specifiek', 'openai', 'api|sdk|developers|endpoint|responses api|realtime api|pricing|deprecation|deprecated'),
  t('claude', 'Claude-modellen', 'specifiek', 'modellen', 'claude|anthropic'), t('gemini', 'Gemini-modellen', 'specifiek', 'modellen', 'gemini|gemma'),
  t('llama', 'Llama-modellen', 'specifiek', 'modellen', 'llama|llama-*|muse spark'), t('grok', 'Grok-modellen', 'specifiek', 'modellen', 'grok|xai'),
  t('mistral', 'Mistral-modellen', 'specifiek', 'modellen', 'mistral|magistral|devstral|codestral|le chat'), t('deepseek', 'DeepSeek-modellen', 'specifiek', 'modellen', 'deepseek|deepseek-*'),
  t('qwen', 'Qwen-modellen', 'specifiek', 'modellen', 'qwen|qwen*'), t('kimi', 'Kimi-modellen', 'specifiek', 'modellen', 'kimi|moonshot ai'),
  t('nieuwe-modellen', 'Nieuwe AI-modellen', 'algemeen', 'algemeen', 'new model|foundation model|frontier model|language model|model release|gpt-*|claude|gemini|llama-*|qwen*|nemotron|phi-*|jamba'),
  t('ai-agents', 'AI-agents', 'algemeen', 'algemeen', 'agent|agents|agentic|multi-agent|computer use|mcp|model context protocol'),
  t('open-source', 'Open-source AI', 'algemeen', 'algemeen', 'open source|open-source|open weight|open weights|open-weight|hugging face|apache 2.0'),
  t('coding', 'Coding', 'algemeen', 'algemeen', 'coding|codex|claude code|copilot|cursor|developer|developers|software engineering|swe-bench|code generation'),
  t('automatisering', 'AI-automatisering', 'algemeen', 'algemeen', 'automation|automate|automating|workflow|workflows|rpa|orchestration'),
  t('startups', 'AI-startups en investeringen', 'algemeen', 'algemeen', 'startup|startups|raises|funding|valuation|series a|series b|series c|acquires|acquisition|ipo|investors'),
  t('wetgeving', 'AI-wetgeving', 'algemeen', 'algemeen', 'regulation|regulators|ai act|lawsuit|copyright|policy|legislation|senate|european commission|court|ban'),
  t('onderzoek', 'AI-onderzoek', 'algemeen', 'algemeen', 'paper|research|arxiv|study|researchers|scientists|theorem'),
  t('reasoning', 'Doorbraken in reasoning', 'algemeen', 'algemeen', 'reasoning|chain of thought|chain-of-thought|inference-time|test-time|math olympiad'),
  t('benchmarks', 'Benchmarks', 'algemeen', 'algemeen', 'benchmark|benchmarks|leaderboard|evaluation|evals|arena'),
  t('beeld-video-audio', 'Beeld, video en audio', 'algemeen', 'algemeen', 'image generation|video generation|text-to-image|text-to-video|diffusion|speech|voice|music|audio|sora|veo'),
  t('robotica', 'Robotica', 'algemeen', 'algemeen', 'robot|robots|robotics|humanoid|embodied|self-driving'),
  t('security', 'AI-security en veiligheid', 'algemeen', 'algemeen', 'security|cybersecurity|safety|prompt injection|jailbreak|red teaming|alignment|misuse|vulnerability|deepfake'),
  t('api', 'Nieuwe API-mogelijkheden', 'algemeen', 'algemeen', 'api|sdk|function calling|structured outputs|tool use'),
  t('tools', 'Nieuwe AI-tools', 'algemeen', 'algemeen', 'app|tool|tools|assistant|plugin|extension|now available'),
  t('bedrijfsleven', 'AI in het bedrijfsleven', 'algemeen', 'algemeen', 'enterprise|business|customers|productivity|roi|workforce|companies'),
  t('copilot-studio', 'Microsoft Copilot Studio', 'algemeen', 'focus', 'copilot studio|microsoft 365 copilot|microsoft copilot'),
  t('power-platform', 'Power Platform en Power Automate', 'algemeen', 'focus', 'power platform|power automate|power apps|dataverse|ai builder'),
  t('rag', 'RAG-systemen', 'algemeen', 'focus', 'rag|retrieval|retrieval-augmented|vector database|vector search|embeddings|knowledge base'),
  t('architectuur', 'AI-architectuur en LLM-integraties', 'algemeen', 'focus', 'architecture|infrastructure|inference|deployment|llm integration|gateway|observability|mlops|latency'),
  t('vr-training', 'VR en AI-training', 'algemeen', 'focus', 'virtual reality|vr|augmented reality|mixed reality|vision pro|meta quest|immersive|simulation training'),
  t('operationeel', 'AI in operationele processen', 'algemeen', 'focus', 'supply chain|manufacturing|operations|logistics|customer service|finance team|back office|process mining'),
  t('consultancy', 'AI-consultancy en implementatie', 'algemeen', 'focus', 'consulting|adoption|ai strategy|implementation|governance|change management|transformation'),
]
export const DEFAULT_FOCUS = ['ai-agents', 'automatisering', 'copilot-studio', 'power-platform', 'rag', 'architectuur', 'vr-training', 'operationeel', 'consultancy']

export interface SourceSeed {
  id: string; name: string; type: 'rss' | 'html' | 'changelog' | 'hn' | 'brave'; url: string; homepage: string; kind: 'officieel' | 'onafhankelijk' | 'gemeenschap'
  provider?: string; config?: { prefix?: string; limit?: number; label?: string; requireAi?: boolean }
}
const s = (id: string, name: string, type: SourceSeed['type'], url: string, kind: SourceSeed['kind'], provider?: string, config?: SourceSeed['config']): SourceSeed =>
  ({ id, name, type, url, homepage: new URL(url).origin, kind, provider, config })

export const SOURCES: SourceSeed[] = [
  s('openai-news', 'OpenAI News', 'rss', 'https://openai.com/news/rss.xml', 'officieel', 'openai'),
  s('chatgpt-release-notes', 'ChatGPT Release Notes', 'changelog', 'https://help.openai.com/en/articles/6825453-chatgpt-release-notes', 'officieel', 'openai', { label: 'ChatGPT' }),
  s('openai-model-notes', 'OpenAI Model Release Notes', 'changelog', 'https://help.openai.com/en/articles/9624314-model-release-notes', 'officieel', 'openai', { label: 'OpenAI-model' }),
  s('openai-business-notes', 'ChatGPT Business Release Notes', 'changelog', 'https://help.openai.com/en/articles/11391654-chatgpt-business-release-notes', 'officieel', 'openai', { label: 'ChatGPT Business' }),
  s('openai-api-changelog', 'OpenAI API Changelog', 'changelog', 'https://platform.openai.com/docs/changelog', 'officieel', 'openai', { label: 'OpenAI API' }),
  s('openai-developers', 'OpenAI Developers', 'rss', 'https://developers.openai.com/rss.xml', 'officieel', 'openai'),
  s('anthropic-news', 'Anthropic News', 'html', 'https://www.anthropic.com/news', 'officieel', 'anthropic', { prefix: '/news/' }),
  s('claude-release-notes', 'Claude Release Notes', 'changelog', 'https://support.claude.com/en/articles/12138966-release-notes', 'officieel', 'anthropic', { label: 'Claude' }),
  s('deepmind', 'Google DeepMind Blog', 'rss', 'https://deepmind.google/blog/rss.xml', 'officieel', 'google'),
  s('google-ai', 'Google AI Blog', 'rss', 'https://blog.google/technology/ai/rss/', 'officieel', 'google'),
  s('meta-ai', 'Meta AI Blog', 'html', 'https://ai.meta.com/blog/', 'officieel', 'meta', { prefix: '/blog/' }),
  s('xai-news', 'xAI News', 'html', 'https://x.ai/news', 'officieel', 'xai', { prefix: '/news/' }),
  s('mistral-news', 'Mistral AI News', 'html', 'https://mistral.ai/news', 'officieel', 'mistral', { prefix: '/news/' }),
  s('deepseek-updates', 'DeepSeek Updates', 'changelog', 'https://api-docs.deepseek.com/updates', 'officieel', 'deepseek', { label: 'DeepSeek' }),
  s('microsoft-ai', 'Microsoft AI Blog', 'rss', 'https://blogs.microsoft.com/ai/feed/', 'officieel', 'microsoft'),
  s('copilot-studio', 'Microsoft Copilot Studio Blog', 'rss', 'https://www.microsoft.com/en-us/microsoft-copilot/blog/copilot-studio/feed/', 'officieel', 'microsoft'),
  s('power-automate', 'Microsoft Power Platform Blog', 'rss', 'https://www.microsoft.com/en-us/power-platform/blog/feed/', 'officieel', 'microsoft'),
  s('nvidia', 'NVIDIA Blog', 'rss', 'https://blogs.nvidia.com/feed/', 'officieel', 'nvidia', { requireAi: true }),
  s('huggingface', 'Hugging Face Blog', 'rss', 'https://huggingface.co/blog/feed.xml', 'officieel'),
  s('aws-ai', 'Amazon AWS AI Blog', 'rss', 'https://aws.amazon.com/blogs/machine-learning/feed/', 'officieel', 'amazon'),
  s('mit-tr', 'MIT Technology Review', 'rss', 'https://www.technologyreview.com/topic/artificial-intelligence/feed', 'onafhankelijk'),
  s('techcrunch', 'TechCrunch AI', 'rss', 'https://techcrunch.com/category/artificial-intelligence/feed/', 'onafhankelijk'),
  s('the-batch', 'The Batch', 'html', 'https://www.deeplearning.ai/the-batch/', 'onafhankelijk', undefined, { prefix: '/the-batch/' }),
  s('artificial-analysis', 'Artificial Analysis', 'html', 'https://artificialanalysis.ai/articles', 'onafhankelijk', undefined, { prefix: '/articles/' }),
  s('marktechpost', 'MarkTechPost', 'rss', 'https://www.marktechpost.com/feed/', 'onafhankelijk'),
  s('arxiv', 'arXiv AI', 'rss', 'https://rss.arxiv.org/rss/cs.AI', 'onafhankelijk', undefined, { limit: 10 }),
  s('simon-willison', "Simon Willison's Weblog", 'rss', 'https://simonwillison.net/atom/entries/', 'onafhankelijk'),
]

/** Gecontroleerd op officiële pagina's. Waar die elkaar tegenspreken of zwijgen staat 'onbekend'. */
const CHECKED = '2027-01-01'
type Status = 'ondersteund' | 'niet_ondersteund' | 'onbekend'
export interface PlatformSeed { platform: string; feature: string; status: Status; note: string | null; url: string | null; checked: string }
const SITES: Record<string, string> = {
  ChatGPT: 'https://chatgpt.com/pricing/', Claude: 'https://claude.com/pricing', Gemini: 'https://gemini.google/subscriptions/', Grok: 'https://x.ai/pricing', Perplexity: 'https://www.perplexity.ai/hub/pricing',
}
export const PLATFORM_ASPECTS = ['Prijs en abonnementen', 'Deep Research', 'Agents', 'Coding', 'Multimodaliteit', 'Spraak', 'Geheugen', 'Integraties', 'Zakelijke mogelijkheden'] as const
const yes = 'ondersteund', unk = 'onbekend'
const rows: Record<string, [string, Status, string | null, string?][]> = {
  ChatGPT: [
    ['Prijs en abonnementen', yes, 'Free $0, Go $8, Plus $20, Pro vanaf $100 per maand.'], ['Deep Research', yes, 'Beperkt in Free, ruimer in Plus, het meest in Pro.'],
    ['Agents', unk, 'Oudere versies van de prijspagina noemen agent mode, de nieuwste niet.'], ['Coding', yes, 'Codex vanaf Plus.'], ['Multimodaliteit', yes, 'Afbeeldingen maken, beperkt in Free.'],
    ['Spraak', unk, null], ['Geheugen', yes, 'Beperkt in Free.'], ['Integraties', unk, null],
    ['Zakelijke mogelijkheden', yes, 'Business: $25 per plek per maand, $20 bij jaarbetaling. Tot 200 plekken.', 'https://help.openai.com/en/articles/8792828-what-is-chatgpt-business'],
  ],
  Claude: [
    ['Prijs en abonnementen', yes, 'Free $0, Pro $20 ($17 bij jaarbetaling), Max $100, Ultra $200 per maand.'], ['Deep Research', yes, 'Research vanaf Pro.'], ['Agents', unk, null],
    ['Coding', yes, 'Claude Code vanaf Pro.'], ['Multimodaliteit', unk, null], ['Spraak', yes, 'Spraakmodus, ook in Free.'], ['Geheugen', yes, 'Ook in Free.'], ['Integraties', yes, 'Connectors, ook in Free.'],
    ['Zakelijke mogelijkheden', yes, 'Team: $25 per plek per maand, $20 bij jaarbetaling, 2 tot 150 plekken. Enterprise met SSO, SCIM en auditlogs.'],
  ],
  Gemini: [
    ['Prijs en abonnementen', yes, 'AI Plus $4,99, AI Pro $19,99, AI Ultra $99,99 of $199,99 per maand.'], ['Deep Research', yes, 'Vanaf AI Plus.'], ['Agents', yes, 'Limiet loopt op per abonnement, van beperkt in Plus tot hoogst in Ultra.'],
    ['Coding', unk, null], ['Multimodaliteit', yes, 'Video maken in alle betaalde abonnementen.'], ['Spraak', unk, 'Gemini Live bestaat; per abonnement niet duidelijk vermeld.'], ['Geheugen', unk, null], ['Integraties', unk, null], ['Zakelijke mogelijkheden', unk, null],
  ],
  Grok: [
    ['Prijs en abonnementen', unk, 'x.ai en grok.com noemen verschillende abonnementen. Beide hebben een abonnement van $30 en een van $100 per maand.'], ['Deep Research', unk, null], ['Agents', unk, null], ['Coding', unk, null],
    ['Multimodaliteit', yes, 'Afbeeldingen en video maken (Grok Imagine), beeld begrijpen.', 'https://grok.com/product/grok'], ['Spraak', yes, 'Spraakmodus, ook gratis.'], ['Geheugen', unk, null], ['Integraties', yes, 'Connectors, ook gratis.'],
    ['Zakelijke mogelijkheden', yes, 'Business en Enterprise bestaan, zonder vermelde prijs.'],
  ],
  Perplexity: [
    ['Prijs en abonnementen', yes, 'Max: $167 per maand bij jaarbetaling.'], ['Deep Research', yes, 'Research, met een limiet per abonnement.', 'https://www.perplexity.ai/help-center/en/articles/12310544-what-is-enterprise-max'],
    ['Agents', yes, 'Computer en Comet Assistant, met een limiet per abonnement.', 'https://www.perplexity.ai/help-center/en/articles/12310544-what-is-enterprise-max'], ['Coding', unk, null],
    ['Multimodaliteit', yes, 'Afbeeldingen in Enterprise Pro en Max, video in Enterprise Max.', 'https://www.perplexity.ai/help-center/en/articles/12310544-what-is-enterprise-max'], ['Spraak', unk, null],
    ['Geheugen', yes, 'Brain, een geheugen over projecten, mensen en documenten.', 'https://www.perplexity.ai/hub/enterprise'], ['Integraties', yes, 'Meer dan 400 koppelingen in Enterprise.', 'https://www.perplexity.ai/hub/enterprise'],
    ['Zakelijke mogelijkheden', yes, 'Enterprise Pro $40 per plek per maand, Enterprise Max $325. Met SCIM en auditlogs.', 'https://www.perplexity.ai/help-center/en/articles/10352986-enterprise-pricing-and-billing-frequently-asked-questions'],
  ],
}
export const PLATFORMS: PlatformSeed[] = Object.entries(rows).flatMap(([platform, list]) => list.map(([feature, status, note, url]) => ({ platform, feature, status, note, url: url ?? SITES[platform]!, checked: CHECKED })))
