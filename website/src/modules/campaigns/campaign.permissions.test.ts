import { ProgramPermission } from '@/generated/prisma/enums';
import { canListProgramCampaigns } from './campaign.permissions';

const operatorAccess = [{ programId: 'program-1', programName: 'Program', permission: ProgramPermission.operator }];
const ownerAccess = [{ programId: 'program-1', programName: 'Program', permission: ProgramPermission.owner }];

describe('campaign permissions', () => {
	test('allows only operators of the program to list its campaigns', () => {
		expect(canListProgramCampaigns(operatorAccess, 'program-1')).toBe(true);
		expect(canListProgramCampaigns(operatorAccess, 'program-2')).toBe(false);
		expect(canListProgramCampaigns(ownerAccess, 'program-1')).toBe(false);
	});
});
