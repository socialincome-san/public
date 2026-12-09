import { ImpactMeasurementView } from '@/app/[lang]/[currency]/programs/impact-measurement/view';
import { defaultLanguage } from '@/lib/i18n/utils';

type Props = { params: Promise<{ programId: string }> };

export default async function ProgramSurveysPage({ params }: Props) {
	const { programId } = await params;

	return (
		<div className="pb-16">
			<ImpactMeasurementView
				lang={defaultLanguage}
				scope={{ programIds: [programId] }}
				marginTop="none"
				marginBottom="none"
			/>
		</div>
	);
}
