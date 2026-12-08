import { useCallback, useEffect, useMemo, useState } from 'react';
import {
	Button,
	Dialog,
	DialogBody,
	DialogFooter,
	DialogHeader,
	Switch,
	Typography,
} from '@material-tailwind/react';
import { useDispatch, useSelector } from 'react-redux';
import moment from 'moment';
import {
	Activity,
	AlertCircle,
	ArrowLeft,
	Loader,
	RefreshCw,
	User,
	X,
} from 'lucide-react';
import { AppDispatch, RootState } from '../../../../store';
import {
	clearMonitoringAttempt,
	clearTestMonitoring,
	fetchMonitoringAttempt,
	fetchMonitoringAttempts,
	fetchReportTests,
} from '../../../../features/testReportSlice';
import { testMonitoringAttempt } from '../../../../types/utilities';
import ReportQuestionCard from './ReportQuestionCard';

/**
 * Diálogo de supervisión en tiempo real (solo administrador).
 *
 * Flujo:
 *  1. `GET /api/test/reports/tests` arma el selector de exámenes.
 *  2. Cada 5 s se pollean los intentos con
 *     `GET .../:test_id/monitoring/attempts?active_only=true`.
 *  3. Al abrir un intento se pollea su detalle
 *     (`GET .../:test_id/monitoring/attempts/:cst_id`) para ver qué respondió.
 *
 * Es solo lectura: no escribe nada. Antes de que el intento finalice, el
 * puntaje/veredicto por pregunta es preliminar (se califica al cerrar).
 */
const POLL_MS = 5000;

const formatDateTime = (value?: string | null) =>
	value && moment(value).isValid()
		? moment(value).format('DD/MM/YYYY HH:mm')
		: '—';

const studentName = (attempt: testMonitoringAttempt | null) => {
	const user = attempt?.student?.user;
	if (!user) return 'Sin alumno';
	return `${user.name} ${user.last_name}`.trim();
};

const ProgressBar = ({
	percent,
	tone = 'blue',
}: {
	percent: number;
	tone?: 'blue' | 'green' | 'amber';
}) => {
	const safe = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
	const color =
		tone === 'green'
			? 'bg-green-500'
			: tone === 'amber'
				? 'bg-amber-500'
				: 'bg-blue-500';
	return (
		<div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
			<div
				className={`h-full rounded-full transition-all ${color}`}
				style={{ width: `${safe}%` }}
			/>
		</div>
	);
};

const TestMonitoringDialog = ({
	open,
	onClose,
}: {
	open: boolean;
	onClose: () => void;
}) => {
	const dispatch = useDispatch<AppDispatch>();
	const {
		testList,
		status: testListStatus,
		monitoring,
		monitoringAttempt,
		monitoringStatus,
		monitoringAttemptStatus,
		monitoringError,
	} = useSelector((state: RootState) => state.testReports);

	const [selectedTestId, setSelectedTestId] = useState<number | null>(null);
	const [activeOnly, setActiveOnly] = useState(true);
	const [selectedAttempt, setSelectedAttempt] =
		useState<testMonitoringAttempt | null>(null);
	const [onlyAnswered, setOnlyAnswered] = useState(false);

	// Catálogo de exámenes para el selector. Al abrir se limpia el monitoreo
	// anterior para no mostrar intentos de la sesión previa.
	useEffect(() => {
		if (!open) return;
		dispatch(clearTestMonitoring());
		dispatch(fetchReportTests({}));
	}, [open, dispatch]);

	// Al cerrar se limpia todo para no reutilizar los datos del examen anterior.
	useEffect(() => {
		if (open) return;
		setSelectedTestId(null);
		setSelectedAttempt(null);
		setOnlyAnswered(false);
		dispatch(clearTestMonitoring());
	}, [open, dispatch]);

	// Solo exámenes activos: un examen inactivo no admite intentos nuevos y no
	// es lo que se supervisa en vivo (el histórico vive en Reportes).
	const activeTests = useMemo(
		() => testList.filter((t) => t.status === true),
		[testList],
	);

	// Selección inicial: el examen activo con más intentos.
	useEffect(() => {
		if (!open || selectedTestId !== null || activeTests.length === 0) return;
		const preferred =
			activeTests.find((t) => t.attempt_count > 0) ?? activeTests[0];
		if (preferred) setSelectedTestId(preferred.id);
	}, [open, activeTests, selectedTestId]);

	// Grilla de intentos: en "solo en curso" se piden todos (suelen ser pocos);
	// en la vista histórica se limita a los últimos 100 (orden del backend:
	// updated_at DESC) para no traer años de intentos en cada polling.
	const loadAttempts = useCallback(() => {
		if (selectedTestId === null) return;
		dispatch(
			fetchMonitoringAttempts({
				test_id: selectedTestId,
				active_only: activeOnly,
				pageSize: activeOnly ? -1 : 100,
				currentPage: 1,
			}),
		);
	}, [selectedTestId, activeOnly, dispatch]);

	// Polling de la grilla de intentos.
	useEffect(() => {
		if (!open || selectedTestId === null) return;
		loadAttempts();
		const interval = window.setInterval(loadAttempts, POLL_MS);
		return () => window.clearInterval(interval);
	}, [open, selectedTestId, loadAttempts]);

	// `finished` más fresco: el del polling del detalle si ya llegó, si no el
	// que traía la fila de la grilla al abrirla.
	const attemptFinished =
		monitoringAttempt?.finished ?? (selectedAttempt?.finished === true);

	// Progreso del detalle abierto. El detalle no trae `answered_count` ni
	// `progress_percent`, así que se derivan de sus preguntas (más frescas que
	// la fila de la grilla, que solo se refresca cada 5 s).
	const detailQuestions = monitoringAttempt?.questions ?? null;
	const answeredCount = detailQuestions
		? detailQuestions.filter((q) => q.answered).length
		: (selectedAttempt?.answered_count ?? 0);
	const totalQuestions =
		detailQuestions?.length ?? selectedAttempt?.total_questions ?? 0;
	const progressPercent =
		totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0;

	// Polling del detalle del intento abierto. Se detiene cuando el intento ya
	// finalizó: a partir de ahí nada cambia (y la nota ya es definitiva).
	useEffect(() => {
		if (!open || selectedTestId === null || !selectedAttempt) return;
		if (attemptFinished) return;
		const cstId = selectedAttempt.attempt_id;
		const load = () => {
			dispatch(
				fetchMonitoringAttempt({
					test_id: selectedTestId,
					course_student_test_id: cstId,
				}),
			);
		};
		load();
		const interval = window.setInterval(load, POLL_MS);
		return () => window.clearInterval(interval);
	}, [open, selectedTestId, selectedAttempt, attemptFinished, dispatch]);

	const orderedTests = useMemo(
		() =>
			[...activeTests].sort((a, b) => {
				if (a.attempt_count !== b.attempt_count)
					return b.attempt_count - a.attempt_count;
				return a.code.localeCompare(b.code);
			}),
		[activeTests],
	);

	const selectedTest =
		orderedTests.find((t) => t.id === selectedTestId) ?? null;
	const attempts = monitoring?.data ?? [];

	const handleSelectTest = (value: string) => {
		const parsed = parseInt(value, 10);
		setSelectedAttempt(null);
		setOnlyAnswered(false);
		dispatch(clearTestMonitoring());
		dispatch(clearMonitoringAttempt());
		setSelectedTestId(Number.isNaN(parsed) ? null : parsed);
	};

	const openAttempt = (attempt: testMonitoringAttempt) => {
		dispatch(clearMonitoringAttempt());
		setSelectedAttempt(attempt);
	};

	const closeAttempt = () => {
		dispatch(clearMonitoringAttempt());
		setSelectedAttempt(null);
	};

	const attemptsLoading =
		monitoringStatus === 'loading' && monitoring === null;
	const detailLoading =
		monitoringAttemptStatus === 'loading' && monitoringAttempt === null;

	// Se conserva el índice original de cada pregunta para que el número que
	// ve el admin coincida con el del examen aunque se filtre por respondidas.
	const visibleQuestions = (
		monitoringAttempt?.questions ?? []
	)
		.map((question, index) => ({ question, index }))
		.filter((row) => !onlyAnswered || row.question.answered);

	// La cabecera del detalle usa la foto más reciente del polling cuando
	// existe; si no, el intento que se abrió desde la grilla.
	const detailUser =
		monitoringAttempt?.student?.user ??
		selectedAttempt?.student?.user ??
		null;

	return (
		<Dialog
			open={open}
			handler={onClose}
			size="xl"
			placeholder={undefined}
			onPointerEnterCapture={undefined}
			onPointerLeaveCapture={undefined}
			className="max-w-full sm:max-w-6xl max-h-[90vh] flex flex-col"
		>
			<DialogHeader
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
				className="shrink-0"
			>
				<div className="flex items-center justify-between gap-2 w-full">
					<div className="flex items-center gap-3">
						<div className="bg-blue-50 rounded-lg p-2">
							<Activity size={18} className="text-blue-600" />
						</div>
						<div>
							<p className="text-base font-semibold text-gray-800">
								Monitoreo en vivo de exámenes
							</p>
							<p className="text-xs text-gray-500 font-normal">
								{selectedTest
									? `${selectedTest.code} · ${
											selectedTest.course?.name ?? 'Sin curso'
										}`
									: 'Selecciona un examen para supervisar'}
							</p>
						</div>
					</div>
					<div className="flex items-center gap-3">
						<span className="hidden sm:flex items-center gap-1.5 text-xs text-green-700">
							<span className="relative flex h-2 w-2">
								<span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
								<span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
							</span>
							En vivo · cada {POLL_MS / 1000} s
						</span>
						<button
							onClick={onClose}
							aria-label="Cerrar"
							className="text-gray-400 hover:text-gray-600 transition-colors"
						>
							<X size={18} />
						</button>
					</div>
				</div>
			</DialogHeader>

			<DialogBody
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
				className="flex-1 min-h-0 overflow-y-auto"
			>
				{selectedAttempt ? (
					// ---------- Detalle de un intento ----------
					<div className="flex flex-col gap-3">
						<Button
							size="sm"
							color="blue"
							variant="outlined"
							className="self-start flex items-center gap-2"
							onClick={closeAttempt}
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							<ArrowLeft size={14} /> Volver a los intentos
						</Button>

						<div className="border border-gray-100 rounded-xl p-4 flex flex-col gap-3">
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div className="flex flex-col gap-1">
									<div className="flex items-center gap-2">
										<User size={15} className="text-gray-400" />
										<p className="text-sm font-semibold text-gray-800">
											{detailUser
												? `${detailUser.name} ${detailUser.last_name}`.trim()
												: studentName(selectedAttempt)}
										</p>
									</div>
									<p className="text-xs text-gray-500">
										Intento {selectedAttempt.attempt_code} ·
										Intento #{selectedAttempt.attempts}
									</p>
									<p className="text-xs text-gray-500">
										Inicio:{' '}
										{formatDateTime(
											selectedAttempt.started_at ??
												selectedAttempt.date,
										)}
									</p>
								</div>
								<div className="flex flex-col items-end gap-1">
									<span
										className={`text-xs px-2 py-0.5 rounded-full ${
											attemptFinished
												? 'bg-gray-100 text-gray-700'
												: 'bg-amber-50 text-amber-800'
										}`}
									>
										{attemptFinished ? 'Finalizado' : 'En curso'}
									</span>
									<span className="text-xs text-gray-500">
										{answeredCount}/{totalQuestions} respondidas
									</span>
								</div>
							</div>

							<ProgressBar
								percent={progressPercent}
								tone={attemptFinished ? 'green' : 'blue'}
							/>

							<div className="flex flex-wrap items-center justify-between gap-2">
								<label className="flex items-center gap-2 text-xs text-gray-600">
									<Switch
										id="only-answered-monitor"
										className="h-full w-full checked:bg-[#134475]"
										containerProps={{
											className: 'w-11 h-6',
										}}
										circleProps={{
											className: 'before:hidden left-0.5 border-none',
										}}
										checked={onlyAnswered}
										onChange={() =>
											setOnlyAnswered((prev) => !prev)
										}
										crossOrigin={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									/>
									Solo respondidas
								</label>
								<span className="text-xs text-gray-400">
									Actualizado{' '}
									{moment().format('HH:mm:ss')}
								</span>
							</div>
						</div>

						{!attemptFinished && (
							<div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
								<AlertCircle size={14} className="shrink-0 mt-0.5" />
								<span>
									El intento sigue en curso. Las respuestas se ven
									en tiempo real, pero el puntaje y el veredicto
									por pregunta son <strong>preliminares</strong>{' '}
									hasta que el alumno finalice el examen.
								</span>
							</div>
						)}

						{monitoringError && (
							<div className="flex items-center gap-2 text-xs text-red-600">
								<AlertCircle size={14} /> {monitoringError}
							</div>
						)}

						{detailLoading ? (
							<div className="flex justify-center py-8">
								<Loader className="w-6 h-6 animate-spin" />
							</div>
						) : visibleQuestions.length ? (
							<div className="flex flex-col gap-2">
								{visibleQuestions.map((row) => (
									<ReportQuestionCard
										key={row.question.id}
										question={row.question}
										index={row.index}
										points={row.question.points_possible}
										pointsScored={row.question.points_scored}
										result={row.question.result}
										studentResponse={
											row.question.student_response
										}
										answered={row.question.answered}
										preliminary={
											!attemptFinished &&
											row.question.answered
										}
									/>
								))}
							</div>
						) : (
							<div className="border border-gray-100 rounded-xl p-8 text-center">
								<Typography
									variant="small"
									className="text-sm text-gray-400"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{onlyAnswered
										? 'El alumno todavía no ha respondido ninguna pregunta'
										: 'Sin preguntas registradas para este intento'}
								</Typography>
							</div>
						)}
					</div>
				) : (
					// ---------- Grilla de intentos ----------
					<div className="flex flex-col gap-4">
						<div className="flex flex-wrap items-end gap-3">
							<div className="flex-1 min-w-[220px]">
								<Typography
									variant="small"
									color="gray"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									Examen
								</Typography>
								<select
									value={selectedTestId ?? ''}
									onChange={(e) => handleSelectTest(e.target.value)}
									className="w-full text-sm rounded-lg border border-gray-300 bg-white text-gray-800 px-2 py-2"
								>
									<option value="">Selecciona un examen</option>
									{orderedTests.map((t) => (
										<option key={t.id} value={t.id}>
											{t.code} · {t.course?.name ?? 'Sin curso'}
										</option>
									))}
								</select>
							</div>

							<label className="flex items-center gap-2 text-xs text-gray-600 pb-2">
								<Switch
									id="active-only-monitor"
									className="h-full w-full checked:bg-[#134475]"
									containerProps={{ className: 'w-11 h-6' }}
									circleProps={{
										className: 'before:hidden left-0.5 border-none',
									}}
									checked={activeOnly}
									onChange={() => setActiveOnly((prev) => !prev)}
									crossOrigin={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								/>
								Solo en curso
							</label>

							<Button
								size="sm"
								color="blue"
								variant="outlined"
								className="flex items-center gap-1 mb-0.5"
								onClick={loadAttempts}
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								<RefreshCw size={14} /> Refrescar
							</Button>
						</div>

						{testListStatus === 'loading' && testList.length === 0 && (
							<div className="flex justify-center py-6">
								<Loader className="w-6 h-6 animate-spin" />
							</div>
						)}

						{testListStatus !== 'loading' && activeTests.length === 0 && (
							<div className="py-8 text-center flex flex-col gap-1">
								<Typography
									variant="small"
									className="text-sm text-gray-500 font-medium"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{testList.length === 0
										? 'No hay exámenes registrados'
										: 'No hay exámenes activos'}
								</Typography>
								{testList.length > 0 && (
									<Typography
										variant="small"
										className="text-xs text-gray-400"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Activa un examen en Configuración para
										poder monitorearlo en vivo.
									</Typography>
								)}
							</div>
						)}

						{selectedTestId !== null && monitoringError && (
							<div className="flex items-center gap-2 text-xs text-red-600">
								<AlertCircle size={14} /> {monitoringError}
							</div>
						)}

						{attemptsLoading ? (
							<div className="flex justify-center py-8">
								<Loader className="w-6 h-6 animate-spin" />
							</div>
						) : selectedTestId !== null && attempts.length === 0 ? (
							<div className="border border-gray-100 rounded-xl p-8 text-center flex flex-col gap-1">
								<Typography
									variant="small"
									className="text-sm text-gray-500 font-medium"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{activeOnly
										? 'No hay intentos en curso ahora mismo'
										: 'No hay intentos registrados para este examen'}
								</Typography>
								{activeOnly && (
									<Typography
										variant="small"
										className="text-xs text-gray-400"
										placeholder={undefined}
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
									>
										Desactiva "Solo en curso" para ver los
										intentos finalizados.
									</Typography>
								)}
							</div>
						) : attempts.length > 0 ? (
							<div className="overflow-x-auto">
								<table className="w-full text-sm">
									<thead>
										<tr className="border-b border-gray-300">
											<th className="text-left py-2 px-2 font-medium">
												Alumno
											</th>
											<th className="text-left py-2 px-2 font-medium">
												Intento
											</th>
											<th className="text-left py-2 px-2 font-medium">
												Última respuesta
											</th>
											<th className="text-left py-2 px-2 font-medium min-w-[140px]">
												Progreso
											</th>
											<th className="text-center py-2 px-2 font-medium">
												Estado
											</th>
											<th className="text-center py-2 px-2 font-medium">
												Acción
											</th>
										</tr>
									</thead>
									<tbody>
										{attempts.map((attempt) => (
											<tr
												key={attempt.attempt_id}
												className="border-b border-gray-200 hover:bg-gray-50"
											>
												<td className="py-2 px-2">
													<div className="flex flex-col">
														<span className="font-medium text-gray-800">
															{studentName(attempt)}
														</span>
														<span className="text-xs text-gray-400">
															{attempt.student?.user
																?.email ?? '—'}
														</span>
													</div>
												</td>
												<td className="py-2 px-2">
													<div className="flex flex-col">
														<span>
															{attempt.attempt_code}
														</span>
														<span className="text-xs text-gray-400">
															#{attempt.attempts}
														</span>
													</div>
												</td>
												<td className="py-2 px-2 text-xs text-gray-500">
													{formatDateTime(
														attempt.last_answer_at,
													)}
												</td>
												<td className="py-2 px-2">
													<div className="flex flex-col gap-1">
														<span className="text-xs text-gray-600">
															{attempt.answered_count}/
															{attempt.total_questions}{' '}
															·{' '}
															{Math.round(
																attempt.progress_percent,
															)}
															%
														</span>
														<ProgressBar
															percent={
																attempt.progress_percent
															}
															tone={
																attempt.finished
																	? 'green'
																	: 'blue'
															}
														/>
													</div>
												</td>
												<td className="py-2 px-2 text-center">
													<span
														className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${
															attempt.finished
																? 'bg-gray-100 text-gray-700'
																: 'bg-amber-50 text-amber-800'
														}`}
													>
														{attempt.finished
															? 'Finalizado'
															: 'En curso'}
													</span>
												</td>
												<td className="py-2 px-2 text-center">
													<Button
														size="sm"
														color="blue"
														variant="text"
														className="normal-case"
														onClick={() =>
															openAttempt(attempt)
														}
														placeholder={undefined}
														onPointerEnterCapture={
															undefined
														}
														onPointerLeaveCapture={
															undefined
														}
													>
														Ver respuestas
													</Button>
												</td>
											</tr>
										))}
									</tbody>
								</table>
								{!activeOnly &&
									(monitoring?.totalItems ?? 0) >
										attempts.length && (
										<p className="text-xs text-gray-400 pt-2">
											Mostrando los {attempts.length} intentos
											más recientes de{' '}
											{monitoring?.totalItems}. El histórico
											completo está en Reportes → Exámenes.
										</p>
									)}
							</div>
						) : null}
					</div>
				)}
			</DialogBody>

			<DialogFooter
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
				className="shrink-0 border-t border-gray-100 pt-3"
			>
				<Button
					color="red"
					variant="outlined"
					size="sm"
					onClick={onClose}
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					Cerrar
				</Button>
			</DialogFooter>
		</Dialog>
	);
};

export default TestMonitoringDialog;
