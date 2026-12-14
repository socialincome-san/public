'use server';

import { resultFail, type Result } from '@/lib/result';
import { circleLanguageSchema } from './circle.schemas';
import { getCircleSummaries, getProjectSummaries } from './circle.service';
import type { CircleSummary, ProjectSummary } from './circle.types';

export const getCircleSummariesAction = async (input: unknown): Promise<Result<CircleSummary[]>> => {
	const parsed = circleLanguageSchema.safeParse(input);

	return parsed.success ? getCircleSummaries(parsed.data) : resultFail('Invalid circle language');
};

export const getProjectSummariesAction = async (input: unknown): Promise<Result<ProjectSummary[]>> => {
	const parsed = circleLanguageSchema.safeParse(input);

	return parsed.success ? getProjectSummaries(parsed.data) : resultFail('Invalid project language');
};
