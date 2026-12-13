import type { WebsiteLanguage } from '@/lib/i18n/utils';
import type { CampaignDefaultImageOption } from '@/modules/campaigns/campaign.actions';
import { type CampaignSubmissionErrorCode, type CampaignSubmissionFormValues } from '@/modules/campaigns/campaign.types';
import type { PublicSubmissionProgramOption } from '@/modules/programs/program.types';
import type { MarkdownEditorLabels } from '@socialincome/design-system/forms/markdown-editor/markdown-editor';
import type { RefObject } from 'react';
import type { UseFormReturn } from 'react-hook-form';

export type SubmissionLabels = {
	markdown: MarkdownEditorLabels;
	programStepTitle: string;
	detailsStepTitle: string;
	aboutStepTitle: string;
	aboutStepSubtitle: string;
	aboutStepDescription: string;
	personalStepTitle: string;
	personalStepSubtitle: string;
	firstName: string;
	lastName: string;
	email: string;
	title: string;
	description: string;
	goal: string;
	setGoalAmount: string;
	currency: string;
	endDate: string;
	duration: string;
	duration30: string;
	duration90: string;
	duration365: string;
	durationOther: string;
	access: string;
	accessPublic: string;
	accessPublicDescription: string;
	accessPrivate: string;
	accessPrivateDescription: string;
	accessRecommended: string;
	program: string;
	campaignBackground: string;
	uploadImage: string;
	removeUploadedImage: string;
	profilePicture: string;
	profilePictureHint: string;
	editProfilePicture: string;
	creatorNamePlaceholder: string;
	quote: string;
	quotePlaceholder: string;
	quoteHint: string;
	hasAdditionalInformation: string;
	sectionDescription: string;
	sectionImage: string;
	instagramHandle: string;
	xHandle: string;
	linkWebsite: string;
	tiktokHandle: string;
	instagramHandlePlaceholder: string;
	xHandlePlaceholder: string;
	tiktokHandlePlaceholder: string;
	submit: string;
	submitting: string;
	successThankYou: string;
	successCreatedTitle: string;
	successLiveTitle: string;
	successDidntGetIt: string;
	successRetry: string;
	successRetrySending: string;
	successSupportPrefix: string;
	error: string;
	currencyPlaceholder: string;
	imageHint: string;
	imageFocusHint: string;
	continue: string;
	back: string;
	allCountries: string;
	filterByCountry: string;
	formSteps: string;
	details: string;
	about: string;
	personal: string;
	programsLoading: string;
	programsEmpty: string;
	defaultImagesLoading: string;
	defaultImagesError: string;
	errors: Partial<Record<CampaignSubmissionErrorCode, string>>;
};

export type CampaignSubmissionStepId = 'program' | 'details' | 'about' | 'personal';

export type { CampaignSubmissionFormValues };

export type CampaignImageSelection =
	{ type: 'current'; url: string } | { type: 'default'; id: number } | { type: 'upload'; file: File } | null;

export type CampaignSubmissionImageUploadField = {
	inputRef: RefObject<HTMLInputElement | null>;
	previewUrl: string | null;
	focus: string | null;
	error: string | null;
	onChange: (file: File | null) => void;
	// Without it the image shows without a focus point picker, e.g. an image that is already saved
	setFocus?: (focus: string | null) => void;
	setError: (error: string | null) => void;
	clear: () => void;
};

export type ProgramStepProps = {
	form: UseFormReturn<CampaignSubmissionFormValues>;
	labels: SubmissionLabels;
	programs: PublicSubmissionProgramOption[];
	programsLoading: boolean;
	programsError: string | null;
};

export type DetailsStepProps = {
	form: UseFormReturn<CampaignSubmissionFormValues>;
	labels: SubmissionLabels;
	primaryImage: CampaignSubmissionImageUploadField;
	imageSelection: CampaignImageSelection;
	defaultImages: CampaignDefaultImageOption[];
	defaultImagesLoading: boolean;
	defaultImagesError: string | null;
	onSelectDefaultImage: (id: number) => void;
};

export type AboutStepProps = {
	form: UseFormReturn<CampaignSubmissionFormValues>;
	labels: SubmissionLabels;
	profilePicture: CampaignSubmissionImageUploadField;
	sectionImage: CampaignSubmissionImageUploadField;
	isSubmitting: boolean;
	submitError?: string | null;
	lang?: WebsiteLanguage;
	turnstileSiteKey?: string;
	turnstileWidgetKey?: number;
	onTurnstileTokenChange?: (token: string | null) => void;
};

export type PersonalStepProps = {
	form: UseFormReturn<CampaignSubmissionFormValues>;
	labels: SubmissionLabels;
	submitError: string | null;
	isSubmitting: boolean;
	lang: WebsiteLanguage;
	turnstileSiteKey: string | undefined;
	turnstileWidgetKey: number;
	onTurnstileTokenChange: (token: string | null) => void;
};
