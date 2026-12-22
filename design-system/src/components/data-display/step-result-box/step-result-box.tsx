'use client';

import { CheckIcon, CopyIcon, DownloadIcon, XIcon } from 'lucide-react';
import { useCopyToClipboard } from '../../../use-copy-to-clipboard';
import { Button } from '../../actions/button/button';

type Props = {
	id: number;
	value: string | object | string[] | null;
	filename: string;
	summary?: string;
	onClear: () => void;
};

export const StepResultBox = ({ id, value, filename, summary, onClear }: Props) => {
	const { copied, copy } = useCopyToClipboard(1200);

	if (!value) {
		return null;
	}

	const isObject = typeof value === 'object';
	const text = isObject ? JSON.stringify(value, null, 2) : String(value);

	const handleDownload = () => {
		const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	};

	return (
		<div className="bg-muted border-border w-full min-w-0 overflow-hidden rounded-lg border text-xs">
			<div className="bg-background border-border flex items-center justify-end gap-1 border-b px-2 py-1">
				{summary && <p className="text-foreground mr-auto pl-1 text-sm font-medium">{summary}</p>}

				<Button size="icon" variant="ghost" onClick={() => copy(text)} title="Copy to clipboard">
					{copied ? <CheckIcon className="text-confirm h-3 w-3" /> : <CopyIcon className="h-3 w-3" />}
				</Button>

				<Button size="icon" variant="ghost" onClick={handleDownload} title="Download file">
					<DownloadIcon className="h-3 w-3" />
				</Button>

				<Button size="icon" variant="ghost" onClick={onClear} title="Clear result">
					<XIcon className="h-3 w-3" />
				</Button>
			</div>

			<pre data-testid={`step-result-box-${id}`} className="max-h-[240px] overflow-auto p-3 whitespace-pre">
				{text}
			</pre>
		</div>
	);
};
