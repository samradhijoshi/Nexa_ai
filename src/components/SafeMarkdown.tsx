import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[0.85em] text-indigo-700 dark:text-indigo-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function SafeMarkdown({ content }: { content: string }) {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed">
      {segments.map((seg, i) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return (
            <pre
              key={i}
              className="overflow-x-auto rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-slate-100 leading-5"
            >
              <code>{code.trimEnd()}</code>
            </pre>
          );
        }

        const lines = seg.split('\n');
        const nodes: ReactNode[] = [];
        let listItems: string[] = [];

        const flushList = (keySuffix: string) => {
          if (listItems.length === 0) return;
          nodes.push(
            <ul key={`ul-${i}-${keySuffix}`} className="list-disc pl-5 space-y-1">
              {listItems.map((item, liIdx) => (
                <li key={liIdx}>{renderInline(item)}</li>
              ))}
            </ul>
          );
          listItems = [];
        };

        lines.forEach((rawLine, lineIdx) => {
          const line = rawLine.trim();
          if (!line) {
            flushList(String(lineIdx));
            return;
          }
          if (line.startsWith('### ')) {
            flushList(String(lineIdx));
            nodes.push(
              <h4 key={`h4-${i}-${lineIdx}`} className="font-display font-semibold text-sm text-slate-900 dark:text-white pt-1">
                {renderInline(line.slice(4))}
              </h4>
            );
            return;
          }
          if (line.startsWith('## ')) {
            flushList(String(lineIdx));
            nodes.push(
              <h3 key={`h3-${i}-${lineIdx}`} className="font-display font-semibold text-base text-slate-900 dark:text-white pt-1">
                {renderInline(line.slice(3))}
              </h3>
            );
            return;
          }
          if (/^[-*•]\s+/.test(line)) {
            listItems.push(line.replace(/^[-*•]\s+/, ''));
            return;
          }
          if (/^\d+\.\s+/.test(line)) {
            listItems.push(line.replace(/^\d+\.\s+/, ''));
            return;
          }
          flushList(String(lineIdx));
          nodes.push(<p key={`p-${i}-${lineIdx}`}>{renderInline(line)}</p>);
        });
        flushList('end');
        return <div key={i} className="space-y-2">{nodes}</div>;
      })}
    </div>
  );
}
