import { CountryFlag } from '@/components/country-flag';
import { type CountryCode } from '@/generated/prisma/enums';
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from '@socialincome/design-system/overlays/command/command';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type buildCountryPickerGroups, type CountryOption } from './country-statistics.utils';

type Props = {
	groups: ReturnType<typeof buildCountryPickerGroups>;
	selectedOption?: CountryOption;
	onSelect: (code: CountryCode) => void;
};

export const CountryPickerCommand = ({ groups, selectedOption, onSelect }: Props) => {
	const t = useTranslations('website-common');

	const searchLabel = t('countries-page.statistics.search-placeholder');

	const renderItem = ({ code, name }: CountryOption) => (
		<CommandItem key={code} value={name} keywords={[code]} onSelect={() => onSelect(code)}>
			<CountryFlag country={code} size="sm" decorative />
			<span className="flex-1 truncate">{name}</span>
			{code === selectedOption?.code && <Check aria-hidden="true" />}
		</CommandItem>
	);

	const sections = [
		{ heading: t('countries-page.statistics.group-where-we-work'), options: groups.whereWeWork },
		{ heading: t('countries-page.statistics.group-where-donors-live'), options: groups.whereDonorsLive },
		{ heading: t('countries-page.statistics.group-all-countries'), options: groups.otherCountries },
	];

	return (
		<Command label={searchLabel}>
			<CommandInput placeholder={searchLabel} />
			<CommandList>
				<CommandEmpty>{t('countries-page.statistics.empty-search')}</CommandEmpty>
				{selectedOption && <CommandGroup>{renderItem(selectedOption)}</CommandGroup>}
				{sections
					.filter(({ options }) => options.length > 0)
					.map(({ heading, options }) => (
						<CommandGroup key={heading} heading={heading}>
							{options.map(renderItem)}
						</CommandGroup>
					))}
			</CommandList>
		</Command>
	);
};
