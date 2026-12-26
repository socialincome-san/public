export const IMPACT_FILTER_QUERY_KEYS = {
	country: 'country',
	focus: 'focus',
	program: 'program',
	questionnaire: 'questionnaire',
	gender: 'gender',
	age: 'age',
} as const;

export type ImpactFilterQueryParams = Partial<
	Record<(typeof IMPACT_FILTER_QUERY_KEYS)[keyof typeof IMPACT_FILTER_QUERY_KEYS], string>
>;

export const parseCsvParam = (value?: string): string[] =>
	(value ?? '')
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean);
