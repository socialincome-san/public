import { render, toPlainText } from '@react-email/render';
import type { ReactElement } from 'react';

export type RenderedEmailContent = {
	subject: string;
	html: string;
	text: string;
};

export const renderEmail = async (subject: string, element: ReactElement): Promise<RenderedEmailContent> => {
	const html = await render(element);

	return { subject, html, text: toPlainText(html) };
};
