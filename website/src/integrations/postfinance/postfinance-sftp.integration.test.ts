import { createHash } from 'node:crypto';
import type SFTPClient from 'ssh2-sftp-client';

const mockConnect = jest.fn<Promise<void>, [SFTPClient.ConnectOptions]>();

jest.mock('ssh2-sftp-client', () =>
	jest.fn().mockImplementation(() => ({
		connect: mockConnect,
		list: jest.fn().mockResolvedValue([]),
		end: jest.fn().mockResolvedValue(true),
	})),
);

import { listPostFinanceReportFileNames } from './postfinance-sftp.integration';

const serverKey = Buffer.from('postfinance-host-key');
const serverFingerprint = `SHA256:${createHash('sha256').update(serverKey).digest('base64').replace(/=+$/, '')}`;

// The integration only ever passes a synchronous verifier of the raw key.
const isSyncKeyVerifier = (verifier: unknown): verifier is (key: Buffer) => boolean => typeof verifier === 'function';

const connectOptions = async (): Promise<SFTPClient.ConnectOptions> => {
	await listPostFinanceReportFileNames();

	const options = mockConnect.mock.calls[0]?.[0];
	if (!options) {
		throw new Error('SFTP client did not connect');
	}

	return options;
};

describe('PostFinance SFTP host key', () => {
	const env = process.env;

	beforeEach(() => {
		jest.clearAllMocks();
		mockConnect.mockResolvedValue(undefined);
		process.env = {
			...env,
			POSTFINANCE_FTP_HOST: 'sftp.example.org',
			POSTFINANCE_FTP_PORT: '22',
			POSTFINANCE_FTP_USER: 'social-income',
			POSTFINANCE_FTP_RSA_PRIVATE_KEY_BASE64: Buffer.from('private-key').toString('base64'),
			POSTFINANCE_FTP_HOST_FINGERPRINT: serverFingerprint,
		};
	});

	afterAll(() => {
		process.env = env;
	});

	test('accepts only the pinned server key', async () => {
		const { hostVerifier } = await connectOptions();
		if (!isSyncKeyVerifier(hostVerifier)) {
			throw new Error('Expected a host verifier');
		}

		expect(hostVerifier(serverKey)).toBe(true);
		expect(hostVerifier(Buffer.from('attacker-host-key'))).toBe(false);
	});

	test('connects without verification and warns while no fingerprint is configured', async () => {
		delete process.env.POSTFINANCE_FTP_HOST_FINGERPRINT;
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

		const { hostVerifier } = await connectOptions();

		expect(hostVerifier).toBeUndefined();
		expect(warn).toHaveBeenCalledWith('PostFinance SFTP host key is not pinned, set POSTFINANCE_FTP_HOST_FINGERPRINT');
	});
});
