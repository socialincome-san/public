import { getBioDocument, getBioText } from './person-bio';

const text = (value: string) => ({ type: 'text', text: value });
const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });
const doc = (...content: unknown[]) => ({ type: 'doc', content });

describe('getBioDocument', () => {
	it('turns a plain string, as saved before the field became rich text, into one paragraph', () => {
		expect(getBioDocument('  Founder of Social Income. ')).toEqual(doc(paragraph(text('Founder of Social Income.'))));
	});

	it('keeps a rich text as it is', () => {
		const bio = doc(paragraph(text('Ada leads the programs.')), paragraph(text('She joined in 2021.')));

		expect(getBioDocument(bio)).toEqual(bio);
	});

	it('leaves out tables, which the bio does not show', () => {
		const table = {
			type: 'table',
			content: [{ type: 'tableRow', content: [{ type: 'tableCell', content: [paragraph(text('Cell'))] }] }],
		};

		expect(getBioDocument(doc(paragraph(text('Ada leads the programs.')), table))).toEqual(
			doc(paragraph(text('Ada leads the programs.'))),
		);
		expect(getBioDocument(doc(table))).toBeUndefined();
	});

	it.each([undefined, null, '', '   ', doc(), doc(paragraph()), doc(paragraph(text('  '))), 42])(
		'has nothing for an empty bio (case %#: %p)',
		(bio) => {
			expect(getBioDocument(bio)).toBeUndefined();
		},
	);
});

describe('getBioText', () => {
	it('reads a plain string and a rich text alike', () => {
		expect(getBioText(' Founder of Social Income. ')).toBe('Founder of Social Income.');
		expect(getBioText(doc(paragraph(text('Ada leads the programs.')), paragraph(text('She joined in 2021.'))))).toBe(
			'Ada leads the programs. She joined in 2021.',
		);
	});

	it('is empty without a bio', () => {
		expect(getBioText(undefined)).toBe('');
	});
});
