import { useRef, useState } from 'react';

export const useCopyToClipboard = (timeout: number) => {
	const [result, setResult] = useState<'copied' | 'failed' | null>(null);
	const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

	const showResult = (next: 'copied' | 'failed') => {
		setResult(next);
		clearTimeout(resetTimer.current);
		resetTimer.current = setTimeout(() => setResult(null), timeout);
	};

	const copy = (text: string) => {
		navigator.clipboard.writeText(text).then(
			() => showResult('copied'),
			// The browser rejects when clipboard access is denied
			() => showResult('failed'),
		);
	};

	return { copied: result === 'copied', failed: result === 'failed', copy };
};
