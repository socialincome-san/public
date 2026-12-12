'use client';

import { useContributorSession } from '@/components/contributor/use-contributor-session';
import { cn } from '@socialincome/design-system/cn';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@socialincome/design-system/forms/form/form';
import { Input } from '@socialincome/design-system/forms/input/input';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { getDonationWizardCardClass } from '../../utils/donation-wizard-layout';
import { isQrContactValid, type QrContactFields } from '../../utils/donation-wizard-validation';
import type { DonationWizardStepProps } from '../../wizard/types';
import { WizardFooter } from '../../wizard/wizard-footer';
import { QrExistingAccountPrompt } from './qr-existing-account-prompt';
import { QrWizardStepFooter } from './qr-wizard-step-footer';
import { requestQrBillGeneration } from './request-qr-bill-generation';

export const QrContactStep = ({ state, send }: DonationWizardStepProps) => {
	const t = useTranslations('donation-wizard');
	const language = useLocale();
	const { contributorSession } = useContributorSession();
	const isLoading = state.context.qrBillStatus === 'loading';

	const form = useForm<QrContactFields>({
		// Coming back from the existing-account prompt keeps what the donor typed
		defaultValues: {
			firstName: state.context.qrDonor?.firstName ?? '',
			lastName: state.context.qrDonor?.lastName ?? '',
			email: state.context.qrDonor?.email ?? '',
		},
	});

	const values = useWatch({ control: form.control });
	const canSubmit = isQrContactValid({
		firstName: values?.firstName ?? '',
		lastName: values?.lastName ?? '',
		email: values?.email ?? '',
	});

	useEffect(() => {
		if (!contributorSession) {
			return;
		}
		form.setValue('email', contributorSession.email ?? '');
		form.setValue('firstName', contributorSession.firstName ?? '');
		form.setValue('lastName', contributorSession.lastName ?? '');
	}, [contributorSession, form]);

	const existingAccountEmail = state.context.qrBillError === 'account-exists' ? state.context.qrDonor?.email : undefined;
	if (existingAccountEmail) {
		return (
			<QrExistingAccountPrompt
				email={existingAccountEmail}
				signedIn={Boolean(contributorSession)}
				onUseOtherEmail={() => send({ type: 'QR_CONTACT_EDIT' })}
			/>
		);
	}

	const titleKey = state.context.cadence === 'monthly' ? 'stepQrContact.titleStandingOrder' : 'stepQrContact.titleOneTime';

	const onSubmit = (submitted: QrContactFields) => {
		if (!isQrContactValid(submitted)) {
			return;
		}

		void requestQrBillGeneration({
			context: state.context,
			donor: {
				...submitted,
				language,
			},
			send,
		});
	};

	return (
		<div
			className={cn(getDonationWizardCardClass('stepQrContact'), 'text-foreground flex w-full flex-col gap-5')}
			data-testid="donation-wizard-step-qr-contact"
		>
			<h3 className="text-lg leading-7 font-medium">{t(titleKey)}</h3>

			<Form {...form}>
				<form className="flex flex-col gap-5" onSubmit={form.handleSubmit(onSubmit)}>
					<div className="flex w-full flex-col gap-5">
						<FormField
							control={form.control}
							name="firstName"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t('stepQrContact.firstName')}</FormLabel>
									<FormControl>
										<Input {...field} autoComplete="given-name" disabled={isLoading} />
									</FormControl>
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="lastName"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t('stepQrContact.lastName')}</FormLabel>
									<FormControl>
										<Input {...field} autoComplete="family-name" disabled={isLoading} />
									</FormControl>
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="email"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t('stepQrContact.email')}</FormLabel>
									<FormControl>
										<Input {...field} type="email" autoComplete="email" disabled={isLoading} />
									</FormControl>
								</FormItem>
							)}
						/>
					</div>

					{state.context.qrBillError === 'failed' && (
						<Alert variant="destructive" data-testid="donation-wizard-qr-error">
							<AlertDescription>{t('stepQrContact.generateError')}</AlertDescription>
						</Alert>
					)}

					<WizardFooter>
						<QrWizardStepFooter
							onContinue={() => void form.handleSubmit(onSubmit)()}
							continueLabel={isLoading ? t('stepQrContact.generating') : t('stepQrContact.generateCta')}
							continueDisabled={isLoading || !canSubmit}
							continueTestId="donation-wizard-qr-generate"
						/>
					</WizardFooter>
				</form>
			</Form>
		</div>
	);
};
