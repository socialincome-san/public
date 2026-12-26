import { Badge } from '../../data-display/badge/badge';
import { CountryFlag } from '../../data-display/country-flag/country-flag';
import { SpotlightHero, type SpotlightHeroProps } from '../spotlight-hero/spotlight-hero';

type PersonHeroProps = Pick<SpotlightHeroProps, 'stats' | 'action' | 'links' | 'externalLinkLabel' | 'visual' | 'footer'> & {
	firstName: string;
	lastName?: string;
	role?: string;
	country?: { code: string; name: string };
	// Above the name, e.g. "Active volunteer" or "Former volunteer"
	status?: { label: string; variant: 'active' | 'inactive' };
};

/** The dark hero of a person page: name, role and country, a few numbers, and a visual of the person. */
export const PersonHero = ({ firstName, lastName, role, country, status, ...props }: PersonHeroProps) => (
	<SpotlightHero
		eyebrow={status ? { label: status.label, status: status.variant } : undefined}
		// Above the portrait on small screens, first and last name on one line when they fit
		title={
			<>
				{firstName}
				{lastName ? (
					<>
						<br className="max-lg:hidden" /> <strong>{lastName}</strong>
					</>
				) : null}
			</>
		}
		description={role}
		tags={
			country ? (
				<Badge variant="ghost" size="lg">
					<CountryFlag country={country.code} size="inline" decorative />
					{country.name}
				</Badge>
			) : undefined
		}
		{...props}
	/>
);
