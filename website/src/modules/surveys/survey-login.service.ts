import { resultFail, resultOk, type Result } from '@/lib/result';
import * as surveyRepository from './survey.repository.read';

// Kept apart from survey.service so user and partner provisioning can use it without an import cycle.
export const isSurveyLoginEmail = async (email: string): Promise<Result<boolean>> => {
	try {
		return resultOk((await surveyRepository.countSurveysByAccessEmail(email)) > 0);
	} catch (error) {
		console.error('Could not check survey login email', { error });

		return resultFail('Could not check survey login email');
	}
};
