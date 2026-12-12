import { buildPaybackLink, parsePaybackRequest } from './payback-link';

const parse = (query: string) => parsePaybackRequest(new URLSearchParams(query));

describe('parsePaybackRequest', () => {
	it('reads the amount and the name', () => {
		expect(parse('amount=50&name=Mike')).toEqual({ amount: 50, name: 'Mike' });
	});

	it('has no name when it is missing or blank', () => {
		expect(parse('amount=50')).toEqual({ amount: 50, name: null });
		expect(parse('amount=50&name=%20%20')).toEqual({ amount: 50, name: null });
	});

	it.each(['', 'amount=', 'amount=0', 'amount=12.50', 'amount=-5', 'amount=abc', 'amount=10001'])(
		'ignores links without a valid whole amount (%s)',
		(query) => {
			expect(parse(query)).toBeNull();
		},
	);

	it('keeps the largest payback amount', () => {
		expect(parse('amount=10000')?.amount).toBe(10000);
	});

	it.each(['Zoë', 'Jean-Luc', "O'Brien", 'Anna B.', 'Ngozi Adébáyọ̀'])('keeps the name %s', (name) => {
		expect(parse(`amount=5&name=${encodeURIComponent(name)}`)?.name).toBe(name);
	});

	it.each(['Pay IBAN CH93 0076 2011', 'Mike!', 'call +41 79', '<b>Mike</b>', 'https://example.com'])(
		'drops a name that is more than a name (%s)',
		(name) => {
			expect(parse(`amount=5&name=${encodeURIComponent(name)}`)).toEqual({ amount: 5, name: null });
		},
	);

	it('shortens long names', () => {
		expect(parse(`amount=5&name=${'a'.repeat(60)}`)?.name).toHaveLength(40);
	});

	it('shortens a long name without splitting a letter', () => {
		const name = `${'a'.repeat(39)}𠀀𠀀`;

		expect(parse(`amount=5&name=${encodeURIComponent(name)}`)?.name).toBe(`${'a'.repeat(39)}𠀀`);
	});
});

describe('buildPaybackLink', () => {
	it('links to the payback page of the audience with the amount and name', () => {
		expect(
			buildPaybackLink({
				language: 'en',
				currency: 'CHF',
				audience: 'individuals',
				amount: 50,
				name: ' Mike Muster ',
			}),
		).toBe('https://www.socialincome.org/en/chf/payback/individuals?amount=50&name=Mike+Muster');
	});

	it('leaves out a name that is not one', () => {
		expect(
			buildPaybackLink({ language: 'en', currency: 'CHF', audience: 'individuals', amount: 50, name: 'Pay IBAN 123' }),
		).toBe('https://www.socialincome.org/en/chf/payback/individuals?amount=50');
	});

	it('leaves out an empty name, and reads back what it built', () => {
		const link = buildPaybackLink({
			language: 'de',
			currency: 'EUR',
			audience: 'companies',
			amount: 120,
			name: '',
		});

		expect(link).toBe('https://www.socialincome.org/de/eur/payback/companies?amount=120');
		expect(parsePaybackRequest(new URL(link).searchParams)).toEqual({ amount: 120, name: null });
	});
});
