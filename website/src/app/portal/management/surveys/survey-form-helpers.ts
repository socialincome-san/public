import { requireFormValue } from '@/components/dynamic-form/helper';
import type { SurveyCreateInput, SurveyUpdateInput } from '@/modules/surveys/survey.schemas';
import type { SurveyPayload } from '@/modules/surveys/survey.types';
import { SurveyFormSchema } from './survey-form';

const toDateOrNow = (value: unknown): Date => {
	return new Date(typeof value === 'string' || typeof value === 'number' || value instanceof Date ? value : new Date());
};

export const buildCreateSurveyInput = (schema: SurveyFormSchema): SurveyCreateInput => {
	const dueAtValue = schema.fields.dueAt.value;

	return {
		name: requireFormValue(schema.fields.name),
		recipientId: requireFormValue(schema.fields.recipientId),
		questionnaire: requireFormValue(schema.fields.questionnaire),
		language: requireFormValue(schema.fields.language),
		dueAt: toDateOrNow(dueAtValue),
		status: requireFormValue(schema.fields.status),
		accessEmail: requireFormValue(schema.fields.accessEmail),
		accessPw: `${schema.fields.accessPw.value ?? ''}`.trim(),
	};
};

export const buildUpdateSurveyInput = (schema: SurveyFormSchema, existing: SurveyPayload): SurveyUpdateInput => {
	const dueAtValue = schema.fields.dueAt.value;
	const nextAccessPassword = `${schema.fields.accessPw.value ?? ''}`.trim();

	return {
		id: existing.id,
		name: requireFormValue(schema.fields.name),
		recipientId: requireFormValue(schema.fields.recipientId),
		questionnaire: requireFormValue(schema.fields.questionnaire),
		language: requireFormValue(schema.fields.language),
		dueAt: toDateOrNow(dueAtValue),
		status: requireFormValue(schema.fields.status),
		accessEmail: requireFormValue(schema.fields.accessEmail),
		accessPw: nextAccessPassword === '' ? undefined : nextAccessPassword,
	};
};
