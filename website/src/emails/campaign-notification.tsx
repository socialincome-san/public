import type { CampaignCreatedEmailData, CampaignEditedEmailData } from '@/modules/mail/mail.types';
import { LetterButton, LetterLink, LetterList, LetterListItem, LetterParagraph } from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';
import { StaffLetter } from './staff-letter';

type CampaignLinks = { campaignUrl: string; storyblokUrl: string };

export const renderCampaignCreated = (
	campaign: CampaignCreatedEmailData,
	links: CampaignLinks,
): Promise<RenderedEmailContent> =>
	renderEmail(
		`Campaign created: ${campaign.title}`,
		<StaffLetter preview={`${campaign.creatorName} created a campaign.`} title={`New campaign: ${campaign.title}`}>
			<LetterParagraph>
				{`${campaign.creatorName} created the ${campaign.public ? 'public' : 'private'} campaign "${campaign.title}". The campaign page is live. ${
					campaign.public
						? 'It appears in the public campaign list once it is approved in Storyblok.'
						: 'It will not be listed.'
				}`}
			</LetterParagraph>
			<LetterList>
				<LetterListItem>{`Goal: ${campaign.goal === null ? 'none' : `${campaign.currency} ${campaign.goal}`}`}</LetterListItem>
				<LetterListItem>{`Ends: ${formatEndDate(campaign.endDate)}`}</LetterListItem>
			</LetterList>
			{campaign.hasAccount ? null : (
				<LetterParagraph>The creator has no account yet. The campaign is linked once they sign in.</LetterParagraph>
			)}
			<CampaignActions {...links} />
		</StaffLetter>,
	);

export const renderCampaignEdited = (
	campaign: CampaignEditedEmailData,
	links: CampaignLinks,
): Promise<RenderedEmailContent> =>
	renderEmail(
		`Campaign edited: ${campaign.title}`,
		<StaffLetter preview={`${campaign.editorName} edited a campaign.`} title={`Campaign edited: ${campaign.title}`}>
			<LetterParagraph>{`${campaign.editorName} edited the campaign "${campaign.title}". The changes are live.`}</LetterParagraph>
			<LetterParagraph>Changed:</LetterParagraph>
			<LetterList>
				{campaign.changedFields.map((field) => (
					<LetterListItem key={field}>{field}</LetterListItem>
				))}
			</LetterList>
			{campaign.hadUnpublishedChanges ? (
				<LetterParagraph>The story had unpublished changes in Storyblok, which are now published too.</LetterParagraph>
			) : null}
			<CampaignActions {...links} />
		</StaffLetter>,
	);

const CampaignActions = ({ campaignUrl, storyblokUrl }: CampaignLinks) => (
	<>
		<LetterButton href={campaignUrl}>View campaign</LetterButton>
		<LetterParagraph>
			<LetterLink href={storyblokUrl}>Open in Storyblok</LetterLink>
		</LetterParagraph>
	</>
);

// Written out, because in some countries 2027-03-04 reads as 3 April.
const endDateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const dayMs = 24 * 60 * 60 * 1000;

const formatEndDate = (endDate: Date) => {
	const days = Math.ceil((endDate.getTime() - Date.now()) / dayMs);

	return `${endDateFormat.format(endDate)} (${days} ${days === 1 ? 'day' : 'days'})`;
};
