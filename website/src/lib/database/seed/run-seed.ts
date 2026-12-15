import { type Prisma } from '@/generated/prisma/client';
import { prisma } from '../prisma';
import { accountsData } from './data/accounts.data';
import { addressesData } from './data/addresses.data';
import { bankAccountsData } from './data/bank-accounts.data';
import { campaignsData } from './data/campaigns.data';
import { contactsData } from './data/contacts.data';
import { contributionsData } from './data/contributions.data';
import { contributorsData } from './data/contributors.data';
import { countriesData } from './data/countries.data';
import { countryMobileMoneyProviderMappingsData } from './data/country-mobile-money-provider-mappings.data';
import { donationCertificatesData } from './data/donation-certificates.data';
import { exchangeRatesData } from './data/exchange-rates.data';
import { expensesData } from './data/expenses.data';
import { focusesData } from './data/focuses.data';
import { localPartnerFocusesData } from './data/local-partner-focuses.data';
import { localPartnersData } from './data/local-partners.data';
import { mobileMoneyProvidersData } from './data/mobile-money-providers.data';
import { organizationAccessesData } from './data/organization-accesses.data';
import { organizationsData } from './data/organizations.data';
import { paymentEventsData } from './data/payment-events.data';
import { paymentInformationsData } from './data/payment-information.data';
import { payoutsData } from './data/payouts.data';
import { phonesData } from './data/phones.data';
import { programAccessesData } from './data/program-accesses.data';
import { programTargetFocusesData } from './data/program-target-focuses.data';
import { programsData } from './data/programs.data';
import { recipientsData } from './data/recipients.data';
import { reservesData } from './data/reserves.data';
import { sourceLinksData } from './data/source-links.data';
import { sentEmailsData } from './data/sent-emails.data';
import { subscriptionsData } from './data/subscriptions.data';
import { surveySchedulesData } from './data/survey-schedules.data';
import { surveysData } from './data/surveys.data';
import { usersData } from './data/users.data';

// Empties every table before seeding, in this order because of the foreign keys. A new model fails the typecheck
// until it gets a step here. audit_event is append-only; the exchange rates are kept below.
const RESET: Record<Exclude<Prisma.ModelName, 'AuditEvent' | 'ExchangeRate'>, (tx: Prisma.TransactionClient) => Promise<unknown>> = {
	Reserve: (tx) => tx.reserve.deleteMany(),
	BankAccount: (tx) => tx.bankAccount.deleteMany(),
	Survey: (tx) => tx.survey.deleteMany(),
	SurveySchedule: (tx) => tx.surveySchedule.deleteMany(),
	Payout: (tx) => tx.payout.deleteMany(),
	RecipientReviewNote: (tx) => tx.recipientReviewNote.deleteMany(),
	Recipient: (tx) => tx.recipient.deleteMany(),
	PaymentEvent: (tx) => tx.paymentEvent.deleteMany(),
	Contribution: (tx) => tx.contribution.deleteMany(),
	Subscription: (tx) => tx.subscription.deleteMany(),
	DonationCertificate: (tx) => tx.donationCertificate.deleteMany(),
	CampaignPending: (tx) => tx.campaignPending.deleteMany(),
	Campaign: (tx) => tx.campaign.deleteMany(),
	Contributor: (tx) => tx.contributor.deleteMany(),
	PaymentInformation: (tx) => tx.paymentInformation.deleteMany(),
	LocalPartnerFocus: (tx) => tx.localPartnerFocus.deleteMany(),
	LocalPartner: (tx) => tx.localPartner.deleteMany(),
	ProgramAccess: (tx) => tx.programAccess.deleteMany(),
	ProgramTargetFocus: (tx) => tx.programTargetFocus.deleteMany(),
	Program: (tx) => tx.program.deleteMany(),
	Focus: (tx) => tx.focus.deleteMany(),
	OrganizationAccess: (tx) => tx.organizationAccess.deleteMany(),
	MessageLog: (tx) => tx.messageLog.deleteMany(),
	SentEmail: (tx) => tx.sentEmail.deleteMany(),
	MessagingJob: (tx) => tx.messagingJob.deleteMany(),
	Expense: (tx) => tx.expense.deleteMany(),
	User: (tx) => tx.user.deleteMany(),
	Organization: (tx) => tx.organization.deleteMany(),
	Contact: (tx) => tx.contact.deleteMany(),
	Phone: (tx) => tx.phone.deleteMany(),
	Address: (tx) => tx.address.deleteMany(),
	Account: (tx) => tx.account.deleteMany(),
	SourceLink: (tx) => tx.sourceLink.deleteMany(),
	CountryMobileMoneyProviderMapping: (tx) => tx.countryMobileMoneyProviderMapping.deleteMany(),
	Country: (tx) => tx.country.deleteMany(),
	MobileMoneyProvider: (tx) => tx.mobileMoneyProvider.deleteMany(),
};

export const seedDatabase = async () => {
	await prisma.$transaction(async (tx) => {
		for (const reset of Object.values(RESET)) {
			await reset(tx);
		}

		await tx.sourceLink.createMany({ data: sourceLinksData, skipDuplicates: true });
		await tx.country.createMany({ data: countriesData, skipDuplicates: true });
		await tx.mobileMoneyProvider.createMany({ data: mobileMoneyProvidersData, skipDuplicates: true });
		await tx.countryMobileMoneyProviderMapping.createMany({
			data: countryMobileMoneyProviderMappingsData,
			skipDuplicates: true,
		});
		await tx.bankAccount.createMany({ data: bankAccountsData, skipDuplicates: true });
		await tx.reserve.createMany({ data: reservesData, skipDuplicates: true });
		await tx.account.createMany({ data: accountsData, skipDuplicates: true });
		await tx.address.createMany({ data: addressesData, skipDuplicates: true });
		await tx.phone.createMany({ data: phonesData, skipDuplicates: true });
		await tx.contact.createMany({ data: contactsData, skipDuplicates: true });
		await tx.sentEmail.createMany({ data: sentEmailsData, skipDuplicates: true });
		await tx.organization.createMany({ data: organizationsData, skipDuplicates: true });
		await tx.user.createMany({ data: usersData, skipDuplicates: true });
		await tx.organizationAccess.createMany({ data: organizationAccessesData, skipDuplicates: true });
		await tx.program.createMany({ data: programsData, skipDuplicates: true });
		await tx.focus.createMany({ data: focusesData, skipDuplicates: true });
		await tx.programTargetFocus.createMany({ data: programTargetFocusesData, skipDuplicates: true });
		await tx.programAccess.createMany({ data: programAccessesData, skipDuplicates: true });
		await tx.localPartner.createMany({ data: localPartnersData, skipDuplicates: true });
		await tx.localPartnerFocus.createMany({ data: localPartnerFocusesData, skipDuplicates: true });
		await tx.paymentInformation.createMany({ data: paymentInformationsData, skipDuplicates: true });
		await tx.campaign.createMany({ data: campaignsData, skipDuplicates: true });
		await tx.contributor.createMany({ data: contributorsData, skipDuplicates: true });
		await tx.subscription.createMany({ data: subscriptionsData, skipDuplicates: true });
		await tx.contribution.createMany({ data: contributionsData, skipDuplicates: true });
		await tx.paymentEvent.createMany({ data: paymentEventsData, skipDuplicates: true });
		await tx.donationCertificate.createMany({ data: donationCertificatesData, skipDuplicates: true });
		await tx.recipient.createMany({ data: recipientsData, skipDuplicates: true });
		await tx.payout.createMany({ data: payoutsData, skipDuplicates: true });
		await tx.surveySchedule.createMany({ data: surveySchedulesData, skipDuplicates: true });
		await tx.survey.createMany({ data: surveysData, skipDuplicates: true });
		await tx.expense.createMany({ data: expensesData, skipDuplicates: true });
		// Read-only reference data and ~60% of the seed time, so it survives reseeding
		if ((await tx.exchangeRate.count()) !== exchangeRatesData.length) {
			await tx.exchangeRate.deleteMany();
			await tx.exchangeRate.createMany({ data: exchangeRatesData });
		}
	});
};
