import { z } from 'zod';
import { EMAIL_PREFERENCE_CHANGES } from './email-preferences.types';

export const emailPreferenceChangeSchema = z.enum(EMAIL_PREFERENCE_CHANGES);
