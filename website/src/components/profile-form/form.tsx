'use client';

import { ContributorReferralSource, Gender } from '@/generated/prisma/enums';
import { mainWebsiteLanguages } from '@/lib/i18n/utils';
import { TABLE_PAGE_SIZE_OPTIONS } from '@/lib/table-page-size';
import { COUNTRY_OPTIONS } from '@/lib/types/country';
import { ContributorSession } from '@/modules/contributors/contributor.types';
import { type FocusOption } from '@/modules/focuses/focus.types';
import type { LocalPartnerSession } from '@/modules/local-partners/local-partner.types';
import type { UserSession } from '@/modules/users/user.types';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@socialincome/design-system/actions/button/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@socialincome/design-system/forms/form/form';
import { Input } from '@socialincome/design-system/forms/input/input';
import { MultiSelect } from '@socialincome/design-system/forms/multi-select/multi-select';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@socialincome/design-system/forms/select/select';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { buildDefaultValues } from './defaults';
import { createProfileFormSchema, ProfileFormInput, ProfileFormOutput } from './schemas';
import { submitProfileForm } from './submit';
import { ProfileFormTranslations } from './translated-form';

type Props = {
	session: ContributorSession | LocalPartnerSession | UserSession;
	translations: ProfileFormTranslations;
	focusOptions?: FocusOption[];
};

export const ProfileForm = ({ session, translations, focusOptions = [] }: Props) => {
	const [errorMessage, setErrorMessage] = useState('');
	const profileFormSchema = useMemo(
		() =>
			createProfileFormSchema({
				required: translations.required,
				invalidEmail: translations.invalidEmail,
			}),
		[translations.invalidEmail, translations.required],
	);

	const form = useForm<ProfileFormInput, unknown, ProfileFormOutput>({
		resolver: zodResolver(profileFormSchema),
		defaultValues: buildDefaultValues(session),
	});

	const loading = form.formState.isSubmitting;
	const isContributor = session.type === 'contributor';
	const isLocalPartner = session.type === 'local-partner';
	const isUser = session.type === 'user';

	const onSubmit = async (values: ProfileFormOutput) => {
		setErrorMessage('');
		const result = await submitProfileForm(values, session);

		if (!result.success) {
			setErrorMessage(result.error ?? translations.updateError);

			return;
		}

		toast.success(translations.userUpdatedToast);
		form.reset(values);
	};

	return (
		<Form {...form}>
			<form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 gap-y-6 md:grid-cols-2 md:gap-x-8">
				{isLocalPartner && (
					<>
						<h3 className="text-lg font-bold md:col-span-2">Organization Details</h3>

						<FormField
							control={form.control}
							name="name"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{translations.name}</FormLabel>
									<FormControl>
										<Input disabled={loading} {...field} />
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="focuses"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{translations.focuses}</FormLabel>
									<MultiSelect
										options={focusOptions.map((focus) => ({ value: focus.id, label: focus.name }))}
										defaultValue={field.value ?? []}
										onValueChange={(v) => field.onChange(v)}
										disabled
										placeholder={translations.selectOptionPlaceholder}
									/>
									<FormMessage />
								</FormItem>
							)}
						/>
					</>
				)}

				{isUser && (
					<>
						<h3 className="text-lg font-bold md:col-span-2">Account</h3>

						<div className="flex md:col-span-2 md:justify-start">
							<div className="w-full md:w-1/2">
								<FormField
									control={form.control}
									name="organizationId"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Active organization</FormLabel>
											<Select value={field.value} onValueChange={field.onChange} disabled={loading}>
												<FormControl>
													<SelectTrigger>
														<SelectValue placeholder="Select organization" />
													</SelectTrigger>
												</FormControl>
												<SelectContent>
													{session.organizations.map((organization) => (
														<SelectItem key={organization.id} value={organization.id}>
															{organization.name}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>
						</div>
					</>
				)}

				<h3 className="text-lg font-bold md:col-span-2">{translations.personalInfoTitle}</h3>

				<FormField
					control={form.control}
					name="firstName"
					render={({ field }) => (
						<FormItem>
							<FormLabel>{translations.firstName}</FormLabel>
							<FormControl>
								<Input disabled={loading} {...field} />
							</FormControl>
							<FormMessage />
						</FormItem>
					)}
				/>

				<FormField
					control={form.control}
					name="lastName"
					render={({ field }) => (
						<FormItem>
							<FormLabel>{translations.lastName}</FormLabel>
							<FormControl>
								<Input disabled={loading} {...field} />
							</FormControl>
							<FormMessage />
						</FormItem>
					)}
				/>

				<FormField
					control={form.control}
					name="email"
					render={({ field }) => (
						<FormItem>
							<FormLabel>{translations.email}</FormLabel>
							<FormControl>
								<Input {...field} disabled readOnly aria-disabled />
							</FormControl>
							<FormMessage />
						</FormItem>
					)}
				/>

				<FormField
					control={form.control}
					name="address.country"
					render={({ field }) => (
						<FormItem>
							<FormLabel>{translations.country}</FormLabel>
							<Select defaultValue={field.value ?? undefined} onValueChange={field.onChange} disabled={loading}>
								<FormControl>
									<SelectTrigger>
										<SelectValue placeholder={translations.selectOptionPlaceholder} />
									</SelectTrigger>
								</FormControl>
								<SelectContent>
									{COUNTRY_OPTIONS.map((c) => (
										<SelectItem key={c.code} value={c.code}>
											{c.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<FormMessage />
						</FormItem>
					)}
				/>

				<FormField
					control={form.control}
					name="language"
					render={({ field }) => (
						<FormItem>
							<FormLabel>{translations.language}</FormLabel>
							<Select defaultValue={field.value} onValueChange={field.onChange} disabled={loading}>
								<FormControl>
									<SelectTrigger>
										<SelectValue />
									</SelectTrigger>
								</FormControl>
								<SelectContent>
									{mainWebsiteLanguages.map((l) => (
										<SelectItem key={l} value={l}>
											{l.toUpperCase()}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<FormMessage />
						</FormItem>
					)}
				/>

				<FormField
					control={form.control}
					name="gender"
					render={({ field }) => (
						<FormItem>
							<FormLabel>{translations.gender}</FormLabel>
							<Select defaultValue={field.value} onValueChange={field.onChange} disabled={loading}>
								<FormControl>
									<SelectTrigger>
										<SelectValue placeholder={translations.selectGenderPlaceholder} />
									</SelectTrigger>
								</FormControl>
								<SelectContent>
									<SelectItem value={Gender.male}>{translations.genderMale}</SelectItem>
									<SelectItem value={Gender.female}>{translations.genderFemale}</SelectItem>
									<SelectItem value={Gender.other}>{translations.genderOther}</SelectItem>
									<SelectItem value={Gender.private}>{translations.genderPrivate}</SelectItem>
								</SelectContent>
							</Select>
							<FormMessage />
						</FormItem>
					)}
				/>

				{isContributor && (
					<FormField
						control={form.control}
						name="referral"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{translations.howDidYouHear}</FormLabel>
								<Select defaultValue={field.value} onValueChange={field.onChange} disabled={loading}>
									<FormControl>
										<SelectTrigger>
											<SelectValue placeholder={translations.selectOptionPlaceholder} />
										</SelectTrigger>
									</FormControl>
									<SelectContent>
										{Object.values(ContributorReferralSource).map((r) => (
											<SelectItem key={r} value={r}>
												{
													{
														family_and_friends: translations.referralFamily,
														work: translations.referralWork,
														social_media: translations.referralSocial,
														media: translations.referralMedia,
														presentation: translations.referralPresentation,
														other: translations.referralOther,
													}[r]
												}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<FormMessage />
							</FormItem>
						)}
					/>
				)}

				<h3 className="mt-4 text-lg font-bold md:col-span-2">{translations.addressTitle}</h3>

				{(['street', 'number', 'city', 'zip'] as const).map((f) => (
					<FormField
						key={f}
						control={form.control}
						name={`address.${f}`}
						render={({ field }) => (
							<FormItem>
								<FormLabel>{translations[f]}</FormLabel>
								<FormControl>
									<Input disabled={loading} {...field} />
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
				))}

				{isUser && (
					<>
						<h3 className="mt-4 text-lg font-bold md:col-span-2">Preferences</h3>

						<FormField
							control={form.control}
							name="tablePageSize"
							render={({ field }) => (
								<FormItem>
									<FormLabel>Rows per page in tables</FormLabel>
									<Select
										value={field.value?.toString()}
										onValueChange={(value) => field.onChange(Number(value))}
										disabled={loading}
									>
										<FormControl>
											<SelectTrigger>
												<SelectValue />
											</SelectTrigger>
										</FormControl>
										<SelectContent>
											{TABLE_PAGE_SIZE_OPTIONS.map((size) => (
												<SelectItem key={size} value={size.toString()}>
													{size}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<FormMessage />
								</FormItem>
							)}
						/>
					</>
				)}

				{errorMessage && <div className="text-destructive md:col-span-2">{errorMessage}</div>}

				<div className="flex justify-start pt-4 md:col-span-2">
					<Button type="submit" disabled={loading}>
						{translations.saveButton}
					</Button>
				</div>
			</form>
		</Form>
	);
};
