import { useState } from 'react';
import { Check } from 'lucide-react';

/** Tiny dependency-free highlighter: comments, strings, keywords, JSX tags. */
function highlight(src: string) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const re =
    /(\/\/[^\n]*)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|async|await|function|return|if|true|false)\b|(<\/?[A-Z][A-Za-z]*)/g;
  let out = '';
  let last = 0;
  for (const m of src.matchAll(re)) {
    out += esc(src.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 't';
    out += `<span class="tok-${cls}">${esc(m[0])}</span>`;
    last = m.index! + m[0].length;
  }
  return out + esc(src.slice(last));
}

export function CodeTabs({ files }: { files: Array<{ name: string; code: string }> }) {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const file = files[active]!;
  return (
    <div className="code">
      <div className="code-bar">
        <div className="code-tabs" role="tablist" aria-label="Example files">
          {files.map((f, i) => (
            <button key={f.name} role="tab" aria-selected={i === active} onClick={() => setActive(i)}>
              {f.name}
            </button>
          ))}
        </div>
        <button
          className="ghost small"
          onClick={() => {
            navigator.clipboard?.writeText(file.code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre>
        <code dangerouslySetInnerHTML={{ __html: highlight(file.code) }} />
      </pre>
    </div>
  );
}

export function InstallPill() {
  const cmd = 'npm i -D permission-preview msw';
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="install"
      onClick={() => {
        navigator.clipboard?.writeText(cmd);
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
      }}
      aria-label={`Copy install command: ${cmd}`}
    >
      <span className="prompt">$</span>
      <code>{cmd}</code>
      <span className="copy">
        {copied ? (
          <>
            Copied <Check size={12} strokeWidth={2.5} aria-hidden />
          </>
        ) : (
          'Copy'
        )}
      </span>
    </button>
  );
}
