import type { Result } from '@/lib/result';
import { cacheLife, cacheTag } from 'next/cache';
import * as service from './mail-catalog.service';
import { EMAIL_AUTOMATIONS_CACHE_TAG, type EmailAutomationView } from './mail.types';

// Shown as live status, so it may be a few minutes old, but not hours.
export const getEmailAutomations = async (key: string): Promise<Result<EmailAutomationView[]>> => {
	'use cache';
	cacheTag(EMAIL_AUTOMATIONS_CACHE_TAG);
	cacheLife('minutes');

	return service.getEmailAutomations(key);
};
