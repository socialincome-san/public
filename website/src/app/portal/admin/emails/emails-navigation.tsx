import { TabNavigation } from '@socialincome/design-system/navigation/tab-navigation/tab-navigation';

export const EmailsNavigation = ({ active }: { active: 'catalog' | 'series' }) => (
	<TabNavigation
		variant="segmented"
		label="Email views"
		links={[
			{ href: '/portal/admin/emails', label: 'All emails', active: active === 'catalog' },
			{ href: '/portal/admin/emails/series', label: 'Series', active: active === 'series' },
		]}
	/>
);
