import {
	Button,
	ButtonGroup,
	Card,
	CardBody,
	List,
	ListItem,
	Switch,
	Typography,
} from '@material-tailwind/react';
import { breadCrumbsItems, subject } from '../../../types/utilities';
import PageTitle from '../../../components/PageTitle';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../store';
import { useNavigate, useParams } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import {
	fetchSubject,
	fetchSubjects,
	updateSubject,
} from '../../../features/subjectSlice';
import { ArrowDown, ArrowUp, Eye, Pencil, Plus } from 'lucide-react';
import ModalFormSubject from './modalFormSubject';
import CourseAssessmentPreviewModal from './courseAssessmentPreviewModal';
import LoadingPage from '../../../components/LoadingPage';
import ErrorPage from '../../../components/ErrorPage';
import { axiosPostDefault } from '../../../services/axios';
import {
	fetchCourse,
	updateCourseHours,
} from '../../../features/courseSlice';
import {
	ordinalLabel,
	ordinalNoun,
	ordinalNounPlural,
	programOrdinals,
} from '../../../utils/programSize';
import { isCourseDeleted } from '../../../utils/courseStatus';
import toast from 'react-hot-toast';
const breadCrumbs: breadCrumbsItems[] = [
	{
		name: 'Inicio',
		href: '/dashboard',
	},
	{
		name: 'Configuracion',
		href: '/dashboard/config',
	},
];
/**
 * Horas totales del curso = Σ(`subject.hours` × días activos de la sección).
 *
 * Es la misma regla que aplica el backend en `calculateCourseTotalHours`
 * (Escuela en Tierra y Entrenamiento). `days`/`sessions` solo definen el
 * tamaño del programa, no la carga horaria; el total depende únicamente de
 * las secciones y de sus días activos.
 */
const sumCourseHours = (subjects: subject[]) =>
	subjects.reduce((sum, sub) => {
		const activeDays =
			sub.subject_days?.filter((sd) => sd.status).length || 0;
		return sum + (sub.hours || 0) * activeDays;
	}, 0);
const CourseDetail = () => {
	const dispatch = useDispatch<AppDispatch>();
	const navigate = useNavigate();
	const [subjectSelectedId, setSubjectSelectedId] = useState<
		number | null
	>(null);
	const [openNewSubject, setOpenNewSubject] = useState(false);
	const [openAssessmentPreview, setOpenAssessmentPreview] =
		useState(false);
	// Filtro de secciones por estado: `active` (por defecto) oculta las
	// inactivas. Si no queda ninguna activa no se filtra, porque las inactivas
	// quedarían inalcanzables (no habría forma de reactivarlas).
	const [subjectStateFilter, setSubjectStateFilter] = useState<
		'all' | 'active'
	>('active');
	// Curso para el que `fetchSubjects` ya terminó. Evita calcular las horas
	// con la lista vacía inicial o con las secciones del curso anterior.
	const [subjectsCourseId, setSubjectsCourseId] = useState<number | null>(
		null,
	);
	const lastSavedHoursRef = useRef<number | null>(null);
	const { course, subject } = useSelector((state: RootState) => {
		return { course: state.courses, subject: state.subjects };
	});

	const { id } = useParams<{ id: string }>();
	const courseIdNum = id ? parseInt(id) : NaN;

	useEffect(() => {
		if (!id || Number.isNaN(courseIdNum)) {
			navigate('/dashboard/config');
			return;
		}
		let cancelled = false;
		dispatch(
			fetchSubjects({
				course_id: courseIdNum,
				status: false,
				is_schedulable: false,
			}),
		)
			// Las horas se calculan con `subjectList`: marcar para qué curso
			// llegó permite no sumar secciones de otro curso ni una lista vacía.
			.unwrap()
			.then(() => {
				if (!cancelled) setSubjectsCourseId(courseIdNum);
			})
			.catch(() => {
				// El reducer ya deja `subject.status = 'failed'` (ErrorPage);
				// aquí solo se evita un unhandled rejection.
			});
		dispatch(fetchCourse(courseIdNum))
			.unwrap()
			.catch(() => {
				if (!cancelled) navigate('/dashboard/config');
			});
		return () => {
			cancelled = true;
		};
	}, [dispatch, id, courseIdNum, navigate]);

	useEffect(() => {
		if (subjectSelectedId) {
			dispatch(fetchSubject(subjectSelectedId)); // Llamada al thunk para obtener las secciones
		}
	}, [dispatch, subjectSelectedId]);

	useEffect(() => {
		const sc = course.courseSelected;
		if (!sc || !sc.id) return;
		// Escuela en Tierra (1) y Entrenamiento (2) comparten la regla: el
		// total es la suma de las secciones, no `8 × días/sesiones`.
		if (sc.course_type?.id !== 1 && sc.course_type?.id !== 2) return;
		// Espera a que `fetchSubjects` termine para ESTE curso.
		if (subjectsCourseId !== sc.id) return;
		const total = sumCourseHours(subject.subjectList);
		if (lastSavedHoursRef.current === total) return;
		if (sc.hours === total) {
			lastSavedHoursRef.current = total;
			return;
		}
		lastSavedHoursRef.current = total;
		dispatch(updateCourseHours({ ...sc, hours: total }));
	}, [
		course.courseSelected,
		subject.subjectList,
		subjectsCourseId,
		dispatch,
	]);
	if (!id || Number.isNaN(courseIdNum)) {
		return <LoadingPage />;
	}
	if (course.status === 'loading' && !course.courseSelected) {
		return <LoadingPage />;
	}
	if (subject.status === 'loading') {
		return <LoadingPage />;
	}
	if (subject.status === 'failed') {
		return (
			<ErrorPage
				error={subject.error ? subject.error : 'Indefinido'}
			/>
		);
	}
	if (course.status === 'failed') {
		return <LoadingPage />;
	}
	if (
		!course.courseSelected ||
		course.courseSelected.id !== courseIdNum
	) {
		return <LoadingPage />;
	}

	const selectedCourse = course.courseSelected;
	const courseDeleted = isCourseDeleted(selectedCourse);
	const subjectList = subject.subjectList;
	// Vista filtrada por estado. `visibleSubjects` alimenta la grilla; el
	// reordenamiento usa la lista completa, así que se bloquea si el filtro
	// esconde secciones (subir/bajar intercambiaría con una vecina invisible).
	const activeSubjects = subjectList.filter((S) => S.status);
	const visibleSubjects =
		subjectStateFilter === 'active' && activeSubjects.length > 0
			? activeSubjects
			: subjectList;
	const hiddenSubjectCount = subjectList.length - visibleSubjects.length;
	const canReorderSubjects = hiddenSubjectCount === 0;
	const hasInactiveSubjects = subjectList.length > activeSubjects.length;
	// El filtro solo aporta cuando hay mezcla de activas e inactivas.
	const showSubjectStateFilter =
		hasInactiveSubjects && activeSubjects.length > 0;
	// Mientras `fetchSubjects` no termine para este curso, la lista puede ser
	// la del curso anterior: el aviso de 0 h espera a tener las secciones.
	const subjectsReady = subjectsCourseId === selectedCourse.id;
	const courseHoursTotal = sumCourseHours(subjectList);
	const maxOrderSubject = subject.maxOrderSubject;
	const maxOrderLessonSelected = subject.maxOrderLesson;
	const handleOpenEdit = async (subjectId: number | null = null) => {
		setSubjectSelectedId(subjectId);
		if (openNewSubject) {
			await dispatch(
				fetchSubjects({
					course_id: selectedCourse.id ? selectedCourse.id : -1,
					status: false,
					is_schedulable: false,
				}),
			);
		}
		setOpenNewSubject(!openNewSubject);
	};
	const handleSwitchSubject = async (
		subjectEdit: subject,
		index: number,
		tpye: string,
	) => {
		let index_related = 0;
		if (tpye === 'up') {
			index_related = -1;
		} else {
			index_related = 1;
		}
		const reated_subject = subjectList[index + index_related];
		const subject_a = {
			...subjectEdit,
			order: subjectEdit.order + index_related,
		};
		const subject_b = {
			...reated_subject,
			order: reated_subject.order - index_related,
		};
		delete subject_a.createdAt;
		delete subject_a.updatedAt;
		delete subject_b.createdAt;
		delete subject_b.updatedAt;
		delete subject_a.subject_days;
		delete subject_b.subject_days;

		await dispatch(updateSubject(subject_a));
		await dispatch(updateSubject(subject_b));
		await dispatch(
			fetchSubjects({
				course_id: parseInt(id),
				status: false,
				is_schedulable: false,
			}),
		);
	};
	/**
	 * El endpoint sigue llamándose `day` en ambos modos; el backend lo valida
	 * contra `course.sessions` cuando el curso usa sesiones y responde 400 si
	 * el ordinal excede el tope.
	 *
	 * El `Switch` no está controlado (`defaultChecked`), así que su estado
	 * visual no se revierte solo si el POST falla. Por eso se recargan las
	 * asignaciones siempre: el check, la etiqueta "Inactivo" y las horas
	 * totales (efecto de arriba) tienen que reflejar lo que quedó guardado.
	 * El precio es el `LoadingPage` de `fetchSubjects.pending`, porque el
	 * slice comparte `status` para todas sus acciones.
	 */
	const handleChangeStatusDay = async (
		event: React.ChangeEvent<HTMLInputElement>,
		day: { id: number; name: string },
		subject_id: number | null,
	) => {
		if (!subject_id || !selectedCourse?.id) return;

		const courseId = selectedCourse.id;
		const req = {
			status: event.target.checked,
			subject_id: subject_id,
			day: day.id + 1,
			course_id: courseId,
		};
		const reload = () =>
			dispatch(
				fetchSubjects({
					course_id: courseId,
					status: false,
					is_schedulable: false,
				}),
			);

		try {
			await axiosPostDefault('api/subjects/subjects_days', req);
			toast.success(
				`${ordinalLabel(selectedCourse, day.id + 1)} actualizado`,
			);
		} catch (error: any) {
			// Los 400 sin `status` llegan como texto plano
			// ("Input Validation Error ..."), no como `{ message }`.
			const data = error?.response?.data;
			toast.error(
				(typeof data === 'string'
					? data
					: data?.message || data?.error) ||
					error?.message ||
					`Error al actualizar ${ordinalLabel(
						selectedCourse,
						day.id + 1,
					).toLowerCase()}`,
			);
		} finally {
			await reload();
		}
	};

	if (selectedCourse) {
		const ordinals = programOrdinals(selectedCourse);

		const hoursByOrdinals = subject.subjectList.flatMap((sub) => {
			const daysActive =
				sub.subject_days?.filter((SD) => SD.status) || [];
			return daysActive.map((SD) => ({
				day: SD.day,
				hours: sub.hours,
			}));
		});
		return (
			<>
				<PageTitle
					title={`Editar Asiganciones del curso ${selectedCourse.name}`}
					breadCrumbs={breadCrumbs}
				/>
				{courseDeleted && (
					<div className="mb-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
						<strong>Curso inactivo.</strong> No se pueden crear ni
						modificar secciones, días ni lecciones hasta reactivarlo
						desde Configuración. El historial del curso sigue
						disponible.
					</div>
				)}
				{!courseDeleted && subjectsReady && courseHoursTotal === 0 && (
					<div className="mb-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
						<strong>El curso suma 0 horas.</strong> El total se
						calcula sumando las horas de cada sección por sus días
						activos. Revisa que las secciones tengan horas y al menos
						un día activo.
					</div>
				)}
				<div className="flex flex-col  gap-2">
					<div className="flex flex-row w-full">
						<Card
							className="flex flex-row w-full"
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							<CardBody
								className="w-full"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								<div className="flex flex-col w-full">
									<div className="flex flex-row justify-between">
										<Typography
											variant="lead"
											className="text-left"
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										>
											Nombre: {selectedCourse.name}
										</Typography>
										<Typography
											variant="lead"
											className="text-left"
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										>
											Curso {selectedCourse.course_level.name}
										</Typography>
									</div>
									<div className="flex flex-row justify-between">
										<Typography
											variant="lead"
											className="text-left"
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										>
											Descripcion: {selectedCourse.description}
										</Typography>
										<Typography
											variant="lead"
											className="text-left"
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										>
											Tipo: {selectedCourse.course_type.name}
										</Typography>
									</div>
									<Typography
										variant="small"
										className="text-left"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										{ordinals.map((ordinal, index) => {
											let hours = 0;
											const hoursForOrdinal = hoursByOrdinals.filter(
												(HbD) => HbD.day === ordinal.id + 1,
											);

											hours = hoursForOrdinal.reduce(
												(sum, SD) => sum + SD.hours,
												0,
											);

											return (
												<div
													key={`ordinal-${index}`}
													className="flex flex-col gap-2"
												>
													<span
														key={`ordinalDetails-${index}`}
														className={
															hours > 8 ? 'text-red-700' : ''
														}
													>
														{ordinal.name}: {hours} horas de
														instruccion
													</span>
												</div>
											);
										})}
									</Typography>
								</div>
							</CardBody>
						</Card>
					</div>
					<div className="flex flex-row w-full">
						<Card
							className="flex flex-row w-full overflow-x-auto whitespace-nowrap"
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							<CardBody
								className="flex flex-col w-full"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
									<div className="flex flex-col gap-1">
										<Typography
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
											variant="h5"
										>
											Secciones/ Modulos
										</Typography>
										<Typography
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
											variant="small"
											className="font-normal text-slate-500"
										>
											{visibleSubjects.length}{' '}
											{visibleSubjects.length === 1
												? 'sección visible'
												: 'secciones visibles'}
											{hiddenSubjectCount > 0 &&
												` · ${hiddenSubjectCount} ${
													hiddenSubjectCount === 1
														? 'inactiva oculta'
														: 'inactivas ocultas'
												}`}
										</Typography>
									</div>
									<div className="flex flex-wrap gap-2">
										{showSubjectStateFilter && (
											<select
												value={subjectStateFilter}
												onChange={(e) =>
													setSubjectStateFilter(
														e.target.value as
															| 'all'
															| 'active',
													)
												}
												title="Estado de las secciones a mostrar"
												className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white w-full sm:w-44"
											>
												<option value="active">
													Solo activas
												</option>
												<option value="all">
													Todas las secciones
												</option>
											</select>
										)}
										<Button
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
											size="sm"
											variant="outlined"
											placeholder={undefined}
											className="flex flex-row items-center gap-2"
											disabled={subjectList.length === 0}
											title={
												subjectList.length === 0
													? 'Crea secciones y temas para ver la vista previa'
													: 'Ver cómo se arma la evaluación'
											}
											onClick={() => setOpenAssessmentPreview(true)}
										>
											<Eye size={16} />
											Vista previa
										</Button>
										<Button
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
											size="sm"
											variant="filled"
											placeholder={undefined}
											className="flex flex-row items-center gap-2"
											disabled={courseDeleted}
											title={
												courseDeleted
													? 'Reactiva el curso para crear secciones'
													: 'Crear sección'
											}
											onClick={() => handleOpenEdit(-1)}
										>
											<Plus size={16} />
											Crear sección
										</Button>
									</div>
								</div>

								{!canReorderSubjects && (
									<div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
										<strong>Para ordenar las secciones</strong>{' '}
										selecciona el filtro{' '}
										<strong>«Todas las secciones»</strong>. Ahora
										mismo se {hiddenSubjectCount === 1 ? 'oculta' : 'ocultan'}{' '}
										{hiddenSubjectCount}{' '}
										{hiddenSubjectCount === 1
											? 'sección inactiva'
											: 'secciones inactivas'}
										, así que las flechas Subir/Bajar están
										deshabilitadas para no intercambiar con una
										sección que no se está viendo.
									</div>
								)}

								{subjectList.length > 0 ? (
									<>
										<br />
										<Typography
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										>
											{ordinalNounPlural(selectedCourse)} impartidos
										</Typography>
										<div className="flex w-dvh lg:w-full">
											<List
												className="w-full overflow-x-auto whitespace-nowrap"
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											>
												{visibleSubjects.map((subject, index) => {
													const subjectDays = subject.subject_days
														? subject.subject_days
														: [];
													return (
														<ListItem
															className={`flex justify-between ${
																subject.status ? '' : 'bg-gray-400'
															}`}
															key={subject.id ?? `subject-${index}`}
															placeholder={undefined}
															onPointerEnterCapture={undefined}
															onPointerLeaveCapture={undefined}
														>
															<div className="flex flex-row justify-between w-80">
																<div className="relative flex w-40 group">
																	<Typography
																		placeholder={undefined}
																		onPointerEnterCapture={undefined}
																		onPointerLeaveCapture={undefined}
																		className="truncate cursor-pointer"
																	>
																		{subject.name.length > 15
																			? subject.name.substring(
																					0,
																					15,
																				) + '...'
																			: subject.name}
																	</Typography>
																	{subject.name.length > 15 && (
																		<div className="absolute z-50 hidden group-hover:block bg-gray-800 text-white text-sm px-3 py-2 rounded-md shadow-lg -top-8 left-0 w-max max-w-xs whitespace-normal">
																			{subject.name}
																		</div>
																	)}
																</div>
																{course.courseSelected?.course_type
																	.id != 2 && (
																	<Typography
																		placeholder={undefined}
																		onPointerEnterCapture={undefined}
																		onPointerLeaveCapture={undefined}
																	>
																		horas: ({subject.hours})
																	</Typography>
																)}

																{!subject.status && (
																	<Typography
																		placeholder={undefined}
																		color="red"
																		onPointerEnterCapture={undefined}
																		onPointerLeaveCapture={undefined}
																	>
																		Inactivo
																	</Typography>
																)}
															</div>

															<div className="flex w-max gap-3">
																{ordinals.map((ordinal) => {
																	let check = false;
																	check = subjectDays.some(
																		(sd) =>
																			sd.day === ordinal.id + 1 &&
																			sd.status,
																	);
																	const labelView =
																		course.courseSelected?.course_type
																			.id != 2 || check;
																	return (
																		<div
																			className="flex flex-col gap-1"
																			key={`ordinal-${ordinal.id}`}
																		>
																			{labelView && (
																				<label>{ordinal.name}</label>
																			)}

																			{course.courseSelected
																				?.course_type.id != 2 && (
																				<>
																					<Switch
																						className="h-full w-full checked:bg-[#134475]"
																						containerProps={{
																							className: 'w-11 h-6',
																						}}
																						circleProps={{
																							className:
																								'before:hidden left-0.5 border-none',
																						}}
																						defaultChecked={check}
																						disabled={
																							courseDeleted ||
																							!subject.status
																						}
																						onChange={(event) => {
																							handleChangeStatusDay(
																								event,
																								ordinal,
																								subject.id,
																							);
																						}}
																						crossOrigin={undefined}
																						onPointerEnterCapture={
																							undefined
																						}
																						onPointerLeaveCapture={
																							undefined
																						}
																					/>
																				</>
																			)}
																		</div>
																	);
																})}
															</div>
															<ButtonGroup
																size="sm"
																placeholder={undefined}
																onPointerEnterCapture={undefined}
																onPointerLeaveCapture={undefined}
															>
																<Button
																	onPointerEnterCapture={undefined}
																	onPointerLeaveCapture={undefined}
																	placeholder={undefined}
																	title={
																		canReorderSubjects
																			? 'Subir sección'
																			: 'Cambia el filtro a «Todas las secciones» para reordenar'
																	}
																	disabled={
																		courseDeleted ||
																		!canReorderSubjects ||
																		subject.order <= 1
																	}
																	onClick={() =>
																		handleSwitchSubject(
																			subject,
																			index,
																			'up',
																		)
																	}
																>
																	<ArrowUp size={12} />
																</Button>

																<Button
																	onPointerEnterCapture={undefined}
																	onPointerLeaveCapture={undefined}
																	placeholder={undefined}
																	disabled={courseDeleted}
																	onClick={() =>
																		handleOpenEdit(subject.id)
																	}
																>
																	<Pencil size={12} />
																</Button>
																<Button
																	onPointerEnterCapture={undefined}
																	onPointerLeaveCapture={undefined}
																	placeholder={undefined}
																	title={
																		canReorderSubjects
																			? 'Bajar sección'
																			: 'Cambia el filtro a «Todas las secciones» para reordenar'
																	}
																	disabled={
																		courseDeleted ||
																		!canReorderSubjects ||
																		(maxOrderSubject
																			? maxOrderSubject <=
																				subject.order
																			: true)
																	}
																	onClick={() =>
																		handleSwitchSubject(
																			subject,
																			index,
																			'down',
																		)
																	}
																>
																	<ArrowDown size={12} />
																</Button>
															</ButtonGroup>
														</ListItem>
													);
												})}
											</List>
										</div>
									</>
								) : (
									<div className="pt-5">
										<Typography
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
											variant="h6"
											className="text-center"
										>
											Sin secciones creadas
										</Typography>
									</div>
								)}
							</CardBody>
						</Card>
					</div>
				</div>
				{openNewSubject && (
					<ModalFormSubject
						subjectSelected={subject.subjectSelected}
						openNewSubject={openNewSubject}
						handleOpen={handleOpenEdit}
						maxOrderSubject={maxOrderSubject}
						maxOrderLessonSelected={maxOrderLessonSelected}
						courseType={course.courseSelected.course_type.id}
						ordinals={ordinals}
						ordinalNoun={ordinalNoun(selectedCourse)}
					/>
				)}
				<CourseAssessmentPreviewModal
					open={openAssessmentPreview}
					onClose={() => setOpenAssessmentPreview(false)}
					course={selectedCourse}
				/>
			</>
		);
	} else {
		navigate('/dashboard/courses');
	}
};

export default CourseDetail;
