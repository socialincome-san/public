import { ProgramPermission } from '@/generated/prisma/enums';
import { canListCampaigns, canListProgramCampaigns, canReadEditableCampaigns } from './campaign.permissions';

const operatorAccess = [{ programId: 'program-1', programName: 'Program', permission: ProgramPermission.operator }];
const ownerAccess = [{ programId: 'program-1', programName: 'Program', permission: ProgramPermission.owner }];

describe('campaign permissions', () => {
	test('allows operators to list campaigns', () => {
		expect(canListCampaigns(operatorAccess)).toBe(true);
		expect(canListCampaigns(ownerAccess)).toBe(false);
		expect(canListCampaigns([])).toBe(false);
	});

	test('treats editable campaign access the same as list access', () => {
		expect(canReadEditableCampaigns(operatorAccess)).toBe(true);
		expect(canReadEditableCampaigns(ownerAccess)).toBe(false);
	});

	test('allows only operators of the program to list its campaigns', () => {
		expect(canListProgramCampaigns(operatorAccess, 'program-1')).toBe(true);
		expect(canListProgramCampaigns(operatorAccess, 'program-2')).toBe(false);
		expect(canListProgramCampaigns(ownerAccess, 'program-1')).toBe(false);
	});
});
