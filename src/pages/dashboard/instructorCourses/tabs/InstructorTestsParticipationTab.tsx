import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	Card,
	CardBody,
	Chip,
	Collapse,
	IconButton,
	Typography,
} from '@material-tailwind/react';
import { ChevronDown, ChevronRight, Eye } from 'lucide-react';
import { axiosGetDefault } from '../../../../services/axios';
import {
	courseIdOfGrouped,
	ScheduleGroupedItem,
	TestParticipationItem,
} from '../../../../features/instructorSlice';
import { course, test } from '../../../../types/utilities';
import { buildCourseCatalog, courseTitle, pilotName } from './instructorShared';

type Props = {
	instructor_id: number;
	tests: TestParticipationItem[];
	schedules: ScheduleGroupedItem[];
	courses: course[];
};

const courseIdOfAttempt = (item: TestParticipationItem): number | null =>
	item.course_student?.course_id ?? item.test?.course_id ?? null;

const InstructorTestsParticipationTab = ({ tests, schedules, courses }: Props) => {
	const navigate = useNavigate();
	const [expandedId, setExpandedId] = useState<string | null>(null);
	const [defsByCourse, setDefsByCourse] = useState<Record<number, test[]>>({});
	const [loadingDefs, setLoadingDefs] = useState(true);
	const [defsError, setDefsError] = useState<string | null>(null);

	const catalog = useMemo(() => buildCourseCatalog(courses), [courses]);

	// course_student_id -> course_id, por si el intento no trae course_id.
	const courseIdByStudent = useMemo(() => {
		const map = new Map<number, number>();
		(schedules ?? []).forEach((item) => {
			const id = courseIdOfGrouped(item);
			const csId = item.course_student_id;
			if (id != null && csId != null) map.set(csId, id);
		});
		return map;
	}, [schedules]);

	// Respaldo de nombre/código desde el schedule agrupado (el catálogo global
	// puede no estar cargado en esta pantalla).
	const courseFallback = useMemo(() => {
		const map = new Map<number, Pick<course, 'name' | 'code'>>();
		(schedules ?? []).forEach((s) => {
			const id = courseIdOfGrouped(s);
			if (id == null || map.has(id)) return;
			const name = s.course_name ?? s.course?.name;
			const code = s.course_code ?? s.course?.code;
			if (name || code) map.set(id, { name: name ?? '', code: code ?? '' });
		});
		return map;
	}, [schedules]);

	// Cursos donde el instructor tiene horario (fuente A) + cursos presentes en
	// intentos (respaldo) para no perder nada.
	const courseIds = useMemo(() => {
		const resolve = (item: TestParticipationItem): number | null =>
			courseIdOfAttempt(item) ??
			courseIdByStudent.get(item.course_student?.id ?? -1) ??
			null;
		const ids = new Set<number>();
		(schedules ?? []).forEach((s) => {
			const id = courseIdOfGrouped(s);
			if (id != null) ids.add(id);
		});
		(tests ?? []).forEach((t) => {
			const id = resolve(t);
			if (id != null) ids.add(id);
		});
		return [...ids].sort((a, b) => a - b);
	}, [schedules, tests, courseIdByStudent]);

	const resolveCourseId = (item: TestParticipationItem): number | null =>
		courseIdOfAttempt(item) ??
		courseIdByStudent.get(item.course_student?.id ?? -1) ??
		null;

	const courseIdsKey = courseIds.join(',');

	useEffect(() => {
		let cancelled = false;
		const load = async () => {
			if (courseIds.length === 0) {
				setDefsByCourse({});
				setLoadingDefs(false);
				return;
			}
			setLoadingDefs(true);
			setDefsError(null);
			try {
				const entries = await Promise.all(
					courseIds.map(async (courseId) => {
						const { resp, status } = await axiosGetDefault(
							`api/test/tests/${courseId}`,
						);
						if (status < 200 || status >= 400) {
							throw new Error('Error al cargar exámenes');
						}
						const list = Array.isArray(resp) ? resp : (resp?.data ?? []);
						return [courseId, list as test[]] as const;
					}),
				);
				if (cancelled) return;
				const map: Record<number, test[]> = {};
				entries.forEach(([id, list]) => {
					map[id] = list;
				});
				setDefsByCourse(map);
			} catch (e: any) {
				if (!cancelled) {
					setDefsError(
						typeof e?.message === 'string'
							? e.message
							: 'Error al cargar exámenes',
					);
				}
			} finally {
				if (!cancelled) setLoadingDefs(false);
			}
		};
		load();
		return () => {
			cancelled = true;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [courseIdsKey]);

	const attemptsByCourse = useMemo(() => {
		const resolve = (item: TestParticipationItem): number | null =>
			courseIdOfAttempt(item) ??
			courseIdByStudent.get(item.course_student?.id ?? -1) ??
			null;
		const map = new Map<number, TestParticipationItem[]>();
		(tests ?? []).forEach((item) => {
			const courseId = resolve(item);
			if (courseId == null) return;
			const list = map.get(courseId) ?? [];
			list.push(item);
			map.set(courseId, list);
		});
		return map;
	}, [tests, courseIdByStudent]);

	const summaryOf = (item: TestParticipationItem) => {
		const questions = item.course_student_test_questions ?? [];
		const total = questions.length;
		const answered = questions.filter((q) => q.Answered).length;
		const correct = questions.filter(
			(q) => (q.course_student_test_answer?.score ?? 0) > 0,
		).length;
		return { total, answered, correct };
	};

	const hasAnything = courseIds.length > 0 || (tests ?? []).length > 0;

	if (!hasAnything && !loadingDefs) {
		return (
			<Typography
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
				className="py-8 text-center text-blue-gray-500"
			>
				No hay exámenes
			</Typography>
		);
	}

	return (
		<Card
			placeholder={undefined}
			onPointerEnterCapture={undefined}
			onPointerLeaveCapture={undefined}
		>
			<CardBody
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
				className="flex flex-col gap-4"
			>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<Typography
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
						className="text-sm text-blue-gray-500"
					>
						{courseIds.length} curso(s) · {(tests ?? []).length} intento(s)
					</Typography>
					{loadingDefs && (
						<Typography
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
							className="text-xs text-blue-gray-400"
						>
							Cargando exámenes…
						</Typography>
					)}
				</div>

				{defsError && (
					<Typography
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
						className="text-sm text-red-500"
					>
						{defsError}
					</Typography>
				)}

				{courseIds.map((courseId) => {
					const defs = defsByCourse[courseId] ?? [];
					const attempts = attemptsByCourse.get(courseId) ?? [];
					const defIds = new Set(defs.map((d) => d.id));
					const orphanAttempts = attempts.filter(
						(a) => a.test?.id == null || !defIds.has(a.test.id),
					);
					const courseName = courseTitle(courseId, catalog, courseFallback.get(courseId));

					return (
						<div
							key={courseId}
							className="rounded-lg border border-blue-gray-100 overflow-hidden"
						>
							<div className="bg-blue-gray-50 px-4 py-3">
								<Typography
									variant="h6"
									color="blue-gray"
									className="text-sm"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{courseName}
								</Typography>
								<Typography
									variant="small"
									color="gray"
									className="text-xs"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{defs.length} examen(es) configurado(s) · {attempts.length}{' '}
									intento(s)
								</Typography>
							</div>

							<div className="flex flex-col gap-3 p-4">
								{!loadingDefs && defs.length === 0 && attempts.length === 0 && (
									<Typography
										variant="small"
										color="gray"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										No hay exámenes configurados para este curso.
									</Typography>
								)}

								{defs.map((def) => {
									const defAttempts = attempts.filter(
										(a) => a.test?.id === def.id,
									);
									return (
										<div
											key={def.id}
											className="rounded-lg border border-blue-gray-100"
										>
											<div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
												<div className="flex flex-wrap items-center gap-2">
													<span className="font-semibold text-blue-gray-900 text-sm">
														{def.code || `Examen #${def.id}`}
													</span>
													<Chip
														size="sm"
														variant="ghost"
														color={def.status ? 'green' : 'gray'}
														value={def.status ? 'Activo' : 'Inactivo'}
													/>
												</div>
												<div className="flex flex-wrap items-center gap-3 text-xs text-blue-gray-500">
													<span>Nota mín.: {def.min_score}</span>
													<span>Duración: {def.duration} min</span>
													<span>{defAttempts.length} intento(s)</span>
												</div>
											</div>

											{defAttempts.length === 0 ? (
												<div className="border-t border-blue-gray-50 px-4 py-2">
													<Typography
														variant="small"
														color="gray"
														className="text-xs"
														placeholder={undefined}
														onPointerEnterCapture={undefined}
														onPointerLeaveCapture={undefined}
													>
														Sin intentos registrados.
													</Typography>
												</div>
											) : (
												<ul className="divide-y divide-blue-gray-50 border-t border-blue-gray-50">
													{defAttempts.map((item, index) => {
														const key =
															item.course_student_test_id ??
															item.id ??
															`${def.id}-${index}`;
														const open = expandedId === String(key);
														const { total, answered, correct } =
															summaryOf(item);
														const canReview =
															item.id != null &&
															item.test?.id != null &&
															resolveCourseId(item) != null &&
															item.course_student?.id != null &&
															item.course_student?.student?.user?.id !=
																null;
														const approved =
															item.approve ??
															(item.score != null &&
																item.score >= (def.min_score ?? 0));

														return (
															<li key={key}>
																<div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
																	<div className="flex flex-wrap items-center gap-3">
																		<IconButton
																			placeholder={undefined}
																			onPointerEnterCapture={undefined}
																			onPointerLeaveCapture={undefined}
																			variant="text"
																			size="sm"
																			onClick={() =>
																				setExpandedId(
																					open ? null : String(key),
																				)
																			}
																		>
																			{open ? (
																				<ChevronDown className="h-4 w-4" />
																			) : (
																				<ChevronRight className="h-4 w-4" />
																			)}
																		</IconButton>
																		<span className="text-sm font-medium text-blue-gray-900">
																			{pilotName(item) || 'Piloto'}
																		</span>
																		<span className="text-xs text-blue-gray-500">
																			{item.code ?? item.date ?? ''}
																		</span>
																	</div>

																	<div className="flex flex-wrap items-center gap-3 text-xs text-blue-gray-500">
																		<span>
																			{answered}/{total} respondidas
																		</span>
																		<span>{correct} correctas</span>
																		{item.score != null ? (
																			<span>Puntaje: {item.score}</span>
																		) : null}
																		{item.finished ? (
																			<Chip
																				size="sm"
																				variant="ghost"
																				color={approved ? 'green' : 'red'}
																				value={
																					approved
																						? 'Aprobado'
																						: 'Reprobado'
																				}
																			/>
																		) : (
																			<span className="text-amber-700">
																				En progreso
																			</span>
																		)}
																		{canReview ? (
																			<IconButton
																				placeholder={undefined}
																				onPointerEnterCapture={
																					undefined
																				}
																				onPointerLeaveCapture={
																					undefined
																				}
																				variant="text"
																				size="sm"
																				onClick={() =>
																					navigate(
																						`../review_test/${item.id}/${item.test!.id}/${resolveCourseId(item)}/${item.course_student!.id}/${item.course_student!.student!.user!.id}`,
																					)
																				}
																			>
																				<Eye className="h-4 w-4" />
																			</IconButton>
																		) : null}
																	</div>
																</div>

																<Collapse open={open}>
																	<ul className="divide-y divide-blue-gray-50 border-t border-blue-gray-50 bg-blue-gray-50/30">
																		{(item.course_student_test_questions ??
																			[]
																		).map((question, qIndex) => {
																			const answer =
																				question.course_student_test_answer;
																			const isCorrect =
																				(answer?.score ?? 0) > 0;
																			return (
																				<li
																					key={question.id ?? qIndex}
																					className="flex flex-wrap items-start justify-between gap-2 px-4 py-2 text-sm"
																				>
																					<span className="text-blue-gray-700">
																						<span className="text-blue-gray-500">
																							{question.question
																								?.question_type?.name ??
																								''}
																							{question.question
																								?.question_type?.name
																								? ' · '
																								: ''}
																						</span>
																						{question.question?.header ??
																							''}
																						{answer?.resp ? (
																							<span className="ml-2 text-blue-gray-500">
																								→ {answer.resp}
																							</span>
																						) : null}
																					</span>
																					<span
																						className={
																							isCorrect
																								? 'text-xs text-green-600'
																								: 'text-xs text-red-500'
																						}
																					>
																						{answer == null
																							? 'Sin responder'
																							: isCorrect
																								? 'Correcta'
																								: 'Incorrecta'}
																					</span>
																				</li>
																			);
																		})}
																		{(item.course_student_test_questions ?? [])
																			.length === 0 && (
																			<li className="px-4 py-2 text-xs text-blue-gray-400">
																				Sin detalle de preguntas.
																			</li>
																		)}
																	</ul>
																</Collapse>
															</li>
														);
													})}
												</ul>
											)}
										</div>
									);
								})}

								{orphanAttempts.length > 0 && (
									<div className="rounded-lg border border-amber-100">
										<div className="px-4 py-2 bg-amber-50">
											<Typography
												variant="small"
												className="text-xs font-semibold text-amber-800"
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											>
												Intentos sin examen asociado en la lista
											</Typography>
										</div>
										<ul className="divide-y divide-blue-gray-50">
											{orphanAttempts.map((item, index) => {
												const key =
													item.course_student_test_id ??
													item.id ??
													`orphan-${index}`;
												const { answered, total, correct } = summaryOf(item);
												return (
													<li
														key={key}
														className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-blue-gray-600"
													>
														<span>
															{pilotName(item) || 'Piloto'} ·{' '}
															{item.test?.code ?? 'Examen'}
														</span>
														<span>
															{answered}/{total} respondidas · {correct} correctas
															{item.score != null ? ` · Puntaje: ${item.score}` : ''}
														</span>
													</li>
												);
											})}
										</ul>
									</div>
								)}
							</div>
						</div>
					);
				})}

				{!loadingDefs && courseIds.length === 0 && (tests ?? []).length > 0 && (
					<Typography
						variant="small"
						color="gray"
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Hay intentos, pero no se pudo asociarlos a un curso del horario.
					</Typography>
				)}
			</CardBody>
		</Card>
	);
};

export default InstructorTestsParticipationTab;



