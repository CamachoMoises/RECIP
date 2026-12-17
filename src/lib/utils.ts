

import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { Cloudinary } from '@cloudinary/url-gen';

const cld = new Cloudinary({
  cloud: {
    cloudName: 'moisesinc', // Reemplaza con tu cloud name de Cloudinary
  },
});
export { cld }

/**
 * El backend guarda las firmas en `CLOUDINARY_SIGNATURES_FOLDER` (en beta,
 * `firmas_beta`). La carpeta NO es `firmas/firmas`: ese public id hacía que
 * la imagen nunca apareciera aunque el POST a /saveSignatures funcionara.
 */
const signaturesFolder =
	import.meta.env.VITE_CLOUDINARY_SIGNATURES_FOLDER || 'firmas';

export const signaturePublicId = (slot: 1 | 2 | 3, csadId: number) =>
	`${signaturesFolder}/signature_${slot}_${csadId}`;

export const signatureUrl = (slot: 1 | 2 | 3, csadId: number) =>
	cld.image(signaturePublicId(slot, csadId)).format('webp').toURL();

export const proficiencyLabel = (score: number | undefined) => {
	if (score == null) return '';
	if (score < 3) return 'Insatisfactorio';
	if (score < 4) return 'Satisfactorio';
	return 'Excelente';
};

export default function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}


