import type { FigureId } from '@/lib/blog'

/**
 * Diagrams for the blog posts.
 *
 * Hand-written SVG rather than raster images: each figure is a few KB, stays
 * crisp at any zoom, inherits the site palette, and needs no build step. They
 * are switched on an explicit id rather than looked up dynamically, so no
 * user-controlled value ever reaches a `d` attribute or a path.
 *
 * Every figure carries `role="img"` and an `aria-label` describing what it
 * shows, because a diagram that a screen reader cannot describe is decoration
 * masquerading as content. The visible text inside each SVG is `aria-hidden`,
 * since the label already carries the meaning.
 */

const INK = 'var(--ink)'
const MUTED = 'var(--muted)'
const LIME = 'var(--lime)'
const DEEP = 'var(--lime-deep)'
const LINE = 'var(--line)'
const PAPER = 'var(--surface)'

const DIAGRAM_NAMES: Record<string, string> = {
  'fig-pipeline': 'Compression pipeline diagram',
  'fig-sizebars': 'File size comparison diagram',
  'fig-dataflow': 'File privacy diagram',
  'fig-formattree': 'File format guide diagram',
}

/** Keep the diagram readable without making the surrounding article overflow. */
function Figure({
  id,
  label,
  height,
  children,
}: {
  id: string
  label: string
  height: number
  children: React.ReactNode
}) {
  const compact = id === 'fig-formattree'
  const canvasWidth = compact ? 420 : 720
  return (
    <div className={`editorialDiagram${compact ? ' editorialDiagram--compact' : ''}`}>
      <div className="diagramViewport" role="region" aria-label={DIAGRAM_NAMES[id] || 'Article diagram'} tabIndex={0}>
        <svg
          className="figureSvg"
          viewBox={`0 0 ${canvasWidth} ${height}`}
          width={canvasWidth}
          height={height}
          role="img"
          aria-label={label}
          id={id}
          preserveAspectRatio="xMidYMid meet"
        >
          <g aria-hidden="true" fontFamily="var(--font-mono)" fontSize="12">
            {children}
          </g>
        </svg>
      </div>
      <p className="diagramScrollHint" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m7 7-5 5 5 5M2 12h20m-5-5 5 5-5 5" /></svg>
        Scroll sideways to read the diagram
      </p>
      <p className="diagramSummary" aria-hidden="true">{label}</p>
    </div>
  )
}

/** A labelled box in a flow diagram. */
function Node({
  x,
  y,
  w,
  h,
  label,
  sub,
  tone = 'plain',
}: {
  x: number
  y: number
  w: number
  h: number
  label: string
  sub?: string
  tone?: 'plain' | 'accent' | 'good'
}) {
  const fill = tone === 'accent' ? 'var(--ink)' : tone === 'good' ? '#eef6d8' : PAPER
  const stroke = tone === 'accent' ? INK : LINE
  const labelFill = tone === 'accent' ? '#fff' : INK
  const subFill = tone === 'accent' ? 'var(--lime)' : MUTED
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="6" fill={fill} stroke={stroke} />
      <text
        x={x + w / 2}
        y={sub ? y + h / 2 - 4 : y + h / 2 + 4}
        textAnchor="middle"
        fill={labelFill}
        fontWeight="700"
        fontSize="13"
        fontFamily="var(--font-sans)"
      >
        {label}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" fill={subFill} fontSize="11">
          {sub}
        </text>
      )}
    </g>
  )
}

/** An arrow between two points. */
function Arrow({ x1, y1, x2, y2, dashed = false }: { x1: number; y1: number; x2: number; y2: number; dashed?: boolean }) {
  return (
    <g stroke={MUTED} strokeWidth="1.5" fill="none" markerEnd="url(#arrowhead)">
      <line x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray={dashed ? '4 4' : undefined} />
    </g>
  )
}

const ArrowDefs = (
  <defs>
    <marker id="arrowhead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill={MUTED} />
    </marker>
  </defs>
)

// ───────────────────────────── pipeline ─────────────────────────────
function PipelineFigure() {
  const y = 60
  const h = 78
  const w = 122
  const gap = 20
  const startX = 12
  const nodes = [
    { label: 'Select file', sub: 'in this tab' },
    { label: 'Validate', sub: 'check bytes' },
    { label: 'Encode', sub: 'local engine' },
    { label: 'Measure', sub: 'actual bytes' },
    { label: 'Download', sub: 'a real file' },
  ]
  return (
    <Figure id="fig-pipeline" label="Five-stage pipeline: file selection, byte-level validation, encoding, size measurement, download. The file never leaves the browser tab." height={210}>
      {ArrowDefs}
      {nodes.map((node, i) => {
        const x = startX + i * (w + gap)
        return (
          <g key={node.label}>
            <Node x={x} y={y} w={w} h={h} label={node.label} sub={node.sub} tone={i === 2 ? 'accent' : 'plain'} />
            {i < nodes.length - 1 && <Arrow x1={x + w} y1={y + h / 2} x2={x + w + gap - 3} y2={y + h / 2} />}
          </g>
        )
      })}
      <text x={360} y={26} textAnchor="middle" fill={INK} fontSize="13" fontFamily="var(--font-sans)" fontWeight="700">
        Everything below runs on your device
      </text>
      <rect x={startX} y={168} width={5 * w + 4 * gap} height={26} rx="5" fill="#eef6d8" stroke={DEEP} />
      <text x={360} y={185} textAnchor="middle" fill={INK} fontSize="12">
        There is no upload step, and no endpoint to upload it to
      </text>
    </Figure>
  )
}

// ───────────────────────────── size bars ─────────────────────────────
function SizeBarsFigure() {
  const rows = [
    { label: 'Genuinely smaller', before: 300, after: 120, verdict: '60% smaller', tone: '#eef6d8', stroke: DEEP },
    { label: 'The same size', before: 220, after: 220, verdict: 'no size change', tone: PAPER, stroke: LINE },
    { label: 'Larger', before: 180, after: 190, verdict: '6% larger (rounded)', tone: '#fbeae7', stroke: 'var(--danger)' },
  ]
  const maxPx = 400
  const barH = 18
  return (
    <Figure id="fig-sizebars" label="Bar chart comparing original and output size for three outcomes: genuinely smaller, the same size, and larger. Only the first is a saving." height={230}>
      {rows.map((row, i) => {
        const y = 40 + i * 60
        const beforeW = (row.before / 300) * maxPx
        const afterW = (row.after / 300) * maxPx
        return (
          <g key={row.label}>
            <text x={12} y={y - 8} fill={INK} fontSize="13" fontFamily="var(--font-sans)" fontWeight="700">
              {row.label}
            </text>
            <rect x={12} y={y} width={beforeW} height={barH} rx="3" fill="none" stroke={MUTED} strokeDasharray="3 3" />
            <text x={16} y={y + 13} fill={MUTED} fontSize="11">
              original
            </text>
            <rect x={12} y={y + barH + 4} width={afterW} height={barH} rx="3" fill={row.tone} stroke={row.stroke} />
            <text x={16} y={y + barH + 17} fill={INK} fontSize="11">
              output
            </text>
            <text x={430} y={y + 22} fill={INK} fontSize="12" fontFamily="var(--font-sans)" fontWeight="700">
              {row.verdict}
            </text>
          </g>
        )
      })}
      <text x={12} y={218} fill={MUTED} fontSize="11">
        Only the first row is a saving. The other two are reported, never dressed up.
      </text>
    </Figure>
  )
}

// ───────────────────────────── image mode guide ─────────────────────────────
function QualityCurveFigure() {
  // Preserve the stored figure ID, but do not imply an unmeasured numeric curve.
  const modes = [
    { name: 'Balanced', description: 'Balance detail and file size for a general starting point.' },
    { name: 'High quality', description: 'Favor fine detail. A higher quality setting may save fewer bytes.' },
    { name: 'Maximum', description: 'Prioritize a smaller output. Check for visible artifacts before using it.' },
    { name: 'Target size', description: 'Try to meet a maximum byte size. An unreachable limit is reported clearly.' },
  ]
  return (
    <div className="compressionModeGuide" id="fig-qualitycurve" role="group" aria-label="Qualitative guide to the four image compression modes">
      <p className="modeGuideIntro">Choose for your actual output requirement</p>
      <dl>{modes.map(mode => <div key={mode.name}><dt>{mode.name}</dt><dd>{mode.description}</dd></div>)}</dl>
      <p className="modeGuideNote">This is qualitative guidance, not a measured size or quality chart. Original image dimensions are preserved. Recommended is the default: it chooses quality automatically and may select a smaller checked WebP or, for opaque images, JPG. Choose Keep each original format to retain the source format. PNG Lossless is an explicit exact-color choice; Recommended, Smart, Maximum and Target size may reduce colors visibly. PNG has no quality slider.</p>
    </div>
  )
}

// ───────────────────────────── data flow ─────────────────────────────
function DataFlowFigure() {
  return (
    <Figure id="fig-dataflow" label="Diagram contrasting data flow with code flow. Your file has a single path that stays inside the browser. Engine code and page assets travel over the network, but never carry your file." height={290}>
      <text x={12} y={24} fill={INK} fontSize="13" fontFamily="var(--font-sans)" fontWeight="700">
        Your file
      </text>
      <rect x={12} y={34} width={300} height={120} rx="8" fill="#eef6d8" stroke={DEEP} />
      <Node x={40} y={70} w={100} h={64} label="Browser tab" sub="memory" tone="good" />
      <Node x={184} y={70} w={100} h={64} label="Download" sub="a real file" tone="good" />
      <Arrow x1={140} y1={102} x2={182} y2={102} />
      <text x={162} y={80} textAnchor="middle" fill="var(--ok)" fontSize="12" fontFamily="var(--font-sans)" fontWeight="700">
        one path
      </text>
      <text x={162} y={172} textAnchor="middle" fill={MUTED} fontSize="11">
        never crosses the network
      </text>

      <text x={400} y={24} fill={INK} fontSize="13" fontFamily="var(--font-sans)" fontWeight="700">
        Page and engines
      </text>
      <rect x={400} y={34} width={308} height={120} rx="8" fill={PAPER} stroke={LINE} />
      <Node x={420} y={70} w={124} h={64} label="FFmpeg core" sub="on first use" />
      <Node x={568} y={70} w={120} h={64} label="Page assets" sub="Same origin" />
      <text x={564} y={172} textAnchor="middle" fill={MUTED} fontSize="11">
        fetched over the network, carrying no file
      </text>

      <rect x={12} y={196} width={696} height={72} rx="8" fill={INK} />
      <text x={360} y={222} textAnchor="middle" fill={LIME} fontSize="13" fontFamily="var(--font-sans)" fontWeight="700">
        Page assets travel over the network.
      </text>
      <text x={360} y={248} textAnchor="middle" fill="#fff" fontSize="13" fontFamily="var(--font-sans)" fontWeight="700">
        Your selected files are processed on your device.
      </text>
    </Figure>
  )
}

// ───────────────────────────── format tree ─────────────────────────────
function FormatTreeFigure() {
  const branches = [
    { need: 'A photo on a page', answer: 'WEBP, or JPG for old browsers', tone: 'accent' as const },
    { need: 'Flat colour, hard edges', answer: 'PNG — lossless', tone: 'plain' as const },
    { need: 'Transparency required', answer: 'PNG or WEBP, never JPG', tone: 'plain' as const },
    { need: 'Video for the web', answer: 'H.264 in MP4', tone: 'plain' as const },
    { need: 'Audio for the web', answer: 'MP3', tone: 'plain' as const },
  ]
  return (
    <Figure id="fig-formattree" label="Decision guide mapping what a file is for to the format to use: photographs to WEBP or JPG, flat colour to PNG, transparency to PNG or WEBP, video to H.264 MP4, and audio to MP3." height={290}>
      <text x={12} y={24} fill={MUTED} fontSize="11">
        Start from what the file is for, not from its extension.
      </text>
      {branches.map((branch, i) => {
        const y = 44 + i * 46
        return (
          <g key={branch.need}>
            <path
              d={`M 24 ${y + 16} C 60 ${y + 16}, 70 ${y + 16}, 96 ${y + 16}`}
              fill="none"
              stroke={LINE}
              strokeWidth="1.5"
            />
            <text x={104} y={y + 12} fill={INK} fontSize="13" fontFamily="var(--font-sans)" fontWeight="700">
              {branch.need}
            </text>
            <text x={104} y={y + 30} fill={MUTED} fontSize="12">
              {branch.answer}
            </text>
          </g>
        )
      })}
    </Figure>
  )
}

const FIGURES: Record<FigureId, () => React.JSX.Element> = {
  pipeline: PipelineFigure,
  sizebars: SizeBarsFigure,
  qualitycurve: QualityCurveFigure,
  dataflow: DataFlowFigure,
  formattree: FormatTreeFigure,
}

export default function BlogFigure({ figure }: { figure: FigureId }) {
  const Component = FIGURES[figure]
  return <Component />
}
