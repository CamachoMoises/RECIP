import { CheckCircle } from 'lucide-react';
import { testReportQuestion } from '../../../../types/utilities';
import { resultColor, typeBadgeColor, typeLabel } from './questionTypeMeta';

/**
 * Tarjeta de una pregunta con la respuesta correcta y (opcionalmente) la
 * respuesta del alumno + veredicto. La comparten el reporte de resultados y
 * el monitoreo en vivo para que ambos pinten igual.
 */
const ReportQuestionCard = ({
	question,
	index,
	points,
	pointsScored,
	result,
	studentResponse,
	answered,
	preliminary,
}: {
	question: testReportQuestion;
	index: number;
	points?: number | null;
	pointsScored?: number | null;
	result?: string;
	studentResponse?: string;
	/** `false` agrega el badge "Sin respuesta" (monitoreo en vivo). */
	answered?: boolean;
	/** Intento sin cerrar: el puntaje/veredicto todavía puede cambiar. */
	preliminary?: boolean;
}) => {
	const badge = typeBadgeColor(question.question_type_id);
	const verdict = resultColor(result);

	return (
		<div
			style={{
				background: 'var(--color-background-primary)',
				border: '0.5px solid var(--color-border-tertiary)',
				borderRadius: 'var(--border-radius-lg)',
				overflow: 'hidden',
			}}
		>
			<div
				style={{
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'space-between',
					gap: 8,
					padding: '10px 14px',
					borderBottom: '0.5px solid var(--color-border-tertiary)',
					background: 'var(--color-background-secondary)',
				}}
			>
				<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
					<span
						style={{
							fontSize: 12,
							fontWeight: 500,
							color: 'var(--color-text-secondary)',
						}}
					>
						#{index + 1}
					</span>
					<span
						style={{
							fontSize: 11,
							padding: '2px 8px',
							borderRadius: 999,
							background: badge.bg,
							color: badge.text,
						}}
					>
						{typeLabel(question.question_type_id)}
					</span>
					{!question.status && (
						<span
							style={{
								fontSize: 11,
								padding: '2px 8px',
								borderRadius: 999,
								background: 'var(--color-background-secondary)',
								color: 'var(--color-text-secondary)',
							}}
						>
							Inactiva
						</span>
					)}
					{answered === false && (
						<span
							style={{
								fontSize: 11,
								padding: '2px 8px',
								borderRadius: 999,
								background: 'var(--color-background-secondary)',
								color: 'var(--color-text-secondary)',
							}}
						>
							Sin respuesta
						</span>
					)}
				</div>
				<div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
					{result && (
						<span
							title={
								preliminary
									? 'Preliminar: el intento aún no finaliza'
									: undefined
							}
							style={{
								fontSize: 11,
								fontWeight: 600,
								padding: '2px 8px',
								borderRadius: 999,
								background: verdict.bg,
								color: verdict.text,
							}}
						>
							{result}
							{preliminary ? ' (prelim.)' : ''}
						</span>
					)}
					<span
						style={{
							fontSize: 12,
							fontWeight: 500,
							color: 'var(--color-text-primary)',
						}}
					>
						{answered === false ? '—' : (pointsScored ?? 0)} /{' '}
						{points ?? '—'} pts
					</span>
				</div>
			</div>

			<div
				style={{
					padding: 14,
					display: 'flex',
					flexDirection: 'column',
					gap: 12,
				}}
			>
				<p
					style={{
						fontSize: 13,
						color: 'var(--color-text-primary)',
						margin: 0,
					}}
				>
					{question.header}
				</p>

				<div
					style={{
						display: 'grid',
						gridTemplateColumns:
							studentResponse !== undefined ? '1fr 1fr' : '1fr',
						gap: 10,
					}}
				>
					<div
						style={{
							borderRadius: 'var(--border-radius-md)',
							padding: '10px 12px',
							background: '#EAF3DE',
							border: '0.5px solid #C0DD97',
						}}
					>
						<p
							style={{
								fontSize: 11,
								fontWeight: 500,
								color: '#3B6D11',
								margin: '0 0 6px',
								display: 'flex',
								alignItems: 'center',
								gap: 4,
							}}
						>
							<CheckCircle size={12} /> Correcta
						</p>
						{question.correct_answers?.length ? (
							question.correct_answers.map((ca, i) => (
								<p
									key={ca.id}
									style={{
										fontSize: 12,
										color: '#27500A',
										margin: 0,
									}}
								>
									{question.correct_answers.length > 1
										? `(${i + 1}): `
										: ''}
									{ca.value}
								</p>
							))
						) : (
							<p
								style={{
									fontSize: 12,
									color: '#27500A',
									margin: 0,
								}}
							>
								—
							</p>
						)}
					</div>

					{studentResponse !== undefined && (
						<div
							style={{
								borderRadius: 'var(--border-radius-md)',
								padding: '10px 12px',
								background: verdict.bg,
								border: `0.5px solid ${verdict.border}`,
							}}
						>
							<p
								style={{
									fontSize: 11,
									fontWeight: 500,
									color: verdict.text,
									margin: '0 0 6px',
								}}
							>
								Respuesta del alumno
							</p>
							<p
								style={{
									fontSize: 12,
									color: 'var(--color-text-primary)',
									margin: 0,
									whiteSpace: 'pre-wrap',
									wordBreak: 'break-word',
								}}
							>
								{studentResponse || '—'}
							</p>
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

export default ReportQuestionCard;
