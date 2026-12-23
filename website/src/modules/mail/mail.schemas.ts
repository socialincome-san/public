import { z } from 'zod';

// Only events of emails sent through sendNotification carry sent_email_id.
export const sendgridEventSchema = z.object({
	event: z.string(),
	timestamp: z.number(),
	sent_email_id: z.string().optional(),
	reason: z.string().optional(),
	response: z.string().optional(),
});

// Events are checked one by one, so one unexpected event does not reject the whole batch.
export const sendgridEventsSchema = z.array(z.unknown());

export type SendgridEvent = z.infer<typeof sendgridEventSchema>;

// Kept on a scheduled row for receivers who are not a contact, such as newsletter subscribers.
export const scheduledEmailDataSchema = z.object({
	firstName: z.string().nullable(),
});

export const sendTestEmailSchema = z.object({
	key: z.string().trim().min(1),
	language: z.string().trim().min(1),
	email: z.string().trim().email(),
});

export type SendTestEmailInput = z.infer<typeof sendTestEmailSchema>;
