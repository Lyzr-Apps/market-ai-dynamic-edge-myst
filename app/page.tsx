'use client'

import React, { useState, useCallback, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import {
  FiMail,
  FiGithub,
  FiCopy,
  FiCheck,
  FiRefreshCw,
  FiSettings,
  FiClock,
  FiHome,
  FiEdit3,
  FiChevronDown,
  FiChevronUp,
  FiSearch,
  FiX,
  FiLoader,
  FiStar,
  FiHash,
  FiFileText,
  FiTrendingUp,
  FiAlertCircle,
} from 'react-icons/fi'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
// Progress available from @/components/ui/progress if needed
import { Switch } from '@/components/ui/switch'

// ============================================================
// CONSTANTS
// ============================================================

const ORCHESTRATOR_ID = '699a33da22d14f71e72924be'
const TONE_OPTIMIZER_ID = '699a33da2e5953640779a3aa'

const AGENTS = [
  {
    id: ORCHESTRATOR_ID,
    name: 'Content Orchestrator',
    purpose: 'Coordinates context gathering and content generation',
    type: 'manager' as const,
  },
  {
    id: TONE_OPTIMIZER_ID,
    name: 'Tone Optimizer',
    purpose: 'Refines draft tone for specific platforms',
    type: 'independent' as const,
  },
  {
    id: '699a33b530701b2ab68f9b7b',
    name: 'Gmail Context',
    purpose: 'Extracts email messaging context',
    type: 'sub-agent' as const,
  },
  {
    id: '699a33b65c51ba0c6ba1b1d3',
    name: 'GitHub Context',
    purpose: 'Retrieves repository and release context',
    type: 'sub-agent' as const,
  },
  {
    id: '699a33b62248bbbc86582a83',
    name: 'Notion Context',
    purpose: 'Fetches brand guidelines and strategy docs',
    type: 'sub-agent' as const,
  },
  {
    id: '699a338e8a81cf15f59e0446',
    name: 'Content Drafting',
    purpose: 'Synthesizes context into platform drafts',
    type: 'sub-agent' as const,
  },
]

// ============================================================
// TYPES
// ============================================================

interface Draft {
  platform: string
  text: string
  character_count: number
  hashtags: string[]
  context_sources: string[]
}

interface CampaignIdea {
  title: string
  description: string
  channels: string[]
  key_messages: string[]
  timeline: string
}

interface ContextSummary {
  gmail_context: string
  github_context: string
  notion_context: string
}

interface ToneOptimizerResult {
  original_text: string
  optimized_text: string
  platform: string
  changes_made: string[]
  tone_score: number
  suggestions: string[]
}

interface ContentBrief {
  topic: string
  platforms: string[]
  goal: string
  repo: string
}

interface HistoryEntry {
  id: string
  timestamp: string
  topic: string
  platforms: string[]
  drafts: Draft[]
  campaign_ideas: CampaignIdea[]
  context_summary: ContextSummary
}

type Screen = 'dashboard' | 'review' | 'history' | 'settings'

// ============================================================
// HELPERS
// ============================================================

function safeParseResult(result: any): any {
  if (!result) return null
  if (typeof result === 'string') {
    try {
      return JSON.parse(result)
    } catch {
      const jsonMatch = result.match(/```(?:json)?\s*([\s\S]*?)```/)
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[1].trim())
        } catch {
          return null
        }
      }
      return null
    }
  }
  return result
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 font-serif">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 font-serif">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function getPlatformIcon(platform: string) {
  const p = platform?.toLowerCase() ?? ''
  if (p.includes('linkedin'))
    return <span className="text-muted-foreground font-semibold text-xs tracking-wide uppercase">Li</span>
  if (p.includes('twitter') || p.includes('x'))
    return <span className="text-muted-foreground font-semibold text-xs tracking-wide uppercase">Tw</span>
  if (p.includes('instagram'))
    return <span className="text-muted-foreground font-semibold text-xs tracking-wide uppercase">Ig</span>
  return <FiFileText className="w-3.5 h-3.5" />
}

function getPlatformLabel(platform: string) {
  const p = platform?.toLowerCase() ?? ''
  if (p.includes('linkedin')) return 'LinkedIn'
  if (p.includes('twitter') || p.includes('x')) return 'Twitter / X'
  if (p.includes('instagram')) return 'Instagram'
  return platform ?? 'Unknown'
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

// ============================================================
// SAMPLE DATA
// ============================================================

const SAMPLE_DRAFTS: Draft[] = [
  {
    platform: 'LinkedIn',
    text: 'Excited to share our latest product update! After months of development, we have launched a new AI-powered analytics dashboard that helps teams make data-driven decisions 3x faster. Our beta users have already reported a 40% improvement in reporting efficiency.\n\nKey highlights:\n- Real-time data visualization\n- Custom report builder\n- Team collaboration features\n- Integration with 50+ data sources\n\nWe are grateful for the feedback from our early adopters that shaped this release. What features would you most like to see in an analytics tool?',
    character_count: 498,
    hashtags: ['#ProductLaunch', '#Analytics', '#AI', '#DataDriven', '#TechInnovation'],
    context_sources: ['Gmail', 'GitHub', 'Notion'],
  },
  {
    platform: 'Twitter',
    text: 'Just shipped: AI-powered analytics dashboard. Real-time insights, custom reports, 50+ integrations. Beta users seeing 40% faster reporting.\n\nTry it free for 14 days.',
    character_count: 168,
    hashtags: ['#Analytics', '#AI', '#Launch'],
    context_sources: ['GitHub', 'Notion'],
  },
  {
    platform: 'Instagram',
    text: 'Introducing the future of analytics. Our new AI dashboard turns complex data into clear, actionable insights. Swipe to see it in action.\n\nLink in bio for early access.',
    character_count: 175,
    hashtags: ['#Analytics', '#AI', '#TechStartup', '#ProductDesign', '#DataVisualization'],
    context_sources: ['Gmail', 'Notion'],
  },
]

const SAMPLE_CAMPAIGNS: CampaignIdea[] = [
  {
    title: 'Product Launch Week',
    description:
      'A coordinated multi-platform campaign announcing the new analytics dashboard with daily feature spotlights, customer testimonials, and interactive demos.',
    channels: ['LinkedIn', 'Twitter', 'Instagram', 'Email Newsletter'],
    key_messages: [
      'AI-powered insights for modern teams',
      'Reduce reporting time by 40%',
      '50+ integrations out of the box',
      'Free 14-day trial',
    ],
    timeline: '5-day campaign: Mon (teaser) - Fri (launch)',
  },
  {
    title: 'Customer Success Stories',
    description:
      'Leverage beta user success metrics to create compelling case study content. Feature real data improvements and workflow transformations across industries.',
    channels: ['LinkedIn', 'Blog', 'Email'],
    key_messages: [
      'Real results from real teams',
      'From data chaos to clarity',
      'See the ROI in week one',
    ],
    timeline: '3-week rolling series',
  },
]

const SAMPLE_CONTEXT: ContextSummary = {
  gmail_context:
    'Recent client conversations highlight strong demand for real-time analytics and custom reporting. Multiple leads mentioned frustration with slow dashboard loading times in competitor tools.',
  github_context:
    'v2.4.0 release includes 47 commits: new charting engine, performance improvements (3x faster rendering), and REST API v2. 12 issues closed related to data export.',
  notion_context:
    'Brand voice guidelines emphasize clarity, confidence, and technical credibility. Q1 content strategy focuses on product differentiation and thought leadership in the analytics space.',
}

const SAMPLE_TONE_RESULT: ToneOptimizerResult = {
  original_text: SAMPLE_DRAFTS[0].text,
  optimized_text:
    'We are thrilled to announce a breakthrough in team analytics.\n\nOur new AI-powered dashboard empowers organizations to make data-driven decisions with unprecedented speed -- 3x faster than traditional tools. Early adopters report a 40% efficiency gain in their reporting workflows.\n\nWhat sets it apart:\n- Real-time data visualization with instant updates\n- Fully customizable report builder\n- Seamless team collaboration\n- 50+ native integrations\n\nBuilt on feedback from industry leaders. We would love to hear: what analytics challenges does your team face?',
  platform: 'LinkedIn',
  changes_made: [
    'Strengthened opening with more professional impact',
    'Added specificity to performance claims',
    'Restructured bullet points for scanability',
    'Replaced casual language with executive-level tone',
    'Added engagement question at end',
  ],
  tone_score: 9,
  suggestions: [
    'Consider adding a specific customer quote for social proof',
    'Include a direct link to the product page',
    'Tag relevant industry thought leaders for broader reach',
  ],
}

// ============================================================
// ERROR BOUNDARY
// ============================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2 font-serif">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// SUB-COMPONENTS
// ============================================================

function IntegrationChip({ name, icon }: { name: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 border border-border bg-card text-xs font-sans tracking-tight">
      {icon}
      <span className="text-muted-foreground">{name}</span>
      <span className="w-1.5 h-1.5 rounded-full bg-green-600 ml-0.5" />
    </div>
  )
}

function SidebarNav({
  activeScreen,
  onNavigate,
}: {
  activeScreen: Screen
  onNavigate: (s: Screen) => void
}) {
  const items: { screen: Screen; label: string; icon: React.ReactNode }[] = [
    { screen: 'dashboard', label: 'Dashboard', icon: <FiHome className="w-4 h-4" /> },
    { screen: 'review', label: 'Content Review', icon: <FiEdit3 className="w-4 h-4" /> },
    { screen: 'history', label: 'Content History', icon: <FiClock className="w-4 h-4" /> },
    { screen: 'settings', label: 'Settings', icon: <FiSettings className="w-4 h-4" /> },
  ]

  return (
    <aside className="w-56 shrink-0 border-r border-border bg-card min-h-screen flex flex-col">
      <div className="p-6 border-b border-border">
        <h1 className="text-lg font-serif font-bold tracking-tight text-foreground">ContentCraft</h1>
        <p className="text-xs text-muted-foreground font-sans mt-0.5 tracking-tight">AI Content Studio</p>
      </div>
      <nav className="flex-1 py-4">
        {items.map((item) => (
          <button
            key={item.screen}
            onClick={() => onNavigate(item.screen)}
            className={cn(
              'w-full flex items-center gap-3 px-6 py-2.5 text-sm font-sans tracking-tight text-left transition-colors',
              activeScreen === item.screen
                ? 'bg-muted text-foreground font-medium border-r-2 border-foreground'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-border">
        <div className="space-y-1.5">
          <IntegrationChip name="Gmail" icon={<FiMail className="w-3 h-3" />} />
          <IntegrationChip name="GitHub" icon={<FiGithub className="w-3 h-3" />} />
          <IntegrationChip name="Notion" icon={<FiFileText className="w-3 h-3" />} />
        </div>
      </div>
    </aside>
  )
}

function DraftCard({
  draft,
  index,
  onReview,
  showReviewButton,
}: {
  draft: Draft
  index: number
  onReview?: () => void
  showReviewButton?: boolean
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(() => {
    if (draft?.text) {
      navigator.clipboard.writeText(draft.text).catch(() => {})
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [draft?.text])

  const hashtags = Array.isArray(draft?.hashtags) ? draft.hashtags : []
  const sources = Array.isArray(draft?.context_sources) ? draft.context_sources : []

  return (
    <Card className="border border-border shadow-none">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 border border-border flex items-center justify-center bg-muted">
              {getPlatformIcon(draft?.platform ?? '')}
            </div>
            <CardTitle className="text-sm font-sans font-semibold tracking-tight">
              {getPlatformLabel(draft?.platform ?? '')}
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs font-mono shadow-none">
              {draft?.character_count ?? 0} chars
            </Badge>
            <button
              onClick={handleCopy}
              className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
              title="Copy to clipboard"
            >
              {copied ? <FiCheck className="w-3.5 h-3.5 text-green-600" /> : <FiCopy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pb-3">
        <div className="text-sm font-sans leading-relaxed text-foreground whitespace-pre-wrap">
          {renderMarkdown(draft?.text ?? '')}
        </div>
        {hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {hashtags.map((tag, i) => (
              <Badge key={i} variant="outline" className="text-xs font-mono shadow-none">
                <FiHash className="w-2.5 h-2.5 mr-0.5" />
                {typeof tag === 'string' ? tag.replace('#', '') : String(tag)}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
      <CardFooter className="pt-0 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {sources.map((src, i) => (
            <Badge key={i} variant="secondary" className="text-xs shadow-none">
              {typeof src === 'string' ? src : String(src)}
            </Badge>
          ))}
        </div>
        {showReviewButton && onReview && (
          <Button variant="outline" size="sm" onClick={onReview} className="text-xs shadow-none">
            <FiEdit3 className="w-3 h-3 mr-1" />
            Review
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}

function CampaignCard({ campaign }: { campaign: CampaignIdea }) {
  const [open, setOpen] = useState(false)
  const channels = Array.isArray(campaign?.channels) ? campaign.channels : []
  const messages = Array.isArray(campaign?.key_messages) ? campaign.key_messages : []

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className="border border-border shadow-none">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-serif font-semibold tracking-tight">
              {campaign?.title ?? 'Untitled Campaign'}
            </CardTitle>
            <CollapsibleTrigger asChild>
              <button className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                {open ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
              </button>
            </CollapsibleTrigger>
          </div>
          <CardDescription className="text-xs leading-relaxed">
            {campaign?.description ?? ''}
          </CardDescription>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="pt-0 space-y-3">
            <Separator />
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Channels</p>
              <div className="flex flex-wrap gap-1.5">
                {channels.map((ch, i) => (
                  <Badge key={i} variant="outline" className="text-xs shadow-none">
                    {typeof ch === 'string' ? ch : String(ch)}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Key Messages</p>
              <ul className="space-y-1">
                {messages.map((msg, i) => (
                  <li key={i} className="text-sm text-foreground flex items-start gap-2 leading-relaxed">
                    <span className="text-muted-foreground mt-0.5 text-xs">{i + 1}.</span>
                    {typeof msg === 'string' ? msg : String(msg)}
                  </li>
                ))}
              </ul>
            </div>
            {campaign?.timeline && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Timeline</p>
                <p className="text-sm text-foreground leading-relaxed">{campaign.timeline}</p>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  )
}

function ContextSummaryPanel({ context }: { context: ContextSummary | null }) {
  if (!context) return null
  const items = [
    { label: 'Gmail Context', value: context?.gmail_context, icon: <FiMail className="w-3.5 h-3.5" /> },
    { label: 'GitHub Context', value: context?.github_context, icon: <FiGithub className="w-3.5 h-3.5" /> },
    { label: 'Notion Context', value: context?.notion_context, icon: <FiFileText className="w-3.5 h-3.5" /> },
  ]
  return (
    <Card className="border border-border shadow-none">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-serif font-semibold tracking-tight">Context Summary</CardTitle>
        <CardDescription className="text-xs">Intelligence gathered from your connected tools</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.map((item, i) => (
          <div key={i}>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-muted-foreground">{item.icon}</span>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{item.label}</p>
            </div>
            <p className="text-sm text-foreground leading-relaxed">{item.value ?? 'No context available'}</p>
            {i < items.length - 1 && <Separator className="mt-3" />}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <FiLoader className="w-4 h-4 animate-spin" />
        <span className="font-sans">Gathering context from Gmail, GitHub, Notion...</span>
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((n) => (
          <Card key={n} className="border border-border shadow-none">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Skeleton className="w-7 h-7" />
                <Skeleton className="h-4 w-24" />
              </div>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-full mb-2" />
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-4 w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <Card className="border border-border shadow-none">
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-sans font-semibold uppercase tracking-wider text-muted-foreground">
          Agent Network
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {AGENTS.map((agent) => (
          <div key={agent.id} className="flex items-center justify-between py-1">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'
                )}
              />
              <span className="text-xs font-sans text-foreground">{agent.name}</span>
            </div>
            <Badge
              variant={agent.type === 'sub-agent' ? 'secondary' : 'outline'}
              className="text-[10px] shadow-none"
            >
              {agent.type === 'manager' ? 'Manager' : agent.type === 'independent' ? 'Direct' : 'Sub'}
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ============================================================
// SCREEN: DASHBOARD
// ============================================================

function DashboardScreen({
  sampleMode,
  onNavigateToReview,
  drafts,
  campaigns,
  contextSummary,
  isGenerating,
  error,
  activeAgentId,
  onGenerate,
}: {
  sampleMode: boolean
  onNavigateToReview: (drafts: Draft[], campaigns: CampaignIdea[], context: ContextSummary | null) => void
  drafts: Draft[]
  campaigns: CampaignIdea[]
  contextSummary: ContextSummary | null
  isGenerating: boolean
  error: string | null
  activeAgentId: string | null
  onGenerate: (brief: ContentBrief) => void
}) {
  const [brief, setBrief] = useState<ContentBrief>({
    topic: '',
    platforms: [],
    goal: '',
    repo: '',
  })

  useEffect(() => {
    if (sampleMode) {
      setBrief({
        topic: 'AI-Powered Analytics Dashboard Launch',
        platforms: ['LinkedIn', 'Twitter', 'Instagram'],
        goal: 'Generate buzz for our new product release and drive sign-ups for the free trial.',
        repo: 'analytics-dashboard',
      })
    } else {
      setBrief({ topic: '', platforms: [], goal: '', repo: '' })
    }
  }, [sampleMode])

  const togglePlatform = useCallback((platform: string) => {
    setBrief((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(platform)
        ? prev.platforms.filter((p) => p !== platform)
        : [...prev.platforms, platform],
    }))
  }, [])

  const handleGenerate = useCallback(() => {
    if (!brief.topic.trim()) return
    onGenerate(brief)
  }, [brief, onGenerate])

  const displayDrafts = sampleMode && drafts.length === 0 ? SAMPLE_DRAFTS : drafts
  const displayCampaigns = sampleMode && campaigns.length === 0 ? SAMPLE_CAMPAIGNS : campaigns
  const displayContext = sampleMode && !contextSummary ? SAMPLE_CONTEXT : contextSummary

  return (
    <div className="flex gap-6 h-full">
      {/* Left: Content Brief Form */}
      <div className="w-[40%] shrink-0 space-y-6">
        <Card className="border border-border shadow-none">
          <CardHeader>
            <CardTitle className="text-base font-serif font-bold tracking-tight">Content Brief</CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              Describe your content needs. The orchestrator will gather context from Gmail, GitHub, and Notion to generate platform-specific drafts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="topic" className="text-xs font-semibold uppercase tracking-wider">
                Topic / Keyword *
              </Label>
              <Input
                id="topic"
                placeholder="e.g., Product launch, quarterly update, feature release"
                value={brief.topic}
                onChange={(e) => setBrief((prev) => ({ ...prev, topic: e.target.value }))}
                className="shadow-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Target Platforms *</Label>
              <div className="flex flex-wrap gap-3">
                {['LinkedIn', 'Twitter', 'Instagram'].map((p) => (
                  <label key={p} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={brief.platforms.includes(p)}
                      onCheckedChange={() => togglePlatform(p)}
                    />
                    <span className="text-sm font-sans">{p}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal" className="text-xs font-semibold uppercase tracking-wider">
                Campaign Goal / Notes
              </Label>
              <Textarea
                id="goal"
                placeholder="Describe the campaign objective, audience, or specific messaging points..."
                value={brief.goal}
                onChange={(e) => setBrief((prev) => ({ ...prev, goal: e.target.value }))}
                rows={3}
                className="shadow-none text-sm resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="repo" className="text-xs font-semibold uppercase tracking-wider">
                Repository Name (optional)
              </Label>
              <Input
                id="repo"
                placeholder="e.g., my-org/my-repo"
                value={brief.repo}
                onChange={(e) => setBrief((prev) => ({ ...prev, repo: e.target.value }))}
                className="shadow-none text-sm"
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button
              onClick={handleGenerate}
              disabled={!brief.topic.trim() || brief.platforms.length === 0 || isGenerating}
              className="w-full shadow-none font-sans text-sm tracking-tight"
            >
              {isGenerating ? (
                <>
                  <FiLoader className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <FiTrendingUp className="w-4 h-4 mr-2" />
                  Generate Content
                </>
              )}
            </Button>
          </CardFooter>
        </Card>

        <AgentStatusPanel activeAgentId={activeAgentId} />
      </div>

      {/* Right: Results */}
      <ScrollArea className="flex-1 min-w-0 h-[calc(100vh-120px)]">
        <div className="space-y-6 pr-4">
          {error && (
            <Card className="border border-destructive shadow-none">
              <CardContent className="py-3 flex items-center gap-2 text-sm">
                <FiAlertCircle className="w-4 h-4 text-destructive shrink-0" />
                <span className="text-destructive">{error}</span>
              </CardContent>
            </Card>
          )}

          {isGenerating && <LoadingSkeleton />}

          {!isGenerating && displayDrafts.length === 0 && displayCampaigns.length === 0 && (
            <div className="border border-dashed border-border p-12 text-center">
              <FiFileText className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <h3 className="text-sm font-serif font-semibold mb-1">No content generated yet</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                Fill out the content brief on the left and click Generate Content. The orchestrator will gather context from your connected tools and create platform-specific drafts.
              </p>
            </div>
          )}

          {!isGenerating && displayDrafts.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-serif font-bold tracking-tight uppercase">Drafts</h2>
                <Button
                  variant="outline"
                  size="sm"
                  className="shadow-none text-xs"
                  onClick={() => onNavigateToReview(displayDrafts, displayCampaigns, displayContext)}
                >
                  <FiEdit3 className="w-3 h-3 mr-1" />
                  Review All
                </Button>
              </div>
              <div className="space-y-3">
                {displayDrafts.map((draft, i) => (
                  <DraftCard
                    key={i}
                    draft={draft}
                    index={i}
                    showReviewButton
                    onReview={() => onNavigateToReview(displayDrafts, displayCampaigns, displayContext)}
                  />
                ))}
              </div>
            </div>
          )}

          {!isGenerating && displayCampaigns.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-sm font-serif font-bold tracking-tight uppercase">Campaign Ideas</h2>
              <div className="space-y-3">
                {displayCampaigns.map((campaign, i) => (
                  <CampaignCard key={i} campaign={campaign} />
                ))}
              </div>
            </div>
          )}

          {!isGenerating && displayContext && <ContextSummaryPanel context={displayContext} />}
        </div>
      </ScrollArea>
    </div>
  )
}

// ============================================================
// SCREEN: CONTENT REVIEW & OPTIMIZATION
// ============================================================

function ReviewScreen({
  sampleMode,
  reviewDrafts,
  reviewCampaigns,
  reviewContext,
}: {
  sampleMode: boolean
  reviewDrafts: Draft[]
  reviewCampaigns: CampaignIdea[]
  reviewContext: ContextSummary | null
}) {
  const displaySourceDrafts = sampleMode && reviewDrafts.length === 0 ? SAMPLE_DRAFTS : reviewDrafts
  const displayCampaigns = sampleMode && reviewCampaigns.length === 0 ? SAMPLE_CAMPAIGNS : reviewCampaigns
  const displayContext = sampleMode && !reviewContext ? SAMPLE_CONTEXT : reviewContext

  const [editableDrafts, setEditableDrafts] = useState<Draft[]>(displaySourceDrafts)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [targetPlatform, setTargetPlatform] = useState<string>('')
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [optimizeError, setOptimizeError] = useState<string | null>(null)
  const [toneResult, setToneResult] = useState<ToneOptimizerResult | null>(sampleMode ? SAMPLE_TONE_RESULT : null)
  const [copiedOptimized, setCopiedOptimized] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  useEffect(() => {
    const newDrafts = sampleMode && reviewDrafts.length === 0 ? SAMPLE_DRAFTS : reviewDrafts
    setEditableDrafts(newDrafts)
    setSelectedIndex(null)
    setToneResult(sampleMode ? SAMPLE_TONE_RESULT : null)
    setOptimizeError(null)
  }, [sampleMode, reviewDrafts])

  const handleTextChange = useCallback((index: number, newText: string) => {
    setEditableDrafts((prev) =>
      prev.map((d, i) => (i === index ? { ...d, text: newText, character_count: newText.length } : d))
    )
  }, [])

  const handleOptimize = useCallback(async () => {
    if (selectedIndex === null || !editableDrafts[selectedIndex]) return
    const draft = editableDrafts[selectedIndex]
    const platform = targetPlatform || draft.platform || 'LinkedIn'
    setIsOptimizing(true)
    setOptimizeError(null)
    setToneResult(null)
    setActiveAgentId(TONE_OPTIMIZER_ID)

    try {
      const result = await callAIAgent(
        `Optimize the following draft for ${platform} tone. Target platform: ${platform}.\n\nDraft text: ${draft.text}`,
        TONE_OPTIMIZER_ID
      )
      if (result?.success) {
        const parsed = safeParseResult(result?.response?.result)
        if (parsed) {
          setToneResult({
            original_text: parsed?.original_text ?? draft.text,
            optimized_text: parsed?.optimized_text ?? '',
            platform: parsed?.platform ?? platform,
            changes_made: Array.isArray(parsed?.changes_made) ? parsed.changes_made : [],
            tone_score: typeof parsed?.tone_score === 'number' ? parsed.tone_score : 0,
            suggestions: Array.isArray(parsed?.suggestions) ? parsed.suggestions : [],
          })
        } else {
          setOptimizeError('Failed to parse optimization result.')
        }
      } else {
        setOptimizeError(result?.error ?? 'Optimization failed. Please try again.')
      }
    } catch {
      setOptimizeError('Network error. Please try again.')
    }
    setIsOptimizing(false)
    setActiveAgentId(null)
  }, [selectedIndex, editableDrafts, targetPlatform])

  const handleReplaceOriginal = useCallback(() => {
    if (selectedIndex === null || !toneResult?.optimized_text) return
    setEditableDrafts((prev) =>
      prev.map((d, i) =>
        i === selectedIndex
          ? { ...d, text: toneResult.optimized_text, character_count: toneResult.optimized_text.length }
          : d
      )
    )
  }, [selectedIndex, toneResult])

  const handleCopyOptimized = useCallback(() => {
    if (toneResult?.optimized_text) {
      navigator.clipboard.writeText(toneResult.optimized_text).catch(() => {})
      setCopiedOptimized(true)
      setTimeout(() => setCopiedOptimized(false), 2000)
    }
  }, [toneResult])

  return (
    <ScrollArea className="h-[calc(100vh-80px)]">
      <div className="space-y-6 pr-4">
        {/* Drafts Section */}
        <div>
          <h2 className="text-sm font-serif font-bold tracking-tight uppercase mb-4">Review Drafts</h2>
          {editableDrafts.length === 0 ? (
            <div className="border border-dashed border-border p-12 text-center">
              <FiEdit3 className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <h3 className="text-sm font-serif font-semibold mb-1">No drafts to review</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                Generate content from the Dashboard first, then come here to review and optimize your drafts.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {editableDrafts.map((draft, i) => {
                const isSelected = selectedIndex === i
                const hashtags = Array.isArray(draft?.hashtags) ? draft.hashtags : []
                const sources = Array.isArray(draft?.context_sources) ? draft.context_sources : []

                return (
                  <Card
                    key={i}
                    className={cn(
                      'border shadow-none transition-colors',
                      isSelected ? 'border-foreground' : 'border-border'
                    )}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => setSelectedIndex(isSelected ? null : i)}
                            />
                            <div className="w-7 h-7 border border-border flex items-center justify-center bg-muted">
                              {getPlatformIcon(draft?.platform ?? '')}
                            </div>
                            <span className="text-sm font-sans font-semibold tracking-tight">
                              {getPlatformLabel(draft?.platform ?? '')}
                            </span>
                          </label>
                        </div>
                        <Badge variant="secondary" className="text-xs font-mono shadow-none">
                          {draft?.character_count ?? 0} chars
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pb-3">
                      <Textarea
                        value={draft?.text ?? ''}
                        onChange={(e) => handleTextChange(i, e.target.value)}
                        rows={6}
                        className="shadow-none text-sm font-sans leading-relaxed resize-none"
                      />
                      {hashtags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {hashtags.map((tag, j) => (
                            <Badge key={j} variant="outline" className="text-xs font-mono shadow-none">
                              <FiHash className="w-2.5 h-2.5 mr-0.5" />
                              {typeof tag === 'string' ? tag.replace('#', '') : String(tag)}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                    <CardFooter className="pt-0">
                      <div className="flex items-center gap-1.5">
                        {sources.map((src, j) => (
                          <Badge key={j} variant="secondary" className="text-xs shadow-none">
                            {typeof src === 'string' ? src : String(src)}
                          </Badge>
                        ))}
                      </div>
                    </CardFooter>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        {/* Tone Optimizer Section */}
        {editableDrafts.length > 0 && (
          <div>
            <Separator className="mb-6" />
            <h2 className="text-sm font-serif font-bold tracking-tight uppercase mb-4">Tone Optimization</h2>
            <Card className="border border-border shadow-none">
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-end gap-4">
                  <div className="flex-1 space-y-1.5">
                    <Label className="text-xs font-semibold uppercase tracking-wider">Target Tone</Label>
                    <Select value={targetPlatform} onValueChange={setTargetPlatform}>
                      <SelectTrigger className="shadow-none text-sm">
                        <SelectValue placeholder="Select platform tone" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LinkedIn">Professional (LinkedIn)</SelectItem>
                        <SelectItem value="Twitter">Concise (Twitter / X)</SelectItem>
                        <SelectItem value="Instagram">Casual (Instagram)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={handleOptimize}
                    disabled={selectedIndex === null || isOptimizing}
                    variant="outline"
                    className="shadow-none text-sm"
                  >
                    {isOptimizing ? (
                      <>
                        <FiLoader className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        Optimizing...
                      </>
                    ) : (
                      <>
                        <FiRefreshCw className="w-3.5 h-3.5 mr-1.5" />
                        Optimize Tone
                      </>
                    )}
                  </Button>
                </div>
                {selectedIndex === null && (
                  <p className="text-xs text-muted-foreground">Select a draft above to optimize its tone for a specific platform.</p>
                )}
                {optimizeError && (
                  <div className="flex items-center gap-2 text-sm text-destructive">
                    <FiAlertCircle className="w-4 h-4 shrink-0" />
                    <span>{optimizeError}</span>
                  </div>
                )}
                {isOptimizing && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <FiLoader className="w-3.5 h-3.5 animate-spin" />
                      <span>Analyzing and optimizing tone...</span>
                    </div>
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tone Optimization Result */}
        {toneResult && !isOptimizing && (
          <Card className="border border-border shadow-none">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-serif font-semibold tracking-tight">Optimization Result</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs shadow-none">
                    {getPlatformLabel(toneResult?.platform ?? '')}
                  </Badge>
                  <Badge
                    className={cn(
                      'text-xs shadow-none',
                      (toneResult?.tone_score ?? 0) >= 8
                        ? 'bg-green-600 text-white hover:bg-green-700'
                        : (toneResult?.tone_score ?? 0) >= 5
                        ? 'bg-yellow-600 text-white hover:bg-yellow-700'
                        : 'bg-red-600 text-white hover:bg-red-700'
                    )}
                  >
                    <FiStar className="w-3 h-3 mr-1" />
                    {toneResult?.tone_score ?? 0}/10
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Tabs defaultValue="comparison" className="w-full">
                <TabsList className="shadow-none w-full justify-start bg-muted">
                  <TabsTrigger value="comparison" className="shadow-none text-xs">
                    Before / After
                  </TabsTrigger>
                  <TabsTrigger value="changes" className="shadow-none text-xs">
                    Changes Made
                  </TabsTrigger>
                  <TabsTrigger value="suggestions" className="shadow-none text-xs">
                    Suggestions
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="comparison" className="mt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Original</p>
                      <div className="p-4 border border-border bg-muted/30 text-sm leading-relaxed whitespace-pre-wrap min-h-[120px]">
                        {toneResult?.original_text ?? ''}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Optimized</p>
                      <div className="p-4 border-2 border-foreground bg-card text-sm leading-relaxed whitespace-pre-wrap min-h-[120px]">
                        {toneResult?.optimized_text ?? ''}
                      </div>
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="changes" className="mt-4">
                  <ul className="space-y-2">
                    {Array.isArray(toneResult?.changes_made) &&
                      toneResult.changes_made.map((change, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm leading-relaxed">
                          <FiCheck className="w-3.5 h-3.5 mt-0.5 text-green-600 shrink-0" />
                          <span>{typeof change === 'string' ? change : String(change)}</span>
                        </li>
                      ))}
                  </ul>
                </TabsContent>
                <TabsContent value="suggestions" className="mt-4">
                  <ul className="space-y-2">
                    {Array.isArray(toneResult?.suggestions) &&
                      toneResult.suggestions.map((sug, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm leading-relaxed">
                          <FiStar className="w-3.5 h-3.5 mt-0.5 text-muted-foreground shrink-0" />
                          <span>{typeof sug === 'string' ? sug : String(sug)}</span>
                        </li>
                      ))}
                  </ul>
                </TabsContent>
              </Tabs>
            </CardContent>
            <CardFooter className="gap-2">
              <Button variant="outline" size="sm" onClick={handleCopyOptimized} className="shadow-none text-xs">
                {copiedOptimized ? (
                  <>
                    <FiCheck className="w-3 h-3 mr-1 text-green-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <FiCopy className="w-3 h-3 mr-1" />
                    Copy Optimized
                  </>
                )}
              </Button>
              <Button size="sm" onClick={handleReplaceOriginal} disabled={selectedIndex === null} className="shadow-none text-xs">
                <FiRefreshCw className="w-3 h-3 mr-1" />
                Replace Original
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* Campaign Ideas */}
        {displayCampaigns.length > 0 && (
          <div>
            <Separator className="mb-6" />
            <h2 className="text-sm font-serif font-bold tracking-tight uppercase mb-4">Campaign Ideas</h2>
            <div className="space-y-3">
              {displayCampaigns.map((campaign, i) => (
                <CampaignCard key={i} campaign={campaign} />
              ))}
            </div>
          </div>
        )}

        {/* Context Summary */}
        {displayContext && (
          <div>
            <Separator className="mb-6" />
            <ContextSummaryPanel context={displayContext} />
          </div>
        )}

        {/* Agent Status at bottom of review */}
        <AgentStatusPanel activeAgentId={activeAgentId} />
      </div>
    </ScrollArea>
  )
}

// ============================================================
// SCREEN: CONTENT HISTORY
// ============================================================

function HistoryScreen({
  sampleMode,
  history,
  onViewEntry,
}: {
  sampleMode: boolean
  history: HistoryEntry[]
  onViewEntry: (entry: HistoryEntry) => void
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [platformFilter, setPlatformFilter] = useState<string>('all')

  const sampleHistory: HistoryEntry[] = sampleMode
    ? [
        {
          id: 'sample-1',
          timestamp: '2025-02-20T14:30:00Z',
          topic: 'AI-Powered Analytics Dashboard Launch',
          platforms: ['LinkedIn', 'Twitter', 'Instagram'],
          drafts: SAMPLE_DRAFTS,
          campaign_ideas: SAMPLE_CAMPAIGNS,
          context_summary: SAMPLE_CONTEXT,
        },
        {
          id: 'sample-2',
          timestamp: '2025-02-18T09:15:00Z',
          topic: 'Q1 Engineering Update',
          platforms: ['LinkedIn', 'Twitter'],
          drafts: [
            {
              platform: 'LinkedIn',
              text: 'Our engineering team closed 47 issues and shipped 3 major features this quarter. Highlights include the new REST API v2, improved data pipeline, and real-time collaboration mode.',
              character_count: 192,
              hashtags: ['#Engineering', '#Update'],
              context_sources: ['GitHub', 'Notion'],
            },
          ],
          campaign_ideas: [],
          context_summary: {
            gmail_context: 'Team standup notes and client feedback threads.',
            github_context: '47 closed issues, 3 feature branches merged.',
            notion_context: 'Q1 engineering roadmap and sprint retrospectives.',
          },
        },
        {
          id: 'sample-3',
          timestamp: '2025-02-15T11:00:00Z',
          topic: 'Customer Appreciation Campaign',
          platforms: ['Instagram', 'Twitter'],
          drafts: [
            {
              platform: 'Instagram',
              text: 'To every customer who believed in us from day one: thank you. Your feedback shapes everything we build. This is just the beginning.',
              character_count: 144,
              hashtags: ['#CustomerLove', '#ThankYou', '#Community'],
              context_sources: ['Gmail', 'Notion'],
            },
            {
              platform: 'Twitter',
              text: 'We do not just build products. We build them with you. Thank you to our incredible community for the feedback, support, and trust.',
              character_count: 138,
              hashtags: ['#Community', '#Grateful'],
              context_sources: ['Gmail'],
            },
          ],
          campaign_ideas: [],
          context_summary: {
            gmail_context: 'Positive customer feedback threads and support success stories.',
            github_context: '',
            notion_context: 'Community engagement strategy and brand pillars.',
          },
        },
      ]
    : []

  const allHistory = [...history, ...sampleHistory]

  const filtered = allHistory.filter((entry) => {
    const matchesSearch = !searchTerm.trim() || (entry?.topic ?? '').toLowerCase().includes(searchTerm.toLowerCase())
    const matchesPlatform =
      platformFilter === 'all' ||
      (Array.isArray(entry?.platforms) &&
        entry.platforms.some((p) => (typeof p === 'string' ? p : '').toLowerCase() === platformFilter.toLowerCase()))
    return matchesSearch && matchesPlatform
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-serif font-bold tracking-tight mb-1">Content History</h2>
        <p className="text-xs text-muted-foreground">Previously generated content and campaigns.</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search by topic..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 shadow-none text-sm"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <FiX className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {['all', 'LinkedIn', 'Twitter', 'Instagram'].map((p) => (
            <Button
              key={p}
              variant={platformFilter === p ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPlatformFilter(p)}
              className="shadow-none text-xs capitalize"
            >
              {p === 'all' ? 'All' : p}
            </Button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-border p-12 text-center">
          <FiClock className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-sm font-serif font-semibold mb-1">No content found</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
            {history.length === 0 && !sampleMode
              ? 'Head to the Dashboard to create your first draft. Your content history will appear here.'
              : 'No results match your current filter. Try adjusting your search or platform filter.'}
          </p>
        </div>
      ) : (
        <ScrollArea className="h-[calc(100vh-240px)]">
          <div className="space-y-3 pr-4">
            {filtered.map((entry) => {
              const entryDrafts = Array.isArray(entry?.drafts) ? entry.drafts : []
              const platforms = Array.isArray(entry?.platforms) ? entry.platforms : []
              const dateStr = entry?.timestamp
                ? new Date(entry.timestamp).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })
                : 'Unknown date'
              const preview =
                entryDrafts.length > 0
                  ? (entryDrafts[0]?.text ?? '').slice(0, 120) + ((entryDrafts[0]?.text ?? '').length > 120 ? '...' : '')
                  : 'No draft content'

              return (
                <Card key={entry.id} className="border border-border shadow-none">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-sm font-serif font-semibold tracking-tight">
                          {entry?.topic ?? 'Untitled'}
                        </CardTitle>
                        <CardDescription className="text-xs">{dateStr}</CardDescription>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {platforms.map((p, i) => (
                          <Badge key={i} variant="secondary" className="text-xs shadow-none">
                            {typeof p === 'string' ? p : String(p)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pb-2">
                    <p className="text-xs text-muted-foreground leading-relaxed">{preview}</p>
                  </CardContent>
                  <CardFooter className="pt-0">
                    <div className="flex items-center justify-between w-full">
                      <span className="text-xs text-muted-foreground">
                        {entryDrafts.length} draft{entryDrafts.length !== 1 ? 's' : ''}
                      </span>
                      <Button variant="outline" size="sm" className="shadow-none text-xs" onClick={() => onViewEntry(entry)}>
                        View Full
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  )
}

// ============================================================
// SCREEN: SETTINGS
// ============================================================

function SettingsScreen({ sampleMode }: { sampleMode: boolean }) {
  const [brandVoice, setBrandVoice] = useState('')
  const [defaultPlatform, setDefaultPlatform] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    try {
      const storedVoice = localStorage.getItem('contentcraft_brand_voice')
      const storedPlatform = localStorage.getItem('contentcraft_default_platform')
      if (storedVoice) setBrandVoice(storedVoice)
      if (storedPlatform) setDefaultPlatform(storedPlatform)
    } catch {
      // localStorage unavailable
    }
  }, [])

  useEffect(() => {
    if (sampleMode && !brandVoice) {
      setBrandVoice(
        'Our brand voice is professional yet approachable. We lead with data-driven insights and emphasize clarity over jargon. Key attributes: confident, helpful, technically credible, forward-thinking.'
      )
    }
  }, [sampleMode, brandVoice])

  const handleSave = useCallback(() => {
    try {
      localStorage.setItem('contentcraft_brand_voice', brandVoice)
      localStorage.setItem('contentcraft_default_platform', defaultPlatform)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      // localStorage unavailable
    }
  }, [brandVoice, defaultPlatform])

  const integrations = [
    {
      name: 'Gmail',
      description: 'Extracts email threads and messaging context for content generation.',
      icon: <FiMail className="w-5 h-5" />,
    },
    {
      name: 'GitHub',
      description: 'Retrieves repository activity, releases, and technical context.',
      icon: <FiGithub className="w-5 h-5" />,
    },
    {
      name: 'Notion',
      description: 'Fetches brand guidelines, campaign briefs, and strategy documents.',
      icon: <FiFileText className="w-5 h-5" />,
    },
  ]

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-base font-serif font-bold tracking-tight mb-1">Settings</h2>
        <p className="text-xs text-muted-foreground">Manage integrations and brand preferences.</p>
      </div>

      {/* Integration Status */}
      <div>
        <h3 className="text-sm font-serif font-semibold tracking-tight uppercase mb-3">Integrations</h3>
        <div className="space-y-3">
          {integrations.map((intg) => (
            <Card key={intg.name} className="border border-border shadow-none">
              <CardContent className="py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 border border-border flex items-center justify-center text-muted-foreground">
                    {intg.icon}
                  </div>
                  <div>
                    <p className="text-sm font-sans font-semibold">{intg.name}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">{intg.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-600" />
                  <span className="text-xs font-sans font-medium text-green-700">Connected</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Separator />

      {/* Brand Voice */}
      <div>
        <h3 className="text-sm font-serif font-semibold tracking-tight uppercase mb-3">Brand Voice</h3>
        <Card className="border border-border shadow-none">
          <CardContent className="pt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="brand-voice" className="text-xs font-semibold uppercase tracking-wider">
                Brand Guidelines / Voice Notes
              </Label>
              <Textarea
                id="brand-voice"
                placeholder="Describe your brand voice, tone preferences, key messaging pillars, words to avoid, etc."
                value={brandVoice}
                onChange={(e) => setBrandVoice(e.target.value)}
                rows={5}
                className="shadow-none text-sm resize-none"
              />
              <p className="text-xs text-muted-foreground">
                These notes will be included with every content brief sent to the orchestrator.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider">Default Platform</Label>
              <Select value={defaultPlatform} onValueChange={setDefaultPlatform}>
                <SelectTrigger className="shadow-none text-sm max-w-xs">
                  <SelectValue placeholder="Select default platform" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LinkedIn">LinkedIn</SelectItem>
                  <SelectItem value="Twitter">Twitter / X</SelectItem>
                  <SelectItem value="Instagram">Instagram</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
          <CardFooter>
            <Button onClick={handleSave} className="shadow-none text-sm">
              {saved ? (
                <>
                  <FiCheck className="w-3.5 h-3.5 mr-1.5" />
                  Saved
                </>
              ) : (
                'Save Preferences'
              )}
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Agent Network */}
      <div>
        <Separator className="mb-6" />
        <h3 className="text-sm font-serif font-semibold tracking-tight uppercase mb-3">Agent Network</h3>
        <AgentStatusPanel activeAgentId={null} />
      </div>
    </div>
  )
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function Page() {
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)

  // Dashboard state
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [campaigns, setCampaigns] = useState<CampaignIdea[]>([])
  const [contextSummary, setContextSummary] = useState<ContextSummary | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Review state
  const [reviewDrafts, setReviewDrafts] = useState<Draft[]>([])
  const [reviewCampaigns, setReviewCampaigns] = useState<CampaignIdea[]>([])
  const [reviewContext, setReviewContext] = useState<ContextSummary | null>(null)

  // History state
  const [history, setHistory] = useState<HistoryEntry[]>([])

  // Load history from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('contentcraft_history')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setHistory(parsed)
        }
      }
    } catch {
      // localStorage unavailable
    }
  }, [])

  const handleGenerate = useCallback(
    async (brief: ContentBrief) => {
      setIsGenerating(true)
      setGenerateError(null)
      setActiveAgentId(ORCHESTRATOR_ID)
      setDrafts([])
      setCampaigns([])
      setContextSummary(null)

      try {
        let brandVoice = ''
        try {
          brandVoice = localStorage.getItem('contentcraft_brand_voice') ?? ''
        } catch {
          // ignore
        }

        const platformStr = brief.platforms.join(', ')
        let message = `Generate content about "${brief.topic}" for the following platforms: ${platformStr}.`
        if (brief.goal.trim()) {
          message += ` Campaign goal: ${brief.goal.trim()}.`
        }
        if (brief.repo.trim()) {
          message += ` Repository name: ${brief.repo.trim()}.`
        }
        if (brandVoice.trim()) {
          message += ` Brand voice guidelines: ${brandVoice.trim()}.`
        }

        const result = await callAIAgent(message, ORCHESTRATOR_ID)

        if (result?.success) {
          const parsed = safeParseResult(result?.response?.result)
          if (parsed) {
            const newDrafts: Draft[] = Array.isArray(parsed?.drafts)
              ? parsed.drafts.map((d: any) => ({
                  platform: d?.platform ?? '',
                  text: d?.text ?? '',
                  character_count: typeof d?.character_count === 'number' ? d.character_count : (d?.text ?? '').length,
                  hashtags: Array.isArray(d?.hashtags) ? d.hashtags : [],
                  context_sources: Array.isArray(d?.context_sources) ? d.context_sources : [],
                }))
              : []

            const newCampaigns: CampaignIdea[] = Array.isArray(parsed?.campaign_ideas)
              ? parsed.campaign_ideas.map((c: any) => ({
                  title: c?.title ?? '',
                  description: c?.description ?? '',
                  channels: Array.isArray(c?.channels) ? c.channels : [],
                  key_messages: Array.isArray(c?.key_messages) ? c.key_messages : [],
                  timeline: c?.timeline ?? '',
                }))
              : []

            const newContext: ContextSummary | null = parsed?.context_summary
              ? {
                  gmail_context: parsed.context_summary?.gmail_context ?? '',
                  github_context: parsed.context_summary?.github_context ?? '',
                  notion_context: parsed.context_summary?.notion_context ?? '',
                }
              : null

            setDrafts(newDrafts)
            setCampaigns(newCampaigns)
            setContextSummary(newContext)

            // Save to history
            if (newDrafts.length > 0) {
              const entry: HistoryEntry = {
                id: generateId(),
                timestamp: new Date().toISOString(),
                topic: brief.topic,
                platforms: brief.platforms,
                drafts: newDrafts,
                campaign_ideas: newCampaigns,
                context_summary: newContext ?? {
                  gmail_context: '',
                  github_context: '',
                  notion_context: '',
                },
              }
              setHistory((prev) => {
                const updated = [entry, ...prev]
                try {
                  localStorage.setItem('contentcraft_history', JSON.stringify(updated))
                } catch {
                  // ignore
                }
                return updated
              })
            }
          } else {
            // Try to extract as text
            const textResult = result?.response?.message ?? result?.response?.result?.text ?? ''
            if (textResult) {
              const fallbackDraft: Draft = {
                platform: 'General',
                text: typeof textResult === 'string' ? textResult : JSON.stringify(textResult),
                character_count: typeof textResult === 'string' ? textResult.length : 0,
                hashtags: [],
                context_sources: [],
              }
              setDrafts([fallbackDraft])
            } else {
              setGenerateError('Received an empty or unparseable response from the agent.')
            }
          }
        } else {
          setGenerateError(result?.error ?? 'Content generation failed. Please try again.')
        }
      } catch {
        setGenerateError('Network error. Please check your connection and try again.')
      }

      setIsGenerating(false)
      setActiveAgentId(null)
    },
    []
  )

  const handleNavigateToReview = useCallback((d: Draft[], c: CampaignIdea[], ctx: ContextSummary | null) => {
    setReviewDrafts(d)
    setReviewCampaigns(c)
    setReviewContext(ctx)
    setActiveScreen('review')
  }, [])

  const handleViewHistoryEntry = useCallback((entry: HistoryEntry) => {
    const entryDrafts = Array.isArray(entry?.drafts) ? entry.drafts : []
    const entryCampaigns = Array.isArray(entry?.campaign_ideas) ? entry.campaign_ideas : []
    const entryContext = entry?.context_summary ?? null
    setReviewDrafts(entryDrafts)
    setReviewCampaigns(entryCampaigns)
    setReviewContext(entryContext)
    setActiveScreen('review')
  }, [])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        <SidebarNav activeScreen={activeScreen} onNavigate={setActiveScreen} />

        <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Top Header */}
          <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-card shrink-0">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-serif font-bold tracking-tight">
                {activeScreen === 'dashboard' && 'Dashboard'}
                {activeScreen === 'review' && 'Content Review'}
                {activeScreen === 'history' && 'Content History'}
                {activeScreen === 'settings' && 'Settings'}
              </h2>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-sans cursor-pointer">
                  Sample Data
                </Label>
                <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
              </div>
            </div>
          </header>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-6">
            {activeScreen === 'dashboard' && (
              <DashboardScreen
                sampleMode={sampleMode}
                onNavigateToReview={handleNavigateToReview}
                drafts={drafts}
                campaigns={campaigns}
                contextSummary={contextSummary}
                isGenerating={isGenerating}
                error={generateError}
                activeAgentId={activeAgentId}
                onGenerate={handleGenerate}
              />
            )}
            {activeScreen === 'review' && (
              <ReviewScreen
                sampleMode={sampleMode}
                reviewDrafts={reviewDrafts}
                reviewCampaigns={reviewCampaigns}
                reviewContext={reviewContext}
              />
            )}
            {activeScreen === 'history' && (
              <HistoryScreen sampleMode={sampleMode} history={history} onViewEntry={handleViewHistoryEntry} />
            )}
            {activeScreen === 'settings' && <SettingsScreen sampleMode={sampleMode} />}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
