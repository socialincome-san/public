import { TranslatedProfileForm } from '@/components/profile-form/translated-form';
import { requireSession } from '@/server/session';

export default async function Page() {
	const contributor = await requireSession('contributor');

	return <TranslatedProfileForm session={contributor} />;
}
