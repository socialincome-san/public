import { TranslatedProfileForm } from '@/components/profile-form/translated-form';
import { getFocusOptions } from '@/modules/focuses/focus.service';
import { requireSession } from '@/server/session';

export default async function Page() {
	const session = await requireSession('local-partner');
	const focusOptions = await getFocusOptions();

	return <TranslatedProfileForm session={session} focusOptions={focusOptions.success ? focusOptions.data : []} />;
}
