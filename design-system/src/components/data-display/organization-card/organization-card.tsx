import { Building2 } from 'lucide-react';
import Image from 'next/image';
import NextLink from 'next/link';
import { AvatarStack, type AvatarStackPerson } from '../avatar-stack/avatar-stack';
import { Badge } from '../badge/badge';
import { Card } from '../card/card';
import { CountryFlag } from '../country-flag/country-flag';

// More faces would crowd a small card; the label next to them gives the full number
const MAX_FACES = 5;
const MAX_FLAGS = 5;

type OrganizationCardCountry = { code: string; name: string };

type OrganizationCardProps = {
	title: string;
	// A square mark rather than a wide logo; without one a building icon shows
	logoSrc?: string;
	country?: OrganizationCardCountry;
	// Who belongs to it, e.g. its alumni. Only the first few faces show
	people?: AvatarStackPerson[];
	// Next to the faces, e.g. "3 volunteers"
	peopleLabel?: string;
	// Where it is present when that is more than its home country, e.g. the markets of a provider. Only the first few flags show
	countries?: OrganizationCardCountry[];
	// Next to the flags, e.g. "16 countries", or the name of a single country
	countriesLabel?: string;
	// A short state at the end of the footer, e.g. "Active"
	status?: string;
	// Makes the whole card a link, e.g. to the organization's page; the faces keep their own links
	href?: string;
};

export const OrganizationCard = ({
	title,
	logoSrc,
	country,
	people = [],
	peopleLabel,
	countries = [],
	countriesLabel,
	status,
	href,
}: OrganizationCardProps) => (
	<Card elevation="flat" padding="none" fullHeight interactive={Boolean(href)}>
		<div className="flex h-full flex-col gap-4 p-5">
			<div className="flex items-start gap-3">
				<span className="border-border bg-background text-muted-foreground flex size-12 shrink-0 items-center justify-center rounded-2xl border">
					{logoSrc ? (
						<Image src={logoSrc} alt="" width={32} height={32} className="size-8 object-contain" />
					) : (
						<Building2 className="size-5" strokeWidth={1.7} aria-hidden />
					)}
				</span>
				<div className="flex min-w-0 flex-col gap-1 self-center">
					<p className="text-foreground leading-snug font-bold break-words">
						{href ? (
							// The link covers the card; the faces sit above it
							<NextLink
								href={href}
								className="focus-visible:ring-ring rounded-xs after:absolute after:inset-0 after:rounded-3xl focus-visible:ring-2 focus-visible:outline-hidden"
							>
								{title}
							</NextLink>
						) : (
							title
						)}
					</p>
					{country ? (
						<p className="text-muted-foreground flex items-center gap-1.5 text-sm">
							<CountryFlag country={country.code} size="sm" decorative />
							{country.name}
						</p>
					) : null}
				</div>
			</div>
			{people.length > 0 || peopleLabel ? (
				<div className="border-border relative mt-auto flex items-center gap-2.5 border-t pt-4">
					{people.length > 0 ? (
						// No names stand next to the faces, so they carry the names and the links themselves
						<AvatarStack people={people.slice(0, MAX_FACES)} size="default" showNamesOnHover interactive />
					) : null}
					{peopleLabel ? <p className="text-muted-foreground text-sm">{peopleLabel}</p> : null}
				</div>
			) : null}
			{countries.length > 0 || countriesLabel || status ? (
				<div className="border-border mt-auto flex min-h-11 flex-wrap items-center gap-x-2.5 gap-y-2 border-t pt-4">
					{countries.length > 0 ? (
						<span className="flex shrink-0 -space-x-1.5" aria-hidden>
							{countries.slice(0, MAX_FLAGS).map(({ code }) => (
								<span key={code} className="ring-background flex rounded-full ring-2">
									<CountryFlag country={code} size="md" decorative />
								</span>
							))}
						</span>
					) : null}
					{countriesLabel ? <p className="text-muted-foreground text-sm">{countriesLabel}</p> : null}
					{status ? (
						<span className="ml-auto">
							<Badge variant="verified" size="sm">
								{status}
							</Badge>
						</span>
					) : null}
				</div>
			) : null}
		</div>
	</Card>
);
