import {
	Button,
	Card,
	CardBody,
	Collapse,
	Typography,
} from '@material-tailwind/react';
import { useState, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTheme } from '../../../hooks/useTheme';
import { AppDispatch, RootState } from '../../../store';
import {
	fetchEmailHistory,
	deleteEmailHistory,
} from '../../../features/emailSlice';
import { fetchUsers } from '../../../features/userSlice';
import { emailHistory } from '../../../types/utilities';
import {
	Mail,
	ChevronDown,
	ChevronUp,
	Trash2,
	Loader,
	AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

/** `'all'` solo tiene efecto para administradores (`is_superuser`). */
type SenderFilter = 'all' | number;

const EmailHistoryPanel = () => {
	const { theme } = useTheme();
	const dispatch = useDispatch<AppDispatch>();
	const { emailList, status, error } = useSelector(
		(state: RootState) => state.emailHistory,
	);
	const { userLogged, usersList } = useSelector(
		(state: RootState) => state.users,
	);
	const [open, setOpen] = useState(false);
	// El backend devuelve el historial de todos solo si el solicitante es
	// administrador; para el resto la API fuerza su propio `user_id`.
	const isAdmin = userLogged?.is_superuser === true;
	const ownUserId = userLogged?.id ?? undefined;
	const [senderFilter, setSenderFilter] = useState<SenderFilter>('all');

	// Los usuarios del sistema se usan para dos cosas: opciones del filtro y
	// resolver el nombre del destinatario por email en filas históricas
	// (`nombre_destinatario` puede venir null). Mismo patrón que `usersTable.tsx`.
	useEffect(() => {
		if (open) dispatch(fetchUsers({ pageSize: -1 }));
	}, [open, dispatch]);

	useEffect(() => {
		if (!open) return;
		const query: { user_id?: number } = {};
		if (!isAdmin) {
			if (ownUserId !== undefined) query.user_id = ownUserId;
		} else if (senderFilter !== 'all') {
			query.user_id = senderFilter;
		}
		dispatch(fetchEmailHistory(query));
	}, [open, isAdmin, senderFilter, dispatch, ownUserId]);

	const sortedUsers = useMemo(
		() =>
			[...(usersList ?? [])].sort((a, b) =>
				`${a.name ?? ''} ${a.last_name ?? ''}`.localeCompare(
					`${b.name ?? ''} ${b.last_name ?? ''}`,
					'es',
				),
			),
		[usersList],
	);

	// Dirección de destino → "Nombre Apellido" (solo para filas antiguas sin
	// `nombre_destinatario`, o envíos a mano a un correo que sí es de un usuario).
	const recipientNamesByEmail = useMemo(() => {
		const map = new Map<string, string>();
		(usersList ?? []).forEach((U) => {
			const email = U.email?.trim().toLowerCase();
			if (!email) return;
			const fullName = `${U.name ?? ''} ${U.last_name ?? ''}`.trim();
			if (fullName) map.set(email, fullName);
		});
		return map;
	}, [usersList]);

	/**
	 * Nombre a mostrar para el destinatario, en orden de preferencia:
	 * 1. `nombre_destinatario` (guardado al enviar a un participante).
	 * 2. Match por email contra los usuarios del sistema (compatibilidad).
	 * 3. `undefined` → se pinta la dirección en gris/itálica.
	 */
	const recipientNameOf = (email: emailHistory): string | undefined => {
		const saved =
			typeof email.nombre_destinatario === 'string'
				? email.nombre_destinatario.trim()
				: '';
		if (saved) return saved;
		return recipientNamesByEmail.get((email.email ?? '').trim().toLowerCase());
	};

	const senderNameOf = (email: emailHistory): string => {
		// La respuesta del POST no incluye `user`; para la fila recién creada se
		// resuelve con el usuario logueado (el remitente se conoce en el cliente).
		const sender =
			email.user ??
			(email.user_id === userLogged?.id ? userLogged : undefined);
		const fullName = `${sender?.name ?? ''} ${
			sender?.last_name ?? ''
		}`.trim();
		return fullName || '-';
	};

	const handleDelete = (id: number) => {
		toast(
			(t) => (
				<div className="flex flex-col gap-2">
					<Typography
						variant="small"
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						¿Eliminar este registro de correo?
					</Typography>
					<div className="flex gap-2 justify-end">
						<Button
							size="sm"
							color="red"
							onClick={() => {
								dispatch(deleteEmailHistory(id));
								toast.dismiss(t.id);
								toast.success('Registro eliminado');
							}}
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							Sí
						</Button>
						<Button
							size="sm"
							variant="outlined"
							onClick={() => toast.dismiss(t.id)}
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							No
						</Button>
					</div>
				</div>
			),
			{ duration: 5000 },
		);
	};

	const selectedSenderMissing =
		isAdmin &&
		senderFilter !== 'all' &&
		!sortedUsers.some((U) => U.id === senderFilter);
	const showSenderColumn = isAdmin && senderFilter === 'all';
	const filteredByUser = senderFilter !== 'all';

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
			>
				<Button
					fullWidth
					color="blue"
					variant="outlined"
					onClick={() => setOpen(!open)}
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
					className="flex items-center justify-center gap-2"
				>
					<Mail className="w-4 h-4" />
					Historial de Correos
					{open ? (
						<ChevronUp className="w-4 h-4" />
					) : (
						<ChevronDown className="w-4 h-4" />
					)}
				</Button>

				<Collapse open={open}>
					<div className="mt-4">
						<div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
							{isAdmin && (
								<div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
									<label
										htmlFor="email-history-sender"
										className="text-sm text-slate-600"
									>
										Usuario
									</label>
									<select
										id="email-history-sender"
										value={
											senderFilter === 'all'
												? 'all'
												: String(senderFilter)
										}
										onChange={(e) =>
											setSenderFilter(
												e.target.value === 'all'
													? 'all'
													: Number(e.target.value),
											)
										}
										title="Filtra el historial por el usuario que envió el correo"
										className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white w-full sm:w-72"
									>
										<option value="all">
											Todos los usuarios
										</option>
										{selectedSenderMissing && (
											<option value={String(senderFilter)}>
												Usuario #{senderFilter}
											</option>
										)}
										{sortedUsers.map((U) => (
											<option
												key={U.id}
												value={String(U.id)}
											>
												{`${U.name ?? ''} ${U.last_name ?? ''}`.trim() ||
													`Usuario #${U.id}`}
												{U.email ? ` (${U.email})` : ''}
											</option>
										))}
									</select>
								</div>
							)}
							{status === 'succeeded' && (
								<Typography
									variant="small"
									className="text-slate-500 sm:ml-auto"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{emailList.length === 1
										? '1 registro'
										: `${emailList.length} registros`}
									{isAdmin && !filteredByUser
										? ' de todos los usuarios'
										: ''}
								</Typography>
							)}
						</div>

						{status === 'loading' && (
							<div className="flex justify-center py-4">
								<Loader className="w-6 h-6 animate-spin" />
							</div>
						)}

						{status === 'failed' && (
							<div className="flex items-center gap-2 justify-center py-4">
								<AlertCircle className="w-5 h-5 text-red-500" />
								<Typography
									variant="small"
									color="red"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{error || 'Error al cargar historial'}
								</Typography>
							</div>
						)}

						{status === 'succeeded' && emailList.length === 0 && (
							<Typography
								variant="h6"
								color="gray"
								className="text-center"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								{isAdmin && filteredByUser
									? 'Este usuario no tiene registros de correos'
									: 'No hay registros de correos'}
							</Typography>
						)}

						{status === 'succeeded' && emailList.length > 0 && (
							<div className="overflow-x-auto">
								<table className="w-full text-sm">
									<thead>
										<tr
											className={`border-b ${theme === 'dark' ? 'border-gray-600' : 'border-gray-300'}`}
										>
											<th className="text-center py-2 px-2 font-medium">
												Email
											</th>
											<th className="text-center py-2 px-2 font-medium">
												Fecha
											</th>
											<th className="text-center py-2 px-2 font-medium">
												Destinatario
											</th>
											{showSenderColumn && (
												<th className="text-center py-2 px-2 font-medium">
													Enviado por
												</th>
											)}
											<th className="text-center py-2 px-2 font-medium">
												Módulo
											</th>
											<th className="text-center py-2 px-2 font-medium">
												Descripción
											</th>
											<th className="text-center py-2 px-2 font-medium">
												Acción
											</th>
										</tr>
									</thead>
									<tbody>
										{emailList.map((email) => {
											const recipientName =
												recipientNameOf(email);
											return (
												<tr
													key={email.id}
													className={`border-b ${theme === 'dark' ? 'border-gray-700 hover:bg-gray-800' : 'border-gray-200 hover:bg-gray-50'}`}
												>
													<td className="py-2 px-2">
														{email.email}
													</td>
													<td className="py-2 px-2">
														{email.fecha
															? new Date(
																	email.fecha,
																).toLocaleDateString()
															: '-'}
													</td>
													<td
														className="py-2 px-2"
														title={email.email}
													>
														{recipientName ?? (
															<span
																className="italic text-gray-500"
																title="El destinatario no es un usuario del sistema: se muestra su dirección"
															>
																{email.email ||
																	'-'}
															</span>
														)}
													</td>
													{showSenderColumn && (
														<td className="py-2 px-2">
															{senderNameOf(email)}
														</td>
													)}
													<td className="py-2 px-2">
														{email.modulo}
													</td>
													<td
														className="py-2 px-2 max-w-xs truncate"
														title={email.descripcion}
													>
														{email.descripcion}
													</td>
													<td className="py-2 px-2 text-center">
														<Button
															size="sm"
															color="red"
															variant="text"
															onClick={() =>
																handleDelete(
																	email.id,
																)
															}
															placeholder={undefined}
															onPointerEnterCapture={
																undefined
															}
															onPointerLeaveCapture={
																undefined
															}
														>
															<Trash2 className="w-4 h-4" />
														</Button>
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						)}
					</div>
				</Collapse>
			</CardBody>
		</Card>
	);
};

export default EmailHistoryPanel;
