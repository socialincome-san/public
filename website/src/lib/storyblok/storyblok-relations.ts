export const STANDARD_ARTICLE_RELATIONS = ['article.author', 'article.coAuthors', 'article.tags', 'article.type'];
export const STANDARD_STORY_RELATIONS = [
	'faqSelection.questions',
	'Campaign.faq',
	'campaignGlobals.faq',
	'program.faq',
	'downloads.documents',
	'galleryBlock.gallery',
	'partnershipsCarousel.partnerships',
	'partnershipsCard.partnerships',
	'Country.partners',
	'Local Partner.focuses',
	'Local Partner.partners',
	'volunteerOpportunity.directColleague',
	'volunteerOpportunity.contactPerson',
	'volunteerOpportunity.faq',
];
export const PERSON_RELATIONS = ['person.universities'];
export const EVENT_RELATIONS = ['event.people', 'event.winners', 'event.gallery', 'event.journalArticle'];
export const COUNTRY_RELATIONS = ['Country.partners'];
export const FOCUS_RELATIONS = ['Focus.studies'];
export const LOCAL_PARTNER_RELATIONS = [
	'Local Partner.focuses',
	'Local Partner.partners',
	'Local Partner.assessmentLead',
	'Local Partner.assessmentReviewer',
];
