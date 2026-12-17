import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../store';
import {
	breadCrumbsItems,
	courseStudent,
	courseStudentAssessmentDay,
} from '../../../types/utilities';
import LoadingPage from '../../../components/LoadingPage';
import ErrorPage from '../../../components/ErrorPage';
import PageTitle from '../../../components/PageTitle';
import ToggleSwitch from '../../../components/ToggleSwitch';
import { useNavigate, useParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import {
	Button,
	Card,
	CardBody,
	CardFooter,
	CardHeader,
	Step,
	Stepper,
	Typography,
} from '@material-tailwind/react';
import { Calendar, CalendarCheck } from 'lucide-react';
import {
	fetchAssessmentData,
	fetchCourseStudentAssessmentDay,
	fetchSubjectAssessment,
} from '../../../features/assessmentSlice';
import moment from 'moment';
import CSAD_form from './CSAD_form';
import { axiosGetSlice, axiosPostDefault } from '../../../services/axios';
import toast from 'react-hot-toast';
import { pdf } from '@react-pdf/renderer';
import {
	getFirmaDirectorBase64,
	getLogoBase64,
	getSelloBase64,
} from '../../../utils/logoBase64';
import {
	fetchSchedule,
	sendCourseScheduleEmail,
} from '../../../features/courseSlice';
import { createEmailHistory } from '../../../features/emailSlice';
import CSAssessmentPDFDocument from './CSAssessmentPDFDocument';
import SendEmailModal from '../../../components/SendEmailModal';
import { getCloudinaryPngBase64 } from '../../../utils/imageBase64';
import {
	ordinalNoun,
	programOrdinals,
} from '../../../utils/programSize';
import { signaturePublicId } from '../../../lib/utils';

/**
 * La jerarquía de la matrícula se toma de `course_student.type_trip`
 * (1=PIC, 2=SIC, 3=SFI, 4=SFE, 5=PI), no de `student.user.rank`, que puede
 * quedar desactualizado (ej. matrícula con `type_trip=5` → PI pero usuario
 * con `rank=PIC`). Es el mismo mapeo que usa el PDF de evaluación.
 */
const JERARQUIA_LABELS = ['', 'PIC', 'SIC', 'SFI', 'SFE', 'PI'];
const typeTripLabel = (typeTrip?: number | null) =>
	typeTrip != null &&
	Number.isInteger(typeTrip) &&
	typeTrip >= 1 &&
	typeTrip <= JERARQUIA_LABELS.length - 1
		? JERARQUIA_LABELS[typeTrip]
		: 'N/A';

type DaySignatures = {
	student?: string;
	instructor?: string;
	fcaa?: string;
};

const normalizeSignature = (
	src: string,
	w = 288,
	h = 125,
): Promise<string> =>
	new Promise((resolve) => {
		const img = new window.Image();
		img.onload = () => {
			const canvas = document.createElement('canvas');
			canvas.width = w;
			canvas.height = h;
			const ctx = canvas.getContext('2d');
			if (!ctx) return resolve(src);
			ctx.fillStyle = '#fff';
			ctx.fillRect(0, 0, w, h);
			const scale = Math.min(
				w / img.naturalWidth,
				h / img.naturalHeight,
			);
			const dw = img.naturalWidth * scale;
			const dh = img.naturalHeight * scale;
			ctx.imageSmoothingQuality = 'high';
			ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
			resolve(canvas.toDataURL('image/png'));
		};
		img.onerror = () => resolve(src);
		img.src = src;
	});

const buildSignatures = async (
	days: courseStudentAssessmentDay[],
): Promise<Record<number, DaySignatures>> => {
	const result: Record<number, DaySignatures> = {};
	const sorted = [...days].sort(
		(a, b) => Number(a.day) - Number(b.day),
	);
	for (const csad of sorted) {
		const id = csad.id;
		const dayNum = Number(csad.day);
		if (!id || !dayNum) continue;
		const isLastDay =
			Number(sorted[sorted.length - 1].day) === dayNum;
		const [student, instructor, fcaa] = await Promise.all([
			getCloudinaryPngBase64(signaturePublicId(1, id)),
			getCloudinaryPngBase64(signaturePublicId(2, id)),
			isLastDay
				? getCloudinaryPngBase64(signaturePublicId(3, id))
				: Promise.resolve(''),
		]);
		result[dayNum] = {
			student: student || undefined,
			instructor: instructor || undefined,
			fcaa: fcaa || undefined,
		};
	}
	return result;
};

const breadCrumbs: breadCrumbsItems[] = [
	{
		name: 'Inicio',
		href: '/dashboard',
	},
	{
		name: 'Evaluaciones',
		href: '/dashboard/assessment',
	},
];
const DetailAssessment = () => {
	const navigate = useNavigate();
	const dispatch = useDispatch<AppDispatch>();
	const { id: courseStudentIdParam, course_id: courseIdParam } =
		useParams();
	const routeCourseStudentId = Number(courseStudentIdParam);
	const routeCourseId = Number(courseIdParam);
	const [hydrating, setHydrating] = useState(false);
	const hydratedForRef = useRef<number | null>(null);
	const [missingDay, setMissingDay] = useState(false);
	const [mailsended, setMailsended] = useState(false);
	const [sendModalOpen, setSendModalOpen] = useState(false);
	const [activeStep, setActiveStep] = useState(0);
	const handleNext = () =>
		!isLastStep && setActiveStep((cur) => cur + 1);
	const handlePrev = () =>
		!isFirstStep && setActiveStep((cur) => cur - 1);

	const getEvaluationDate = (
		baseDate: string | undefined,
		step: number,
	) => {
		let daysToAdd = 0;
		let weekdaysAdded = 0;
		while (weekdaysAdded < step) {
			daysToAdd++;
			const dayOfWeek = moment(baseDate).add(daysToAdd, 'days').day();
			if (dayOfWeek !== 0 && dayOfWeek !== 6) {
				weekdaysAdded++;
			}
		}
		return moment(baseDate).add(daysToAdd, 'days');
	};

	const { assessment, authUser, scheduleList } = useSelector(
		(state: RootState) => {
			return {
				assessment: state.assessment,
				authUser: state.auth.user,
				scheduleList: state.courses.scheduleList,
			};
		},
	);

	const selectedAssessment = assessment.courseStudentAssessmentSelected;
	const routeCsValid =
		Number.isInteger(routeCourseStudentId) && routeCourseStudentId > 0;
	// Redux no persiste `assessment`: al entrar por URL (o recargar) la
	// evaluación seleccionada puede faltar o ser de otra matrícula. No hay que
	// disparar el día con -1 en ese caso.
	const selectionMatchesRoute =
		routeCsValid &&
		!!selectedAssessment &&
		Number(selectedAssessment.course_student_id) === routeCourseStudentId;
	const CSA_id =
		selectionMatchesRoute && selectedAssessment?.id
			? selectedAssessment.id
			: -1;
	const course_id = selectionMatchesRoute
		? routeCourseId > 0
			? routeCourseId
			: (selectedAssessment?.course_id ?? -1)
		: -1;
	const student_id = selectionMatchesRoute
		? (selectedAssessment?.student_id ?? -1)
		: -1;
	const course_student_id = selectionMatchesRoute ? routeCourseStudentId : -1;
	const programCourse = selectedAssessment?.course;
	const days = programOrdinals(programCourse);
	const ordinal = ordinalNoun(programCourse);
	useEffect(() => {
		if (course_student_id !== -1) {
			dispatch(fetchSchedule(course_student_id));
		}
	}, [course_student_id, dispatch]);
	const scheduleDayDate: Record<number, string> = {};
	scheduleList.forEach((s) => {
		const dayNum = s.subject_day?.day;
		if (!dayNum || scheduleDayDate[dayNum]) return;
		scheduleDayDate[dayNum] = s.date;
	});
	const getDayDate = (dayItemId: number) => {
		const dayNum = dayItemId + 1;
		const scheduleDate = scheduleDayDate[dayNum];
		return scheduleDate
			? moment(scheduleDate).format('DD-MM-YYYY')
			: getEvaluationDate(
					assessment.courseStudentAssessmentSelected?.date,
					dayItemId,
				).format('DD-MM-YYYY');
	};
	// Al venir desde el listado Redux ya trae la evaluación; al abrir la URL
	// directamente la buscamos por course_student_id (el listado de matrículas
	// trae `course_student_assessment`) y luego cargamos el assessment completo.
	useEffect(() => {
		if (selectionMatchesRoute) return;
		if (!routeCsValid) {
			navigate('/dashboard', { replace: true });
			return;
		}
		// Si el assessment devuelto no coincide con la matrícula de la URL,
		// no repetir la hidratación en bucle.
		if (hydratedForRef.current === routeCourseStudentId) return;
		hydratedForRef.current = routeCourseStudentId;
		let cancelled = false;
		setHydrating(true);
		(async () => {
			try {
				const response = await axiosGetSlice(
					'api/courses/coursesStudents',
					{
						currentPage: 1,
						pageSize: 500,
						...(routeCourseId > 0
							? { course_id: routeCourseId }
							: {}),
					},
				);
				const list: courseStudent[] = response?.data ?? [];
				const courseStudentFound = list.find(
					(item) => Number(item.id) === routeCourseStudentId,
				);
				const csaId = courseStudentFound?.course_student_assessment?.id;
				if (!csaId) {
					if (!cancelled) navigate('/dashboard', { replace: true });
					return;
				}
				await dispatch(fetchAssessmentData(Number(csaId)));
			} catch {
				if (!cancelled) navigate('/dashboard', { replace: true });
			} finally {
				if (!cancelled) setHydrating(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [
		routeCourseStudentId,
		routeCourseId,
		routeCsValid,
		selectionMatchesRoute,
		dispatch,
		navigate,
	]);
	useEffect(() => {
		if (CSA_id === -1) return;
		const CSAD = dispatch(
			fetchCourseStudentAssessmentDay({
				CSA_id,
				day: activeStep + 1,
				course_id,
				student_id,
				course_student_id,
			}),
		).unwrap();
		CSAD.then((CSAD_Data) => {
			dispatch(
				fetchSubjectAssessment({
					day: activeStep + 1,
					course_id,
					student_id,
					course_student_id,
					course_student_assessment_id: CSA_id,
					course_student_assessment_day_id: CSAD_Data.id
						? CSAD_Data.id
						: -1,
				}),
			);
		}).catch(() => {
			// El error ya quedó en `assessment.error`; no dejar un reject sin manejar.
		});
	}, [
		activeStep,
		dispatch,
		CSA_id,
		course_id,
		student_id,
		course_student_id,
	]);
	const generatePdf = async () => {
		const CSA = assessment.courseStudentAssessmentSelected;
		const [fresh, scheduleRes] = await Promise.all([
			dispatch(fetchAssessmentData(CSA?.id ?? -1)).unwrap(),
			dispatch(fetchSchedule(CSA?.course_student_id ?? -1)).unwrap(),
		]);
		const freshAssessment = {
			...assessment,
			courseStudentAssessmentSelected: fresh.CSA,
			daysSubjectList: fresh.CASD,
		};
		const [logoBase64, rawSignatures, firmaBase64, selloBase64] =
			await Promise.all([
				getLogoBase64(),
				buildSignatures(fresh.CSA?.CourseStudentAssessmentDays ?? []),
				getFirmaDirectorBase64(),
				getSelloBase64(),
			]);

		const signatures: Record<number, DaySignatures> =
			Object.fromEntries(
				await Promise.all(
					Object.entries(
						rawSignatures ?? ({} as Record<number, DaySignatures>),
					).map(async ([day, s]) => [
						day,
						{
							student: s.student
								? await normalizeSignature(s.student)
								: undefined,
							instructor: s.instructor
								? await normalizeSignature(s.instructor)
								: undefined,
							fcaa: s.fcaa
								? await normalizeSignature(s.fcaa)
								: undefined,
						},
					]),
				),
			);

		const pdfBlob = await pdf(
			<CSAssessmentPDFDocument
				assessment={freshAssessment}
				logoBase64={logoBase64}
				firmaBase64={firmaBase64}
				selloBase64={selloBase64}
				signatures={signatures}
				schedules={scheduleRes}
			/>,
		).toBlob();
		return { pdfBlob, fresh };
	};
	const printCSA = async () => {
		const printWindow = window.open('', '_blank');
		try {
			const { pdfBlob } = await generatePdf();
			const url = URL.createObjectURL(pdfBlob);
			if (printWindow) {
				printWindow.addEventListener('load', () => {
					setTimeout(() => printWindow.print(), 500);
				});
				printWindow.location.href = url;
			} else {
				window.open(url, '_blank');
			}
		} catch {
			printWindow?.close();
			toast.error('Error al generar el PDF');
		}
	};

	const [isLastStep, setIsLastStep] = useState(false);
	const [isFirstStep, setIsFirstStep] = useState(false);
	const [isApproved, setIsApproved] = useState(
		assessment.courseStudentAssessmentSelected?.approve
			? assessment.courseStudentAssessmentSelected.approve
			: false,
	);
	const handleChangeStatus = async (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setIsApproved(event.target.checked);
		const req = {
			approve: event.target.checked,
			course_student_assessment_id:
				assessment.courseStudentAssessmentSelected?.id,
		};
		const res = await axiosPostDefault(
			'api/assessment/courseStudentAssessmentApprove',
			req,
		);
		console.log(res);
	};
	const sendEmail = async (to: string, recipientName?: string) => {
		if (!to) {
			toast.error('El correo de destino no es válido');
			return;
		}
		toast('enviando documento...', { icon: '📧' });
		setMailsended(true);

		// Solo se persiste un nombre real: el modo "destinatario manual" llega
		// sin nombre y se guarda `null`.
		const destinationName = recipientName?.trim() || null;

		const CSA = assessment.courseStudentAssessmentSelected;

		try {
			// 1. Generar el PDF completo (datos + logo + firmas)
			const { pdfBlob, fresh } = await generatePdf();

			// 2. Armar el FormData y enviar
			const formData = new FormData();
			formData.append(
				'adjunto',
				pdfBlob,
				`Evaluacion-${fresh.CSA?.code}.pdf`,
			);
			formData.append('to', to);
			formData.append(
				'subject',
				`Evaluación de ${fresh.CSA?.course?.name}`,
			);
			formData.append(
				'body',
				`Adjunto la evaluación del curso ${fresh.CSA?.course?.name} de ${CSA?.student?.user?.name} ${CSA?.student?.user?.last_name}`,
			);

			await dispatch(sendCourseScheduleEmail(formData)).unwrap();
			toast.success('Correo enviado exitosamente');

			dispatch(
				createEmailHistory({
					user_id: authUser?.id ?? undefined,
					email: to,
					nombre_destinatario: destinationName,
					nombre_archivo: `Evaluacion-${fresh.CSA?.code}.pdf`,
					fecha: new Date().toISOString(),
					tipo: 'correo',
					descripcion: `Evaluación del curso ${fresh.CSA?.course?.name} (${fresh.CSA?.course?.course_level.name} - ${fresh.CSA?.course?.course_type.name}) enviada a ${to}`,
					modulo: 'Assessment',
				}),
			);
			setSendModalOpen(false);
		} catch (e) {
			console.error(e);
			toast.error('Error al enviar el correo');
		} finally {
			setMailsended(false);
		}
	};
	if (hydrating || assessment.status === 'loading') {
		return (
			<>
				<LoadingPage />
			</>
		);
	}
	if (assessment.status === 'failed') {
		return (
			<>
				<ErrorPage
					error={assessment.error ? assessment.error : 'Indefinido'}
				/>
			</>
		);
	}
	// console.log(assessment.courseStudentAssessmentDaySelected);

	return (
		<>
			<PageTitle
				title={`Evaluacion de ${assessment.courseStudentAssessmentSelected?.student?.user?.name} ${assessment.courseStudentAssessmentSelected?.student?.user?.last_name} en ${assessment.courseStudentAssessmentSelected?.course?.name}`}
				breadCrumbs={breadCrumbs}
			/>

			<div className="flex flex-col gap-3 w-full ">
				<Card
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<CardBody
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						<div className="flex flex-col gap-2 ">
							<Typography
								variant="h4"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								{
									assessment.courseStudentAssessmentSelected?.course
										?.name
								}
							</Typography>
							<Typography
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
								variant="lead"
							>
								{
									assessment.courseStudentAssessmentSelected?.course
										?.course_type.name
								}{' '}
								{
									assessment.courseStudentAssessmentSelected?.course
										?.description
								}
							</Typography>
							<Typography
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
								variant="lead"
							>
								{
									assessment.courseStudentAssessmentSelected
										?.course_student?.instructor_code
								}
							</Typography>
						</div>
						<hr />
						<div className="flex flex-col gap-4 pt-2">
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<div className="flex flex-col gap-1">
									<Typography
										variant="small"
										className="font-bold text-blue-gray-600"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Cliente
									</Typography>
									<Typography
										variant="lead"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										{assessment.courseStudentAssessmentSelected
											?.student?.user?.name ?? ''}{' '}
										{assessment.courseStudentAssessmentSelected
											?.student?.user?.last_name ?? ''}
									</Typography>
								</div>

								<div className="flex flex-col gap-1">
									<Typography
										variant="small"
										className="font-bold text-blue-gray-600"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Rango
									</Typography>
									<Typography
										variant="lead"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										{typeTripLabel(
											assessment.courseStudentAssessmentSelected
												?.course_student?.type_trip,
										)}
									</Typography>
								</div>
								<div className="flex flex-col gap-1">
									<Typography
										variant="small"
										className="font-bold text-blue-gray-600"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Número de Identificación
									</Typography>
									<Typography
										variant="lead"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										{
											assessment.courseStudentAssessmentSelected
												?.student?.user?.user_doc_type?.symbol
										}
										-
										{
											assessment.courseStudentAssessmentSelected
												?.student?.user?.doc_number
										}
									</Typography>
								</div>
								<div className="flex flex-col gap-1">
									<Typography
										variant="small"
										className="font-bold text-blue-gray-600"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Teléfono
									</Typography>
									<Typography
										variant="lead"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										{
											assessment.courseStudentAssessmentSelected
												?.student?.user?.phone
										}
									</Typography>
								</div>
								<div className="flex flex-col gap-1">
									<Typography
										variant="small"
										className="font-bold text-blue-gray-600"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Fecha de inicio de entrenamiento
									</Typography>
									<Typography
										variant="lead"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										{assessment.courseStudentAssessmentSelected
											?.course_student?.date
											? moment(
													assessment.courseStudentAssessmentSelected
														?.course_student?.date,
												).format('DD-MM-YYYY')
											: ''}
									</Typography>
								</div>
								<div className="flex flex-col gap-1">
									<Typography
										variant="small"
										className="font-bold text-blue-gray-600"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Fecha de evaluación
									</Typography>
									<Typography
										variant="lead"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										{getDayDate(activeStep)}
									</Typography>
								</div>
							</div>
							{/* {missingDay && (
								<div>
									<Typography
										variant="h5"
										color="red"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Faltan días por calificar
									</Typography>
								</div>
							)} */}
							<div className="flex flex-row items-center justify-between rounded-lg bg-blue-gray-50 p-3">
								<Typography
									variant="h5"
									color={isApproved ? 'green' : 'indigo'}
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{isApproved ? 'Aprobado' : 'Por aprobar'}
								</Typography>
								<ToggleSwitch
									ariaLabel="Aprobado"
									checked={isApproved}
									onChange={handleChangeStatus}
								/>
							</div>
						</div>
					</CardBody>
				</Card>
				<Card
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<CardHeader
						floated={false}
						className="h-24 px-3"
						variant="gradient"
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						<Stepper
							activeStep={activeStep}
							isLastStep={(value) => {
								if (value != isLastStep) {
									setIsLastStep(value);
								}
							}}
							isFirstStep={(value) => {
								if (value != isFirstStep) {
									setIsFirstStep(value);
								}
							}}
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							{days.map((day, index) => {
								const dayActive =
									assessment.courseStudentAssessmentSelected?.CourseStudentAssessmentDays?.find(
										(CSAD_D) =>
											CSAD_D.day === day.id + 1 && CSAD_D.airport,
									);
								if (!missingDay && !dayActive) {
									setMissingDay(true);
								}
								return (
									<Step
										onClick={() => setActiveStep(index)}
										placeholder={undefined}
										className="h-15 w-20"
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										{dayActive ? (
											<CalendarCheck className="h-10 w-5" />
										) : (
											<Calendar className="h-10 w-5" />
										)}
										<div className="absolute -bottom-[1.5rem] w-max text-center">
											<Typography
												variant="small"
												className="overflow-x-auto"
												color={
													activeStep === index ? 'blue-gray' : 'gray'
												}
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											>
												{day.name} <br />
												{/* <small>{day_names[index]}</small> */}
											</Typography>
										</div>
									</Step>
								);
							})}
						</Stepper>
					</CardHeader>
					<CardBody
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						<div className="flex flex-col gap-2 ">
							<div className="flex flex-col items-start gap-1 rounded-lg bg-blue-gray-50 p-3 text-left">
								<Typography
									variant="h6"
									className="font-bold"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									Proficiencia de la evaluacion
								</Typography>
								<Typography
									variant="small"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									(1) Insatisfacción. (2) Por debajo del estándar
									esperado. (3) Cumple con los estándares (4)
									Excelente
								</Typography>
							</div>
							<CSAD_form
								day={activeStep + 1}
								printCSA={printCSA}
								sendCSA={async () => setSendModalOpen(true)}
								sendingEmail={mailsended}
								isLastStep={isLastStep}
								isFirstStep={isFirstStep}
							/>
						</div>
					</CardBody>
					<CardFooter
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						<div className="mt-16 flex justify-between gap-1">
							<Button
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
								onClick={handlePrev}
								disabled={isFirstStep}
								placeholder={undefined}
							>
								{isFirstStep ? 'x' : `${ordinal} ${activeStep}`}
							</Button>

							<Button
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
								onClick={handleNext}
								disabled={isLastStep}
								placeholder={undefined}
							>
								{isLastStep ? 'x' : `${ordinal} ${activeStep + 2}`}
							</Button>
						</div>
					</CardFooter>
				</Card>
			</div>
			<SendEmailModal
				open={sendModalOpen}
				onClose={() => setSendModalOpen(false)}
				participantEmail={
					assessment.courseStudentAssessmentSelected?.student?.user
						?.email
				}
				participantName={
					assessment.courseStudentAssessmentSelected?.student?.user?.name
						? `${assessment.courseStudentAssessmentSelected.student.user.name} ${
								assessment.courseStudentAssessmentSelected.student
									.user.last_name ?? ''
							}`.trim()
						: undefined
				}
				sending={mailsended}
				onSend={sendEmail}
			/>
		</>
	);
};

export default DetailAssessment;
