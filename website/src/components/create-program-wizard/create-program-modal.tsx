'use client';

import type { CountryCode } from '@/generated/prisma/enums';
import { useWebsiteBasePath } from '@/lib/i18n/website-currency';
import { useMachine } from '@xstate/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import type { KeyboardEvent, ReactNode } from 'react';
import { useEffect } from 'react';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@socialincome/design-system/overlays/dialog/dialog';
import { createProgramWizardMachine } from './wizard/create-program-machine';
import { CreateProgramWizard } from './wizard/create-program-wizard';

type RenderTriggerProps = {
	isOpen: boolean;
	open: () => void;
};

type Props = {
	trigger: ReactNode | ((props: RenderTriggerProps) => ReactNode);
	isAuthenticated?: boolean;
	// Chosen in step 1 when the wizard opens
	initialCountryCode?: CountryCode;
};

export const CreateProgramModal = ({ trigger, isAuthenticated = false, initialCountryCode }: Props) => {
	const [state, send] = useMachine(createProgramWizardMachine, {
		input: { isAuthenticated, initialCountryCode },
	});
	const t = useTranslations('create-program-wizard');

	const router = useRouter();
	const loginPath = `${useWebsiteBasePath()}/login`;

	const isOpen = !state.matches('closed');
	const createdProgramId = state.context.createdProgramId;
	const isAuthenticatedUser = state.context.isAuthenticated;
	const open = () => send({ type: 'OPEN' });
	const handleTriggerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key !== 'Enter' && event.key !== ' ') {
			return;
		}

		event.preventDefault();
		open();
	};

	useEffect(() => {
		if (!createdProgramId || !isAuthenticatedUser) {
			return;
		}

		router.replace(`/portal/programs/${createdProgramId}/overview`);
	}, [createdProgramId, isAuthenticatedUser, router]);

	return (
		<>
			{typeof trigger === 'function' ? (
				trigger({ isOpen, open })
			) : (
				<div
					data-testid="create-program-modal-trigger"
					role="button"
					tabIndex={0}
					aria-haspopup="dialog"
					aria-expanded={isOpen}
					onClick={open}
					onKeyDown={handleTriggerKeyDown}
				>
					{trigger}
				</div>
			)}

			<Dialog open={isOpen} onOpenChange={(nextOpen) => send({ type: nextOpen ? 'OPEN' : 'CLOSE' })}>
				<DialogContent size="lg">
					<DialogHeader>
						<DialogTitle>{t('modal.title')}</DialogTitle>
					</DialogHeader>

					{/* Full page load, so Clarity from the public page does not keep recording on the login page. */}
					<CreateProgramWizard state={state} send={send} onGoToLogin={() => window.location.replace(loginPath)} />
				</DialogContent>
			</Dialog>
		</>
	);
};
