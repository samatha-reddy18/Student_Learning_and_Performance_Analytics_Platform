import React from 'react';

interface QuestionTextProps {
  text: string;
  className?: string;
}

export function extractQuestionStyle(text: string): {
  style: 'THEORY' | 'CODING' | 'PROBLEM_SOLVING' | null;
  cleanText: string;
} {
  if (!text) return { style: null, cleanText: '' };
  const m = text.match(/^\[(Theory|Coding|Problem Solving)\]\s*/i);
  if (!m) return { style: null, cleanText: text };
  const label = m[1].toLowerCase();
  const style =
    label === 'coding' ? 'CODING' : label === 'problem solving' ? 'PROBLEM_SOLVING' : 'THEORY';
  return { style, cleanText: text.slice(m[0].length) };
}

const STYLE_BADGE: Record<'THEORY' | 'CODING' | 'PROBLEM_SOLVING', { label: string; cls: string }> = {
  THEORY: { label: 'Theory', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  CODING: { label: 'Coding', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  PROBLEM_SOLVING: { label: 'Problem Solving', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
};

export const QuestionText: React.FC<QuestionTextProps> = ({ text, className = '' }) => {
  const { style, cleanText } = extractQuestionStyle(text);
  // Split fenced code blocks ```lang\n...\n```
  const parts = cleanText.split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);

  return (
    <div className={`space-y-2 ${className}`}>
      {style && (
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STYLE_BADGE[style].cls}`}
        >
          {STYLE_BADGE[style].label}
        </span>
      )}
      {parts.map((part, i) => {
        const codeMatch = part.match(/^```([a-zA-Z0-9]*)\n([\s\S]*?)```$/);
        if (codeMatch) {
          return (
            <pre
              key={i}
              className="rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono p-3 overflow-x-auto leading-relaxed border border-slate-800"
            >
              <code>{codeMatch[2].trimEnd()}</code>
            </pre>
          );
        }
        if (!part.trim()) return null;
        return (
          <p key={i} className="whitespace-pre-wrap">
            {part.trim()}
          </p>
        );
      })}
    </div>
  );
};
