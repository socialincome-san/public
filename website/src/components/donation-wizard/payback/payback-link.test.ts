import {
	buildPaybackLink,
	isPaybackSettledStep,
	isValidPaybackRequest,
	parsePaybackRequest,
	removePaybackParams,
} from './payback-link';

const parse = (query: string) => parsePaybackRequest(new URLSearchParams(`currency=CHF&${query}`), 'CHF');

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

describe('parsePaybackRequest currency', () => {
	it('ignores a link made for another currency than the page', () => {
		// The locale switcher keeps the query, so CHF 50 must not turn into EUR 50
		expect(parsePaybackRequest(new URLSearchParams('amount=50&currency=CHF'), 'EUR')).toBeNull();
	});

	it('ignores a link without a currency', () => {
		expect(parsePaybackRequest(new URLSearchParams('amount=50'), 'CHF')).toBeNull();
	});

	it('reads the first of repeated parameters', () => {
		expect(parsePaybackRequest(new URLSearchParams('amount=50&amount=60&currency=CHF'), 'CHF')).toEqual({
			amount: 50,
			name: null,
		});
	});
});

describe('isValidPaybackRequest', () => {
	it('accepts a payback as a link would give it', () => {
		expect(isValidPaybackRequest({ amount: 50, name: 'Mike' })).toBe(true);
		expect(isValidPaybackRequest({ amount: 50, name: null })).toBe(true);
	});

	it.each([
		{ amount: 0, name: null },
		{ amount: 12.5, name: null },
		{ amount: 10001, name: null },
		{ amount: '50', name: null },
		{ amount: 50, name: 'Pay IBAN CH93' },
		{ amount: 50, name: 5 },
	])('rejects what no link can give (%o)', (value) => {
		expect(isValidPaybackRequest(value)).toBe(false);
	});
});

describe('removePaybackParams', () => {
	it('removes the payback and keeps everything else', () => {
		const url = new URL(
			'https://www.socialincome.org/en/chf/payback/individuals?amount=50&currency=CHF&name=Mike&utm=x#top',
		);

		expect(removePaybackParams(url)?.toString()).toBe('https://www.socialincome.org/en/chf/payback/individuals?utm=x#top');
	});

	it('leaves a URL without a payback alone', () => {
		expect(removePaybackParams(new URL('https://www.socialincome.org/en/chf/donate?utm=x'))).toBeNull();
	});
});

describe('isPaybackSettledStep', () => {
	it.each(['stepQrBill', 'stepOnboardingPersonal', 'stepOnboardingReferral', 'stepThankYou'] as const)(
		'forgets the link once the donation reaches %s',
		(step) => {
			expect(isPaybackSettledStep(step)).toBe(true);
		},
	);

	it.each(['stepPlanOneTime', 'stepPayment', 'stepQrContact', 'stepStripeCheckout', null] as const)(
		'keeps the link for a reload before the donation is paid or billed (%s)',
		(step) => {
			expect(isPaybackSettledStep(step)).toBe(false);
		},
	);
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
		).toBe('https://www.socialincome.org/en/chf/payback/individuals?amount=50&currency=CHF&name=Mike+Muster');
	});

	it('leaves out a name that is not one', () => {
		expect(
			buildPaybackLink({ language: 'en', currency: 'CHF', audience: 'individuals', amount: 50, name: 'Pay IBAN 123' }),
		).toBe('https://www.socialincome.org/en/chf/payback/individuals?amount=50&currency=CHF');
	});

	it('leaves out an empty name, and reads back what it built', () => {
		const link = buildPaybackLink({
			language: 'de',
			currency: 'EUR',
			audience: 'companies',
			amount: 120,
			name: '',
		});

		expect(link).toBe('https://www.socialincome.org/de/eur/payback/companies?amount=120&currency=EUR');
		expect(parsePaybackRequest(new URL(link).searchParams, 'EUR')).toEqual({ amount: 120, name: null });
	});
});
