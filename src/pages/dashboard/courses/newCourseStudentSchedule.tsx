import {
	Accordion,
	AccordionBody,
	AccordionHeader,
	Button,
	Card,
	CardBody,
	Dialog,
	DialogBody,
	DialogFooter,
	DialogHeader,
	Input,
	Radio,
	Tab,
	TabPanel,
	Tabs,
	TabsBody,
	TabsHeader,
	Typography,
} from '@material-tailwind/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
	breadCrumbsItems,
	schedule,
	user,
} from '../../../types/utilities';
import { AppDispatch, RootState } from '../../../store';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import {
	updateCourseStudent,
	updateCourseStudentMaxAttempts,
} from '../../../features/courseSlice';
import PageTitle from '../../../components/PageTitle';
import LoadingPage from '../../../components/LoadingPage';
import ErrorPage from '../../../components/ErrorPage';
import moment from 'moment';
import { Mail, Printer, Trash2 } from 'lucide-react';
import NewCourseSubject from './newCourseStudentScheduleSubject';
import { PermissionsValidate } from '../../../services/permissionsValidate';
import {
	deleteAllCourseStudentSchedules,
	deleteSchedule,
	sendCourseScheduleEmail,
} from '../../../features/courseSlice';
import { fetchAttendanceByCourseStudent } from '../../../features/attendanceSlice';
import { createEmailHistory } from '../../../features/emailSlice';
import toast from 'react-hot-toast';

import { pdf } from '@react-pdf/renderer';
import { getLogoBase64 } from '../../../utils/logoBase64';
import {
	isWithinProgram,
	ordinalLabel,
	ordinalNounPlural,
	programOrdinals,
	programSize,
	usesSessions,
} from '../../../utils/programSize';
import PDFCourseScheduleDocument from './PDFCourseScheduleDocument';
import SearchableParticipantSelect from './SearchableParticipantSelect';
import SendEmailModal from '../../../components/SendEmailModal';

const breadCrumbs: breadCrumbsItems[] = [
	{
		name: 'Inicio',
		href: '/dashboard',
	},
	{
		name: 'Cursos',
		href: '/dashboard/courses',
	},
];

const NewCourseStudentSchedule = () => {
	// Editor de horarios: solo staff (la ruta /dashboard/new_course ya lo exige).
	const canViewContent = PermissionsValidate(['staff']);
	const dispatch = useDispatch<AppDispatch>();
	const { course, subject, user, authUser } = useSelector(
		(state: RootState) => ({
			course: state.courses,
			subject: state.subjects,
			user: state.users,
			authUser: state.auth.user,
		}),
		shallowEqual,
	);

	// Refs
	const dateInputRef = useRef<HTMLInputElement | null>(null);
	const typeTripRef = useRef<number>(
		course.courseStudent?.type_trip || 1,
	);
	// Radios controlados: `defaultChecked` no se re-aplica cuando llega la
	// matrícula de forma asíncrona y dejaba marcado PIC (valor por defecto).
	const [typeTrip, setTypeTrip] = useState<number>(
		course.courseStudent?.type_trip || 1,
	);
	const [license, setLicense] = useState<number>(
		course.courseStudent?.license || 1,
	);
	const [regulation, setRegulation] = useState<number>(
		course.courseStudent?.regulation || 1,
	);
	const licenseRef = useRef<number>(
		course.courseStudent?.license || 1,
	);
	const [mailsended, setMailsended] = useState(false);
	const [sendModalOpen, setSendModalOpen] = useState(false);
	const [maxAttempts, setMaxAttempts] = useState<string>(
		course.courseStudent?.max_attempts != null
			? String(course.courseStudent.max_attempts)
			: '',
	);
	const regulationRef = useRef<number>(
		course.courseStudent?.regulation || 1,
	);
	const studentSelectRef = useRef<user | null>(null);
	const instructorCodeRef = useRef<string>('');
	const clientRef = useRef<string>('');

	// State
	const [studentSelect, setStudentSelect] = useState<user | null>(
		null,
	);
	const [open, setOpen] = useState<number>(0);
	const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
	// Horario huérfano (fuera de la grilla) que se va a eliminar.
	const [hiddenScheduleToDelete, setHiddenScheduleToDelete] =
		useState<schedule | null>(null);

	// Handlers
	const handleDeleteAllSchedules = async () => {
		const courseStudentId = course.courseStudent?.id;
		if (!courseStudentId) return;
		try {
			const result = await dispatch(
				deleteAllCourseStudentSchedules(courseStudentId),
			).unwrap();
			// El endpoint también borra la asistencia de las sesiones
			// programadas, así que se refresca para no dejar el store con
			// asistencias de sesiones que ya no existen.
			await dispatch(fetchAttendanceByCourseStudent(courseStudentId));
			const attendanceDeleted = result.deleted_attendance_count > 0;
			const signatureDeleted = result.deleted_signature_count > 0;
			toast.success(
				`${result.deleted_count} horario(s) eliminado(s).${
					attendanceDeleted
						? ` También se eliminó la asistencia de ${
								result.deleted_attendance_count
							} sesión(es)${signatureDeleted ? ' y sus firmas' : ''}.`
						: ''
				}`,
			);
		} catch (error: any) {
			toast.error(error || 'Error al eliminar los horarios');
		} finally {
			setConfirmBulkDelete(false);
		}
	};

	const handleDeleteHiddenSchedule = async () => {
		const id = hiddenScheduleToDelete?.id;
		if (!id) return;
		try {
			const result = await dispatch(deleteSchedule(id)).unwrap();
			const attendanceDeleted = result.deleted_attendance_count > 0;
			const signatureDeleted = result.deleted_signature_count > 0;
			toast.success(
				attendanceDeleted
					? `Horario eliminado. También se eliminó la asistencia de esa sesión${
							signatureDeleted ? ' y su firma' : ''
						}.`
					: 'Horario eliminado',
			);
		} catch (error: any) {
			toast.error(
				typeof error === 'string'
					? error
					: error?.message || 'Error al eliminar el horario',
			);
		} finally {
			setHiddenScheduleToDelete(null);
		}
	};

	const handlePrint = async () => {
		try {
			const logoBase64 = await getLogoBase64();
			const blob = await pdf(
				<PDFCourseScheduleDocument
					course={course}
					studentSelect={studentSelect}
					logoBase64={logoBase64}
				/>,
			).toBlob();
			const url = URL.createObjectURL(blob);
			window.open(url, '_blank');
		} catch (e) {
			console.error('Error generating PDF:', e);
			toast.error('Error al generar el PDF');
		}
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

		try {
			// 1. Obtener el logo en base64
			const logoBase64 = await getLogoBase64();

			// 2. Generar el blob del PDF directamente desde el componente
			const pdfBlob = await pdf(
				<PDFCourseScheduleDocument
					course={course}
					studentSelect={studentSelect}
					logoBase64={logoBase64}
				/>,
			).toBlob();

			// 3. Armar el FormData y enviar
			const formData = new FormData();
			formData.append(
				'adjunto',
				pdfBlob,
				`Curso-${course.courseStudent?.code}.pdf`,
			);
			formData.append('to', to);
			formData.append(
				'subject',
				`Horario del Curso - ${course.courseSelected?.name}`,
			);
			formData.append(
				'body',
				`Adjunto el horario del curso ${course.courseSelected?.name}`,
			);

			await dispatch(sendCourseScheduleEmail(formData)).unwrap();
			toast.success('Correo enviado exitosamente');

			dispatch(
				createEmailHistory({
					user_id: authUser?.id ?? undefined,
					email: to,
					nombre_destinatario: destinationName,
					nombre_archivo: `Curso-${course.courseStudent?.code}.pdf`,
					fecha: new Date().toISOString(),
					tipo: 'correo',
					descripcion: `Horario del curso ${course.courseSelected?.name} (${course.courseSelected?.course_level.name} - ${course.courseSelected?.course_type.name}) enviado a ${to}`,
					modulo: 'CourseSchedule',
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

	const handleOpen = (value: number) =>
		setOpen(open === value ? 0 : value);

	const handleChange = async () => {
		if (course.courseSelected?.id && course.courseStudent?.id) {
			const rawDate = dateInputRef.current?.value;
			const validDate =
				rawDate && moment(rawDate).isValid() ? rawDate : undefined;
			try {
				await dispatch(
					updateCourseStudent({
						course_id: course.courseSelected.id,
						course_student_id: course.courseStudent.id,
						date: validDate,
						student_id: studentSelectRef.current?.student?.id,
						typeTrip: typeTripRef.current,
						license: licenseRef.current,
						regulation: regulationRef.current,
						instructorCode: instructorCodeRef.current,
						client: clientRef.current,
					}),
				).unwrap();
			} catch (error) {
				toast.error(
					typeof error === 'string'
						? error
						: 'Error al actualizar la matrícula',
				);
			}
		}
	};

	const handleChangeRadio = (id: number, type: string) => {
		switch (type) {
			case 'type_trip':
				typeTripRef.current = id;
				setTypeTrip(id);
				break;
			case 'license':
				licenseRef.current = id;
				setLicense(id);
				break;
			case 'regulation':
				regulationRef.current = id;
				setRegulation(id);
				break;
			default:
				console.log('type error in radio Button');
				break;
		}
		handleChange();
	};

	const handleMaxAttemptsChange = async () => {
		const courseStudentId = course.courseStudent?.id;
		if (!courseStudentId) return;

		const value =
			maxAttempts.trim() === '' ? null : Number(maxAttempts);
		if (value === null || !Number.isInteger(value) || value < 0) {
			toast.error(
				'El máximo de intentos debe ser un entero mayor o igual a 0',
			);
			setMaxAttempts(
				course.courseStudent?.max_attempts != null
					? String(course.courseStudent.max_attempts)
					: '',
			);
			return;
		}

		try {
			await dispatch(
				updateCourseStudentMaxAttempts({
					course_student_id: courseStudentId,
					max_attempts: value,
				}),
			).unwrap();
			toast.success('Máximo de intentos actualizado');
		} catch (error: any) {
			toast.error(
				error || 'Error al actualizar el máximo de intentos',
			);
		}
	};

	// Effects
	useEffect(() => {
		const setStudentFunc = (value: number) => {
			const studentSelected = user.studentList.find(
				(part) => part.student?.id == value,
			);
			if (studentSelected) {
				setStudentSelect(studentSelected);
				studentSelectRef.current = studentSelected;
			}
		};

		if (course.courseStudent?.student?.id) {
			setStudentFunc(course.courseStudent.student.id);
		}
		if (course.courseStudent) {
			setTypeTrip(course.courseStudent.type_trip || 1);
			typeTripRef.current = course.courseStudent.type_trip || 1;
			setLicense(course.courseStudent.license || 1);
			licenseRef.current = course.courseStudent.license;
			setRegulation(course.courseStudent.regulation || 1);
			regulationRef.current = course.courseStudent.regulation;
			instructorCodeRef.current =
				course.courseStudent.instructor_code || '';
			clientRef.current = course.courseStudent.client || '';
			setMaxAttempts(
				course.courseStudent.max_attempts != null
					? String(course.courseStudent.max_attempts)
					: '',
			);
		}
	}, [course.courseStudent, user.studentList]);

	// Derived data
	const days = programOrdinals(course.courseSelected);

	/**
	 * La grilla solo muestra el primer horario de cada par (sección, día) activo
	 * dentro del programa. Todo lo demás —días inactivos, secciones inactivas o
	 * no programables, ordinales fuera del programa y duplicados del mismo par—
	 * queda invisible y no se puede editar ni borrar desde el formulario. Se
	 * listan aparte para poder eliminarlos.
	 */
	const renderedScheduleIds = new Set<number>();
	days.forEach((day) => {
		subject.subjectList.forEach((subjectItem) => {
			const SD = subjectItem.subject_days?.find(
				(sd) =>
					sd.day === day.id + 1 && sd.status && subjectItem.status,
			);
			const rendered = course.scheduleList?.find(
				(item) =>
					item.subject_id === subjectItem.id &&
					item.subject_days_id === SD?.id,
			);
			if (rendered?.id != null) renderedScheduleIds.add(rendered.id);
		});
	});
	const hiddenSchedules = (course.scheduleList || []).filter(
		(item) =>
			item.id != null && !renderedScheduleIds.has(item.id as number),
	);

	const hiddenScheduleReason = (item: schedule): string => {
		const subjectDay = item.subject_day;
		if (item.subject && !item.subject.status)
			return 'Sección inactiva';
		if (item.subject && !item.subject.is_schedulable)
			return 'Sección no programable';
		if (!subjectDay) return 'Día no encontrado';
		if (!subjectDay.status) return 'Día inactivo';
		if (!isWithinProgram(course.courseSelected, subjectDay.day))
			return 'Fuera del programa del curso';
		return 'Duplicado de otra sesión';
	};

	/**
	 * En modo legacy cada sesión ocupa un día de calendario, así que la fecha por
	 * defecto es `fecha_inicio + (ordinal - 1)`. En modo sesiones varias sesiones
	 * comparten fecha, y ese offset amontonaría todas las fechas; en su lugar se
	 * encadena con la fecha de la última sesión ya agendada, o la fecha de inicio
	 * del curso si todavía no hay nada agendado.
	 *
	 * `null` = el hijo aplica el offset legacy.
	 */
	const sessionDateFallback = useMemo(() => {
		if (!usesSessions(course.courseSelected)) return null;
		const scheduled = course.scheduleList.filter(
			(s) => s.subject_day?.day,
		);
		if (scheduled.length === 0) {
			return course.courseStudent?.date
				? moment(course.courseStudent.date, 'YYYY-MM-DD').format(
						'YYYY-MM-DD',
					)
				: null;
		}
		const maxOrdinal = Math.max(
			...scheduled.map((s) => s.subject_day?.day ?? 0),
		);
		const latest = scheduled
			.filter((s) => s.subject_day?.day === maxOrdinal)
			.map((s) => s.date)
			.filter(Boolean)
			.sort()
			.pop();
		return latest
			? moment(latest, 'YYYY-MM-DD').format('YYYY-MM-DD')
			: null;
	}, [
		course.courseSelected,
		course.scheduleList,
		course.courseStudent,
	]);

	// Loading and error states
	if (course.status === 'loading') return <LoadingPage />;
	if (course.status === 'failed')
		return <ErrorPage error={course.error || 'Indefinido'} />;

	return (
		<div className="content-center px-2 sm:px-4">
			<PageTitle
				title={`${course.courseSelected?.name} ${course.courseSelected?.course_level.name}`}
				breadCrumbs={breadCrumbs}
			/>

			<Card
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
			>
				<CardBody
					className="p-2 sm:p-4"
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					{/* Header Section */}
					<div className="relative overflow-hidden bg-blue-100 rounded-md p-2 sm:p-4 mb-2 sm:mb-4 pl-5 sm:pl-6">
						<span
							title="Color del curso"
							aria-label="Color del curso"
							className="absolute inset-y-0 left-0 w-3 border-r border-black/10"
							style={{
								backgroundColor:
									course.courseSelected?.color || '#ffffff',
							}}
						/>
						<Typography
							variant="h6"
							className="text-sm sm:text-base"
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							{course.courseSelected?.name} (
							{course.courseSelected?.course_level.name})
						</Typography>
						<Typography
							variant="small"
							className="text-xs sm:text-sm"
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							{course.courseSelected?.description}
						</Typography>
						<Typography
							variant="small"
							className="text-xs sm:text-sm"
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							PC: {course.courseStudent?.student?.user_id}
						</Typography>
					</div>

					<hr className="my-4" />

					{/* Student and Course Details */}
					<div className="grid grid-cols-1 lg:grid-cols-7 gap-2 sm:gap-4 py-2">
						<div className="lg:col-span-3">
							<div className="mb-4">
								<SearchableParticipantSelect
									disabled={
										course.courseStudent?.approve || !canViewContent
									}
									value={
										studentSelect
											? {
													student_id: studentSelect.student?.id ?? -1,
													name: `${studentSelect.name} ${studentSelect.last_name}`,
													email: studentSelect.email ?? '',
												}
											: null
									}
									onChange={(searched) => {
										// Buscar en studentList por student_id para mantener compatibilidad
										const found = user.studentList.find(
											(u) => u.student?.id === searched.student_id,
										);
										if (found) {
											setStudentSelect(found);
											studentSelectRef.current = found;
										} else {
											// Si no está en la lista local, construir un user mínimo
											setStudentSelect({
												student: { id: searched.student_id },
												name: searched.name,
												email: searched.email,
											} as any);
											studentSelectRef.current = {
												student: { id: searched.student_id },
												name: searched.name,
												email: searched.email,
											} as any;
										}
										handleChange();
									}}
								/>
							</div>

							{studentSelect && (
								<div className="flex flex-wrap gap-3 mb-4">
									<Typography
										variant="small"
										className="font-bold"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Número de Identificación:{' '}
										{studentSelect.doc_number}
									</Typography>
									<Typography
										variant="small"
										className="font-bold"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Teléfono: {studentSelect.phone}
									</Typography>
								</div>
							)}

							<Input
								type="date"
								label="Fecha de inicio"
								disabled={
									course.courseStudent?.approve || !canViewContent
								}
								value={
									course.courseStudent?.date &&
									moment(course.courseStudent.date).isValid()
										? moment(course.courseStudent.date).format(
												'YYYY-MM-DD',
											)
										: undefined
								}
								onChange={handleChange}
								inputRef={dateInputRef}
								required={true}
								crossOrigin={undefined}
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							/>

							<div className="mt-4">
								<Input
									label="Código"
									maxLength={20}
									disabled={
										course.courseStudent?.approve || !canViewContent
									}
									defaultValue={
										course.courseStudent?.instructor_code || ''
									}
									onChange={(e) => {
										instructorCodeRef.current = e.target.value;
									}}
									onBlur={() => handleChange()}
									crossOrigin={undefined}
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								/>
							</div>

							<div className="mt-4">
								<Input
									label="Cliente"
									maxLength={500}
									disabled={
										course.courseStudent?.approve || !canViewContent
									}
									defaultValue={course.courseStudent?.client || ''}
									onChange={(e) => {
										clientRef.current = e.target.value;
									}}
									onBlur={() => handleChange()}
									crossOrigin={undefined}
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								/>
							</div>

							<div className="mt-4">
								<Input
									type="number"
									inputMode="numeric"
									label="Máximo de intentos de examen"
									min={0}
									disabled={!canViewContent}
									value={maxAttempts}
									onChange={(e) => setMaxAttempts(e.target.value)}
									onBlur={() => handleMaxAttemptsChange()}
									className="[&::-webkit-inner-spin-button]:appearance-none"
									crossOrigin={undefined}
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								/>
							</div>
						</div>

						{/* Course Options */}
						<div className="lg:col-span-4 border border-gray-400 rounded-md p-2 sm:p-4">
							<div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4">
								{/* Type Trip */}
								<div>
									<Typography
										variant="h6"
										className="mb-1 sm:mb-2 text-sm sm:text-base"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Jerarquia
									</Typography>
									<div className="flex flex-col gap-2">
										<Radio
											name="type_trip"
											checked={typeTrip === 1}
											label="PIC"
											color="red"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											onChange={() =>
												handleChangeRadio(1, 'type_trip')
											}
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
										<Radio
											name="type_trip"
											checked={typeTrip === 2}
											label="SIC"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											color="red"
											onChange={() =>
												handleChangeRadio(2, 'type_trip')
											}
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
										<Radio
											name="type_trip"
											checked={typeTrip === 3}
											label="SFI"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											onChange={() =>
												handleChangeRadio(3, 'type_trip')
											}
											color="red"
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
										<Radio
											name="type_trip"
											checked={typeTrip === 4}
											label="SFE"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											onChange={() =>
												handleChangeRadio(4, 'type_trip')
											}
											color="red"
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
										<Radio
											name="type_trip"
											checked={typeTrip === 5}
											label="PI"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											onChange={() =>
												handleChangeRadio(5, 'type_trip')
											}
											color="red"
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
									</div>
								</div>

								{/* License */}
								<div>
									<Typography
										variant="h6"
										className="mb-1 sm:mb-2 text-sm sm:text-base"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Licencia
									</Typography>
									<div className="flex flex-col gap-2">
										<Radio
											name="license"
											checked={license === 1}
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											label="TLA"
											onChange={() => handleChangeRadio(1, 'license')}
											color="red"
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
										<Radio
											name="license"
											checked={license === 2}
											label="Commercial"
											color="red"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											onChange={() => handleChangeRadio(2, 'license')}
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
										<Radio
											name="license"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											checked={license === 3}
											label="Privado"
											color="red"
											onChange={() => handleChangeRadio(3, 'license')}
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
										<Radio
											name="license"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											checked={license === 4}
											label="FANB"
											color="red"
											onChange={() => handleChangeRadio(4, 'license')}
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
									</div>
								</div>

								{/* Regulation */}
								<div>
									<Typography
										variant="h6"
										className="mb-1 sm:mb-2 text-sm sm:text-base"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Normativa
									</Typography>
									<div className="flex flex-col gap-2">
										<Radio
											name="regulation"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											checked={regulation === 1}
											label="INAC"
											color="red"
											onChange={() =>
												handleChangeRadio(1, 'regulation')
											}
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
										<Radio
											name="regulation"
											disabled={
												course.courseStudent?.approve ||
												!canViewContent
											}
											checked={regulation === 2}
											label="No-INAC"
											color="red"
											onChange={() =>
												handleChangeRadio(2, 'regulation')
											}
											crossOrigin={undefined}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										/>
									</div>
								</div>
							</div>
						</div>

						{/* Action Buttons */}
						<div className="flex flex-col sm:flex-row gap-2 sm:gap-3 col-span-full justify-end">
							{canViewContent &&
								(course.scheduleList?.length ?? 0) > 0 && (
									<Button
										size="sm"
										variant="gradient"
										color="red"
										className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm"
										disabled={course.courseStudent?.approve}
										onClick={() => setConfirmBulkDelete(true)}
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
										title="Eliminar todos los horarios del alumno"
									>
										<Trash2 size={14} />{' '}
										<span className="hidden sm:inline">
											Eliminar horarios
										</span>
									</Button>
								)}
							{canViewContent && (
								<Button
									size="sm"
									className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm"
									onClick={() => {
										setSendModalOpen(true);
									}}
									disabled={!studentSelect || mailsended}
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									<Mail size={14} />{' '}
									<span className="hidden sm:inline">Enviar</span>
								</Button>
							)}
							<Button
								size="sm"
								className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm"
								onClick={() => {
									handlePrint();
								}}
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								<Printer size={14} />{' '}
								<span className="hidden sm:inline">Imprimir</span>
							</Button>
						</div>
					</div>

					<hr className="my-4" />

					{/* Course Sections Accordion */}
					<Accordion
						open={open === 1}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						<AccordionHeader
							onClick={() => handleOpen(1)}
							className="text-sm sm:text-base"
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							Secciones del Curso
						</AccordionHeader>
						<AccordionBody>
							<Tabs
								value={ordinalLabel(
									course.courseSelected,
									course.day,
								)}
								orientation="vertical"
							>
								<TabsHeader
									placeholder={course.day}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{days.map((day) => (
										<Tab
											key={day.id}
											className="bg-green-300 hover:bg-green-100 rounded-sm"
											value={day.name}
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										>
											{day.name}
										</Tab>
									))}
								</TabsHeader>
								<TabsBody
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{days.map((day) => {
										let hours = 0;
										return (
											<TabPanel
												key={`${day.id}-day_detail`}
												value={day.name}
											>
												<div className="flex flex-col gap-2">
													{subject.subjectList.map((subjectItem) => {
														const SD = subjectItem.subject_days?.find(
															(sd) =>
																sd.day === day.id + 1 &&
																sd.status &&
																subjectItem.status,
														);
														if (SD) hours = hours + subjectItem.hours;

														const schedule =
															course.scheduleList?.find(
																(schedule) =>
																	schedule.subject_id ===
																		subjectItem.id &&
																	schedule.subject_days_id === SD?.id,
															);

														return (
															<div key={subjectItem.id}>
																<NewCourseSubject
																	hours={hours}
																	subjectItem={subjectItem}
																	user={user}
																	approve={
																		course.courseStudent?.approve
																	}
																	course_student={
																		course.courseStudent
																	}
																	schedule={schedule}
																	SD={SD}
																	student_id={
																		studentSelectRef.current?.student
																			?.id || -1
																	}
																	canViewContent={canViewContent}
																	dateFallback={sessionDateFallback}
																	ordinalName={day.name}
																/>
															</div>
														);
													})}
												</div>
											</TabPanel>
										);
									})}
								</TabsBody>
							</Tabs>
						</AccordionBody>
					</Accordion>

					{/* Horarios fuera de la grilla (huérfanos / duplicados) */}
					{canViewContent &&
						!course.courseStudent?.approve &&
						hiddenSchedules.length > 0 && (
							<div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 sm:p-4">
								<Typography
									variant="h6"
									className="text-amber-900"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									Horarios fuera de la grilla (
									{hiddenSchedules.length})
								</Typography>
								<Typography
									variant="small"
									className="mb-3 block text-amber-900/80"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									Estos horarios no se pueden editar porque su día o
									su sección ya no forman parte del programa activo, o
									porque repiten una sesión ya agendada. Elimínalos
									para liberar la actividad.
								</Typography>
								<ul className="flex flex-col gap-2">
									{hiddenSchedules.map((item) => (
										<li
											key={item.id}
											className="flex flex-col gap-2 rounded-sm border border-amber-200 bg-white px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
										>
											<div className="min-w-0">
												<p className="text-sm font-semibold text-gray-800">
													{item.subject?.name ||
														`Sección #${item.subject_id}`}
													{item.subject_day?.day
														? ` · ${ordinalLabel(
																course.courseSelected,
																item.subject_day.day,
															)}`
														: ''}
												</p>
												<p className="text-xs text-gray-600">
													{item.date
														? moment(item.date).format('DD/MM/YYYY')
														: 'Sin fecha'}
													{item.hour ? ` · ${item.hour}` : ''}
													{' · '}
													<span className="font-medium text-amber-800">
														{hiddenScheduleReason(item)}
													</span>
												</p>
											</div>
											<Button
												variant="text"
												color="red"
												onClick={() =>
													setHiddenScheduleToDelete(item)
												}
												className="flex items-center gap-2 self-start px-3 py-2 sm:self-auto"
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											>
												<Trash2 className="h-4 w-4" />
												Eliminar
											</Button>
										</li>
									))}
								</ul>
							</div>
						)}

					{/* Results Accordion */}
					<Accordion
						open={open === 2}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						<AccordionHeader
							onClick={() => handleOpen(2)}
							className="text-sm sm:text-base"
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							Resultados
						</AccordionHeader>
						<AccordionBody>
							{course.courseStudent?.score ? (
								<div className="space-y-4">
									{course.courseStudent.approve && (
										<Typography
											variant="h3"
											color="light-green"
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										>
											El piloto aprobó el examen
										</Typography>
									)}

									<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
										{/* Exam Results */}
										<div className="space-y-2">
											<Typography
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											>
												Resultados del Examen
											</Typography>
											<Input
												type="number"
												inputMode="numeric"
												value={
													course.courseStudent.approve
														? course.courseStudent.score
														: 0
												}
												label="Puntos"
												className="[&::-webkit-inner-spin-button]:appearance-none"
												crossOrigin={undefined}
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											/>
										</div>

										{/* Completion Date */}
										<div className="space-y-2">
											<Typography
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											>
												Fecha de completado
											</Typography>
											<Input
												type="date"
												value={
													sessionDateFallback
														? sessionDateFallback
														: moment(course.courseStudent.date)
																.add(
																	programSize(course.courseSelected),
																	'days',
																)
																.format('YYYY-MM-DD')
												}
												crossOrigin={undefined}
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											/>
										</div>

										{/* Retake Results */}
										<div className="space-y-2">
											<Typography
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											>
												Resultados para repetir examen
											</Typography>
											<Input
												type="number"
												inputMode="numeric"
												value={
													!course.courseStudent.approve
														? course.courseStudent.score
														: 0
												}
												label="Puntos"
												className="[&::-webkit-inner-spin-button]:appearance-none"
												crossOrigin={undefined}
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											/>
										</div>

										{/* Course Info */}
										<div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
											<div className="space-y-2">
												<Typography
													placeholder={undefined}
													onPointerEnterCapture={undefined}
													onPointerLeaveCapture={undefined}
												>
													Horas totales en clases:
												</Typography>
												<Input
													type="number"
													inputMode="numeric"
													label="Horas"
													className="[&::-webkit-inner-spin-button]:appearance-none"
													value={course.courseSelected?.hours || -1}
													crossOrigin={undefined}
													placeholder={undefined}
													onPointerEnterCapture={undefined}
													onPointerLeaveCapture={undefined}
												/>
											</div>
											<div className="space-y-2">
												<Typography
													placeholder={undefined}
													onPointerEnterCapture={undefined}
													onPointerLeaveCapture={undefined}
												>
													Total de{' '}
													{ordinalNounPlural(
														course.courseSelected,
													).toLowerCase()}{' '}
													de clase:
												</Typography>
												<Input
													type="number"
													inputMode="numeric"
													label={ordinalNounPlural(
														course.courseSelected,
													)}
													className="[&::-webkit-inner-spin-button]:appearance-none"
													value={
														programSize(course.courseSelected) || -1
													}
													crossOrigin={undefined}
													placeholder={undefined}
													onPointerEnterCapture={undefined}
													onPointerLeaveCapture={undefined}
												/>
											</div>
										</div>
									</div>
								</div>
							) : (
								<Typography
									variant="small"
									color="gray"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									No hay resultados disponibles
								</Typography>
							)}
						</AccordionBody>
					</Accordion>
				</CardBody>
			</Card>
			<SendEmailModal
				open={sendModalOpen}
				onClose={() => setSendModalOpen(false)}
				participantEmail={studentSelect?.email}
				participantName={
					studentSelect
						? `${studentSelect.name} ${studentSelect.last_name}`
						: undefined
				}
				sending={mailsended}
				onSend={sendEmail}
			/>
			<Dialog
				open={confirmBulkDelete}
				handler={() => setConfirmBulkDelete(false)}
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
			>
				<DialogHeader
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					Confirmar eliminación
				</DialogHeader>
				<DialogBody
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					Se eliminarán los{' '}
					<strong>{course.scheduleList?.length ?? 0}</strong> horarios
					de{' '}
					<strong>
						{studentSelect
							? `${studentSelect.name} ${studentSelect.last_name}`
							: 'este alumno'}
					</strong>{' '}
					(course {course.courseStudent?.code}). También se eliminará
					la asistencia de las sesiones programadas y sus firmas, si
					existen. La asistencia de días que nunca estuvieron
					programados se conserva. El alumno dejará de aparecer en los
					filtros por instructor y en los reportes de asistencia. Esta
					acción no se puede deshacer.
				</DialogBody>
				<DialogFooter
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<Button
						variant="text"
						color="gray"
						onClick={() => setConfirmBulkDelete(false)}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
						className="mr-2"
					>
						Cancelar
					</Button>
					<Button
						color="red"
						onClick={handleDeleteAllSchedules}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Eliminar
					</Button>
				</DialogFooter>
			</Dialog>
			<Dialog
				open={hiddenScheduleToDelete != null}
				handler={() => setHiddenScheduleToDelete(null)}
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
			>
				<DialogHeader
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					Eliminar horario
				</DialogHeader>
				<DialogBody
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					Se eliminará el horario de{' '}
					<strong>
						{hiddenScheduleToDelete?.subject?.name || 'la sección'}
					</strong>
					{hiddenScheduleToDelete?.subject_day?.day
						? ` (${ordinalLabel(
								course.courseSelected,
								hiddenScheduleToDelete.subject_day.day,
							)})`
						: ''}{' '}
					del{' '}
					<strong>
						{hiddenScheduleToDelete?.date
							? moment(hiddenScheduleToDelete.date).format(
									'DD/MM/YYYY',
								)
							: 'sin fecha'}
					</strong>
					. También se eliminará la asistencia de esa sesión y su
					firma, si existen. Esta acción no se puede deshacer.
				</DialogBody>
				<DialogFooter
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<Button
						variant="text"
						color="gray"
						onClick={() => setHiddenScheduleToDelete(null)}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
						className="mr-2"
					>
						Cancelar
					</Button>
					<Button
						color="red"
						onClick={handleDeleteHiddenSchedule}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Eliminar
					</Button>
				</DialogFooter>
			</Dialog>
		</div>
	);
};

export default NewCourseStudentSchedule;
