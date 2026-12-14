import React from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

interface MathTextProps {
  text?: string | null
  className?: string
  style?: React.CSSProperties
}

type Segment =
  | { type: 'text'; content: string }
  | { type: 'math'; content: string; display: boolean }

const LATEX_COMMANDS = new Set([
  'frac', 'dfrac', 'tfrac', 'cfrac', 'sqrt', 'cdot', 'times', 'div', 'pm', 'mp',
  'leq', 'geq', 'neq', 'approx', 'equiv', 'sim', 'propto', 'infty', 'partial',
  'pi', 'theta', 'alpha', 'beta', 'gamma', 'delta', 'Delta', 'sigma', 'Sigma',
  'lambda', 'mu', 'omega', 'Omega', 'phi', 'varphi', 'varepsilon',
  'sum', 'prod', 'int', 'oint', 'lim', 'log', 'ln', 'lg',
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
  'left', 'right', 'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr',
  'overline', 'underline', 'vec', 'hat', 'bar', 'tilde', 'dot', 'ddot',
  'text', 'textrm', 'mathrm', 'mathbf', 'mathbb', 'mathcal',
  'in', 'notin', 'subset', 'subseteq', 'supset', 'supseteq', 'cup', 'cap', 'emptyset',
  'forall', 'exists', 'nexists', 'neg', 'land', 'lor',
  'rightarrow', 'leftarrow', 'leftrightarrow', 'Rightarrow', 'Leftarrow', 'Leftrightarrow',
  'mapsto', 'to', 'implies', 'iff', 'binom', 'choose', 'angle', 'triangle', 'perp', 'parallel',
  'degree', 'circ',
])

function renderKatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    })
  } catch {
    return expr
  }
}

/** Read a balanced {...} group starting at `start` (where str[start] === '{'). */
function readBraceGroup(str: string, start: number): number {
  if (str[start] !== '{') return start
  let depth = 0
  let i = start
  while (i < str.length) {
    if (str[i] === '\\' && i + 1 < str.length) {
      i += 2
      continue
    }
    if (str[i] === '{') depth++
    else if (str[i] === '}') {
      depth--
      if (depth === 0) return i + 1
    }
    i++
  }
  return str.length
}

/** Read optional trailing scripts like ^{...}, ^2, _{...}, _i */
function readScripts(str: string, start: number): number {
  let i = start
  while (i < str.length && (str[i] === '^' || str[i] === '_')) {
    i++
    if (i < str.length && str[i] === '{') {
      i = readBraceGroup(str, i)
    } else if (i < str.length) {
      i++
    }
  }
  return i
}

/** Split plain text (without explicit math delimiters) into text & undelimited LaTeX segments. */
function splitUndelimitedLatex(text: string): Segment[] {
  const segments: Segment[] = []
  let i = 0
  let textStart = 0

  while (i < text.length) {
    if (text[i] === '\\') {
      // Read command name
      let cmdEnd = i + 1
      while (cmdEnd < text.length && /[a-zA-Z]/.test(text[cmdEnd])) {
        cmdEnd++
      }
      const cmd = text.slice(i + 1, cmdEnd)

      if (LATEX_COMMANDS.has(cmd)) {
        // Include optional leading unary minus if right before command (e.g., -\frac{1}{2t})
        let exprStart = i
        if (exprStart > textStart && text[exprStart - 1] === '-' && (exprStart - 1 === textStart || /[\s=(+\[]/.test(text[exprStart - 2]))) {
          exprStart--
        }

        if (exprStart > textStart) {
          segments.push({ type: 'text', content: text.slice(textStart, exprStart) })
        }

        let exprEnd = cmdEnd
        if (cmd === 'left') {
          // Consume until matching \right + delimiter
          const rightIdx = text.indexOf('\\right', exprEnd)
          if (rightIdx !== -1) {
            exprEnd = rightIdx + '\\right'.length
            if (exprEnd < text.length) {
              // consume delimiter after \right (e.g., ')', ']', '\}', '.')
              if (text[exprEnd] === '\\' && exprEnd + 1 < text.length) exprEnd += 2
              else exprEnd += 1
            }
            exprEnd = readScripts(text, exprEnd)
          }
        } else {
          // Consume optional [..] and all following {...} brace groups + scripts
          while (exprEnd < text.length) {
            // allow spaces between command and first '{' or '['
            let peek = exprEnd
            while (peek < text.length && text[peek] === ' ') peek++
            if (peek < text.length && text[peek] === '{') {
              exprEnd = readBraceGroup(text, peek)
            } else if (peek < text.length && text[peek] === '[' && (cmd === 'sqrt' || cmd === 'bigl' || cmd === 'bigr' || cmd === 'Bigl' || cmd === 'Bigr')) {
              const closeBracket = text.indexOf(']', peek)
              if (closeBracket !== -1) exprEnd = closeBracket + 1
              else break
            } else {
              break
            }
          }
          exprEnd = readScripts(text, exprEnd)
        }

        segments.push({
          type: 'math',
          content: text.slice(exprStart, exprEnd),
          display: false,
        })
        textStart = exprEnd
        i = exprEnd
        continue
      }
    }
    i++
  }

  if (textStart < text.length) {
    segments.push({ type: 'text', content: text.slice(textStart) })
  }
  return segments
}

function parseMathSegments(input: string): Segment[] {
  const segments: Segment[] = []
  // Match explicit delimiters: $$...$$, \[...\], \(...\), $...$
  const delimiterRegex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = delimiterRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push(...splitUndelimitedLatex(input.slice(lastIndex, match.index)))
    }
    const raw = match[0]
    if (raw.startsWith('$$') && raw.endsWith('$$')) {
      segments.push({ type: 'math', content: raw.slice(2, -2), display: true })
    } else if (raw.startsWith('\\[') && raw.endsWith('\\]')) {
      segments.push({ type: 'math', content: raw.slice(2, -2), display: true })
    } else if (raw.startsWith('\\(') && raw.endsWith('\\)')) {
      segments.push({ type: 'math', content: raw.slice(2, -2), display: false })
    } else if (raw.startsWith('$') && raw.endsWith('$')) {
      segments.push({ type: 'math', content: raw.slice(1, -1), display: false })
    }
    lastIndex = delimiterRegex.lastIndex
  }

  if (lastIndex < input.length) {
    segments.push(...splitUndelimitedLatex(input.slice(lastIndex)))
  }

  return segments
}

export const MathText: React.FC<MathTextProps> = ({ text, className, style }) => {
  if (!text) return null

  const segments = parseMathSegments(text)

  return (
    <span className={className} style={style}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          return <React.Fragment key={idx}>{seg.content}</React.Fragment>
        }
        const html = renderKatex(seg.content, seg.display)
        return (
          <span
            key={idx}
            dangerouslySetInnerHTML={{ __html: html }}
            style={seg.display ? { display: 'block', margin: '8px 0', overflowX: 'auto' } : undefined}
          />
        )
      })}
    </span>
  )
}
