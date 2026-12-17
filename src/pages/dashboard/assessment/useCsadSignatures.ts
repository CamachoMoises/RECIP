import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store';
import { SignatureUrls } from '../../../types/utilities';
import { signatureUrl } from '../../../lib/utils';

export const useCsadSignatures = (isLastStep: boolean) => {
	const CSAD_id = useSelector(
		(state: RootState) =>
			state.assessment.courseStudentAssessmentDaySelected?.id,
	);
	// El backend devuelve la URL real al guardar. Tiene prioridad sobre la URL
	// construida en cliente porque la carpeta de Cloudinary es configurable.
	const savedUrls = useSelector((state: RootState) =>
		CSAD_id
			? state.assessment.signatureUrlsByCsad?.[CSAD_id]
			: undefined,
	);
	const [signatureUrls, setSignatureUrls] = useState<SignatureUrls>({});
	const [missingSignature, setMissingSignature] = useState<
		Partial<Record<keyof SignatureUrls, boolean>>
	>({});

	useEffect(() => {
		const fetchSignatures = async () => {
			if (!CSAD_id) return;

			setMissingSignature({});
			setSignatureUrls({
				student: savedUrls?.student ?? signatureUrl(1, CSAD_id),
				instructor: savedUrls?.instructor ?? signatureUrl(2, CSAD_id),
				fcaa: isLastStep
					? savedUrls?.fcaa ?? signatureUrl(3, CSAD_id)
					: undefined,
			});
		};

		fetchSignatures();
	}, [
		CSAD_id,
		isLastStep,
		savedUrls?.student,
		savedUrls?.instructor,
		savedUrls?.fcaa,
	]);

	return {
		signatureUrls,
		setSignatureUrls,
		missingSignature,
		setMissingSignature,
	};
};

export default useCsadSignatures;
