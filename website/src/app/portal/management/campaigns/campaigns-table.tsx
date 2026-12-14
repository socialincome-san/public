'use client';

import { ConfiguredDataTableClient } from '@/components/data-table/clients/configured-data-table-client';
import { campaignsTableConfig } from '@/components/data-table/configs/campaigns-table.config';
import type { TableQueryState } from '@/components/data-table/query-state';
import type { CampaignTableViewRow } from '@/modules/campaigns/campaign.types';
import { useState } from 'react';
import { CampaignDialog } from './campaign-dialog';

export default function CampaignsTable({
	rows,
	error,
	query,
	titleInfoTooltip = 'Shows campaigns belonging to your active organization.',
	hideProgramName = false,
}: {
	rows: CampaignTableViewRow[];
	error: string | null;
	query?: TableQueryState & { totalRows: number };
	titleInfoTooltip?: string;
	hideProgramName?: boolean;
}) {
	const [selectedCampaign, setSelectedCampaign] = useState<CampaignTableViewRow>();
	const [isDialogOpen, setIsDialogOpen] = useState(false);

	const openCampaign = (row: CampaignTableViewRow) => {
		setSelectedCampaign(row);
		setIsDialogOpen(true);
	};

	return (
		<>
			<ConfiguredDataTableClient
				config={campaignsTableConfig}
				titleInfoTooltip={titleInfoTooltip}
				rows={rows}
				error={error}
				query={query}
				onRowClick={openCampaign}
				hideProgramName={hideProgramName}
			/>

			{selectedCampaign && <CampaignDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} campaign={selectedCampaign} />}
		</>
	);
}
