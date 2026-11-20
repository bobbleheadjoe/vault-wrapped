const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;
const FENCED_CODE_RE = /```[\s\S]*?```/g;
const INLINE_CODE_RE = /`[^`\n]*`/g;
const WIKILINK_RE = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
const MD_LINK_RE = /\[([^\]]*)\]\(([^)]*)\)/g;
const HTML_TAG_RE = /<[^>]+>/g;
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu;

export function stripForCounting(content: string): string {
	let s = content.replace(FRONTMATTER_RE, "");
	s = s.replace(FENCED_CODE_RE, " ");
	s = s.replace(INLINE_CODE_RE, " ");
	s = s.replace(WIKILINK_RE, (_m, target: string, alias?: string) => {
		const text = alias ?? target.split("/").pop() ?? "";
		return ` ${text} `;
	});
	s = s.replace(MD_LINK_RE, (_m, label: string) => ` ${label} `);
	s = s.replace(HTML_TAG_RE, " ");
	return s;
}

export function countWords(content: string): number {
	const stripped = stripForCounting(content);
	const matches = stripped.match(WORD_RE);
	return matches ? matches.length : 0;
}

export function countChars(content: string): number {
	const stripped = stripForCounting(content);
	return [...stripped.replace(/\s+/g, "")].length;
}

export function countBoth(content: string): { words: number; chars: number } {
	const stripped = stripForCounting(content);
	const matches = stripped.match(WORD_RE);
	return {
		words: matches ? matches.length : 0,
		chars: [...stripped.replace(/\s+/g, "")].length,
	};
}
