import { SectionTitle } from '../../components/section-title';
import { ProgramSetupSuccess } from './program-setup-success';

type ProgramSetupSectionProps = {
	programId: string;
	publicUrl: string;
};

export const ProgramSetupSection = ({ programId, publicUrl }: ProgramSetupSectionProps) => {
	return (
		<div className="space-y-4">
			<SectionTitle>Program Setup</SectionTitle>
			<ProgramSetupSuccess programId={programId} publicUrl={publicUrl} />
		</div>
	);
};
