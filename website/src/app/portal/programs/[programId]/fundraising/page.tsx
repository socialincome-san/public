import { getCampaignTableEntriesForProgram } from '@/modules/campaigns/campaign.service';
import { requireSession } from '@/server/session';
import { Card } from '@socialincome/design-system/data-display/card/card';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';

export default async function ProgramFundraisingPage({ params }: { params: Promise<{ programId: string }> }) {
	const { programId } = await params;
	const user = await requireSession('user');
	const result = await getCampaignTableEntriesForProgram(user.id, programId);

	if (!result.success) {
		return (
			<BlockWrapper marginTop="none" marginBottom="none">
				<p className="text-destructive">{result.error}</p>
			</BlockWrapper>
		);
	}

	return (
		<BlockWrapper marginTop="none" marginBottom="none">
			<h2 className="mb-6 text-2xl font-medium">Fundraising campaigns</h2>
			{result.data.length === 0 ? (
				<p className="text-muted-foreground">No fundraising campaigns for this program.</p>
			) : (
				<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
					{result.data.map((campaign) => (
						<Card key={campaign.id} padding="compact" elevation="flat">
							<div className="flex h-full flex-col gap-3">
								<p className="font-medium">{campaign.slug ?? 'Unpublished campaign'}</p>
								<p className="text-muted-foreground text-sm">
									{campaign.isActive ? 'Active' : 'Inactive'} · {campaign.currency}
								</p>
								<p className="text-muted-foreground mt-auto text-xs">Ends {campaign.endDate.toLocaleDateString()}</p>
							</div>
						</Card>
					))}
				</div>
			)}
		</BlockWrapper>
	);
}
