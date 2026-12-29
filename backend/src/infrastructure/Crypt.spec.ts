
import bcrypt from 'bcrypt';
import { Crypt } from './Crypt';

jest.mock('bcrypt', () => ({
    __esModule: true,
    default: {
        hash: jest.fn(),
        compare: jest.fn(),
    },
}));

describe('Crypt', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('hash', () => {
        it('should hash the given data with 7 salt rounds', async () => {
            const data = 'password123';
            const hashedData = 'hashed_password';

            (bcrypt.hash as jest.Mock).mockResolvedValue(hashedData);

            const result = await Crypt.hash(data);

            expect(bcrypt.hash).toHaveBeenCalledWith(data, 7);
            expect(result).toBe(hashedData);
        });

        it('should throw if bcrypt hashing fails', async () => {
            const error = new Error('Hashing failed');

            (bcrypt.hash as jest.Mock).mockRejectedValue(error);

            await expect(Crypt.hash('password123')).rejects.toThrow(
                'Hashing failed',
            );
        });
    });

    describe('compare', () => {
        it('should return true if password matches', async () => {
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);

            const result = await Crypt.compare(
                'password123',
                'hashed_password',
            );

            expect(bcrypt.compare).toHaveBeenCalledWith(
                'password123',
                'hashed_password',
            );
            expect(result).toBe(true);
        });

        it('should return false if password does not match', async () => {
            (bcrypt.compare as jest.Mock).mockResolvedValue(false);

            const result = await Crypt.compare(
                'wrong_password',
                'hashed_password',
            );

            expect(result).toBe(false);
        });

        it('should throw if bcrypt comparison fails', async () => {
            const error = new Error('Comparison failed');

            (bcrypt.compare as jest.Mock).mockRejectedValue(error);

            await expect(
                Crypt.compare('password123', 'hashed_password'),
            ).rejects.toThrow('Comparison failed');
        });
    });
});
