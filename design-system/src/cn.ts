import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
	extend: {
		theme: {
			text: ['display', 'display-lg'],
			shadow: ['card', 'raised', 'overlay', 'dock', 'backstage', 'photo', 'photo-badge'],
			ease: ['glide', 'orbit', 'settle'],
			'drop-shadow': ['card', 'on-media'],
			radius: ['control', 'photo', 'tile'],
		},
	},
});

export const cn = (...inputs: ClassValue[]) => {
	return twMerge(clsx(inputs));
};
