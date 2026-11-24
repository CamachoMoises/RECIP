import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../store';
import {
	disableRole,
	fetchUsers,
	updateUser,
	userInstructor,
	userStudent,
} from '../../../features/userSlice';
import {
	Button,
	Card,
	CardBody,
	Chip,
	Dialog,
	DialogBody,
	DialogFooter,
	DialogHeader,
	IconButton,
	Input,
	Menu,
	MenuHandler,
	MenuItem,
	MenuList,
	Typography,
} from '@material-tailwind/react';
import {
	Ban,
	Mail,
	MoreVertical,
	Pencil,
	Phone,
	Plane,
	Plus,
	Power,
	PowerOff,
	Presentation,
	Search,
	UserRound,
} from 'lucide-react';
import ModalFormUser from './modalFormUser';
import TestListPagination from '../test/components/TestListPagination';
import {
	breadCrumbsItems,
	user,
	userDocType,
} from '../../../types/utilities';
import PageTitle from '../../../components/PageTitle';
import ErrorPage from '../../../components/ErrorPage';
import LoadingPage from '../../../components/LoadingPage';
import { axiosGetDefault } from '../../../services/axios';
import { impersonateUser } from '../../../features/authSlice';
import toast from 'react-hot-toast';

const breadCrumbs: breadCrumbsItems[] = [
	{
		name: 'Inicio',
		href: '/dashboard',
	},
];

const UserTable = () => {
	const dispatch = useDispatch<AppDispatch>();
	const [openNewUser, setOpenNewUser] = useState(false);
	const [userSelect, setUserSelect] = useState<user | null>(null);
	const [userDocTypes, setUserDocTypes] = useState<
		userDocType[] | null
	>(null);
	const PAGE_SIZE = 20;
	const [searchTerm, setSearchTerm] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const [active, setActive] = useState(1);
	const [userToImpersonate, setUserToImpersonate] =
		useState<user | null>(null);
	const [isImpersonating, setIsImpersonating] = useState(false);
	const [pendingAction, setPendingAction] = useState<{
		kind:
			| 'activate'
			| 'deactivate'
			| 'student'
			| 'instructor'
			| 'disable-student'
			| 'disable-instructor';
		user: user;
	} | null>(null);
	const [isActionLoading, setIsActionLoading] = useState(false);
	const {
		usersList,
		usersTotalItems,
		usersTotalPages,
		usersCurrentPage,
		status,
		error,
	} = useSelector((state: RootState) => state.users);
	const auth = useSelector((state: RootState) => state.auth);
	const canImpersonate = auth.user?.is_superuser === true;

	const isSearching = debouncedSearch.trim() !== '';
	const query = debouncedSearch.trim().toLowerCase();

	const filteredUsers = isSearching
		? usersList?.filter(
				(u) =>
					`${u.name} ${u.last_name}`
						.toLowerCase()
						.includes(query) ||
					u.email.toLowerCase().includes(query) ||
					u.rank?.toLowerCase().includes(query) ||
					u.phone?.toLowerCase().includes(query) ||
					`${u.user_doc_type?.symbol}-${u.doc_number}`
						.toLowerCase()
						.includes(query),
			)
		: usersList;

	const loadUsers = (page = 1, searching = isSearching) => {
		if (searching) {
			dispatch(fetchUsers({ pageSize: -1 }));
			return;
		}
		dispatch(fetchUsers({ currentPage: page, pageSize: PAGE_SIZE }));
	};

	useEffect(() => {
		const t = setTimeout(() => setDebouncedSearch(searchTerm), 350);
		return () => clearTimeout(t);
	}, [searchTerm]);

	useEffect(() => {
		const searching = debouncedSearch.trim() !== '';
		setActive(1);
		loadUsers(1, searching);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [debouncedSearch, dispatch]);

	useEffect(() => {
		if (!isSearching) setActive(usersCurrentPage || 1);
	}, [isSearching, usersCurrentPage]);

	const handleOpen = async (user: user | null = null) => {
		try {
			const { resp, status } = await axiosGetDefault(
				'api/users/userDocType',
			);
			if (status > 199 && status < 400) {
				setUserDocTypes(resp);
				setUserSelect(user);
				setOpenNewUser(!openNewUser);
			} else {
				toast.error('Ocurrió un error al consultar el servidor');
			}
		} catch (err) {
			toast.error('Error al cargar tipos de documento');
			console.error(err);
		}
	};

	const runPendingAction = async () => {
		if (!pendingAction) return;
		const targetId = pendingAction.user.id;
		if (targetId == null) return;
		setIsActionLoading(true);
		const { kind, user: target } = pendingAction;
		try {
			if (kind === 'activate' || kind === 'deactivate') {
				await dispatch(
					updateUser({
						user: { ...target, is_active: kind === 'activate' },
					}),
				).unwrap();
				toast.success(
					kind === 'activate'
						? 'Usuario activado'
						: 'Usuario desactivado',
				);
			} else if (kind === 'student') {
				const wasInactive = target.student?.status === false;
				await dispatch(userStudent(targetId)).unwrap();
				toast.success(
					wasInactive
						? 'Rol de piloto reactivado'
						: 'Rol de piloto asignado',
				);
			} else if (kind === 'instructor') {
				const wasInactive = target.instructor?.status === false;
				await dispatch(userInstructor(targetId)).unwrap();
				toast.success(
					wasInactive
						? 'Rol de instructor reactivado'
						: 'Rol de instructor asignado',
				);
			} else if (kind === 'disable-student') {
				await dispatch(
					disableRole({ user_id: targetId, role: 'student' }),
				).unwrap();
				toast.success('Rol de piloto desactivado');
			} else if (kind === 'disable-instructor') {
				await dispatch(
					disableRole({ user_id: targetId, role: 'instructor' }),
				).unwrap();
				toast.success('Rol de instructor desactivado');
			}
			setPendingAction(null);
		} catch {
			toast.error('No se pudo completar la acción');
		} finally {
			setIsActionLoading(false);
		}
	};

	/**
	 * El admin conserva su sesión (el backend devuelve un JWT temporal de 1 h
	 * del usuario destino). Tras aplicarlo se recarga para invalidar el caché
	 * de pantallas que filtran por user.id.
	 */
	const handleImpersonate = async () => {
		if (!userToImpersonate?.id) return;
		setIsImpersonating(true);
		try {
			await dispatch(impersonateUser(userToImpersonate.id)).unwrap();
			setUserToImpersonate(null);
			window.location.assign('/dashboard');
		} catch (error) {
			toast.error(
				typeof error === 'string'
					? error
					: 'No se pudo iniciar la suplantación',
			);
		} finally {
			setIsImpersonating(false);
		}
	};

	const getItemProps = (index: number) =>
		({
			variant: active === index ? 'filled' : 'text',
			color: 'gray',
			onClick: () => {
				setActive(index);
				loadUsers(index, false);
			},
			className: 'rounded-full',
		}) as any;

	const next = () => {
		if (active === usersTotalPages) return;
		const nextPage = active + 1;
		setActive(nextPage);
		loadUsers(nextPage, false);
	};

	const prev = () => {
		if (active === 1) return;
		const prevPage = active - 1;
		setActive(prevPage);
		loadUsers(prevPage, false);
	};

	// Solo pantalla completa en la carga inicial; las acciones puntuales usan
	// confirmaciones locales para no desmontar la tabla.
	if (status === 'loading' && usersList.length === 0) {
		return <LoadingPage />;
	}

	if (status === 'failed' && usersList.length === 0) {
		return <ErrorPage error={error || 'Error indefinido'} />;
	}

	const TABLE_HEAD = [
		'Usuario',
		'Contacto',
		'Roles',
		'Estado',
		'Acciones',
	];

	const getInitials = (u: user) =>
		`${u.name?.[0] ?? ''}${u.last_name?.[0] ?? ''}`.toUpperCase() ||
		'?';

	const isReactivatingStudent =
		pendingAction?.kind === 'student' &&
		pendingAction.user.student?.id != null &&
		pendingAction.user.student?.status === false;
	const isReactivatingInstructor =
		pendingAction?.kind === 'instructor' &&
		pendingAction.user.instructor?.id != null &&
		pendingAction.user.instructor?.status === false;

	const pendingActionCopy = pendingAction
		? {
				activate: {
					title: 'Activar usuario',
					body: `¿Activar a ${pendingAction.user.name} ${pendingAction.user.last_name}? Podrá volver a ingresar al sistema.`,
					confirm: 'Activar',
					color: 'green' as const,
				},
				deactivate: {
					title: 'Desactivar usuario',
					body: `¿Desactivar a ${pendingAction.user.name} ${pendingAction.user.last_name}? Perderá acceso hasta que se reactive.`,
					confirm: 'Desactivar',
					color: 'red' as const,
				},
				student: {
					title: isReactivatingStudent
						? 'Reactivar rol de piloto'
						: 'Asignar rol de piloto',
					body: isReactivatingStudent
						? `¿Reactivar el rol de piloto de ${pendingAction.user.name} ${pendingAction.user.last_name}? Podrá volver a ser asignado en cursos y horarios.`
						: `¿Asignar el rol de piloto a ${pendingAction.user.name} ${pendingAction.user.last_name}?`,
					confirm: isReactivatingStudent
						? 'Reactivar piloto'
						: 'Asignar piloto',
					color: 'blue' as const,
				},
				instructor: {
					title: isReactivatingInstructor
						? 'Reactivar rol de instructor'
						: 'Asignar rol de instructor',
					body: isReactivatingInstructor
						? `¿Reactivar el rol de instructor de ${pendingAction.user.name} ${pendingAction.user.last_name}? Podrá volver a ser asignado en horarios y cursos.`
						: `¿Asignar el rol de instructor a ${pendingAction.user.name} ${pendingAction.user.last_name}?`,
					confirm: isReactivatingInstructor
						? 'Reactivar instructor'
						: 'Asignar instructor',
					color: 'amber' as const,
				},
				'disable-student': {
					title: 'Desactivar rol de piloto',
					body: `¿Desactivar el rol de piloto de ${pendingAction.user.name} ${pendingAction.user.last_name}? No se borrará su historial, pero no podrá ser asignado en nuevas matrículas u operaciones como piloto.`,
					confirm: 'Desactivar rol',
					color: 'red' as const,
				},
				'disable-instructor': {
					title: 'Desactivar rol de instructor',
					body: `¿Desactivar el rol de instructor de ${pendingAction.user.name} ${pendingAction.user.last_name}? No se borrará su historial, pero no podrá ser asignado en nuevos horarios u operaciones como instructor.`,
					confirm: 'Desactivar rol',
					color: 'red' as const,
				},
			}[pendingAction.kind]
		: null;

	return (
		<div className="container mx-auto px-4 pb-8">
			<PageTitle title="Administradores" breadCrumbs={breadCrumbs} />

			<Card
				className="w-full overflow-hidden border border-blue-gray-100 shadow-sm"
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
				placeholder={undefined}
			>
				<div className="border-b border-blue-gray-100 p-4 md:p-6">
					<div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
						<div>
							<Typography
								variant="h5"
								color="blue-gray"
								className="font-semibold"
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
								placeholder={undefined}
							>
								Gestión de Usuarios
							</Typography>
							<Typography
								variant="small"
								color="gray"
								className="mt-1"
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
								placeholder={undefined}
							>
								{isSearching ? (filteredUsers?.length ?? 0) : usersTotalItems} usuario
								{(isSearching ? (filteredUsers?.length ?? 0) : usersTotalItems) === 1 ? '' : 's'}
								{isSearching
									? ` para "${debouncedSearch.trim()}"`
									: ' registrados'}
							</Typography>
						</div>

						<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
							<div className="relative w-full sm:w-80">
								<Input
									type="text"
									label="Buscar"
									value={searchTerm}
									onChange={(e) => setSearchTerm(e.target.value)}
									className="pr-10"
									containerProps={{ className: 'min-w-[100px]' }}
									crossOrigin={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								/>
								<Search className="absolute right-3 top-2.5 h-5 w-5 text-blue-gray-300" />
							</div>

							<Button
								className="flex items-center justify-center gap-2"
								color="blue"
								onClick={() => handleOpen(null)}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
								placeholder={undefined}
							>
								<Plus size={18} />
								Nuevo usuario
							</Button>
						</div>
					</div>
				</div>

				<CardBody
					className="p-0"
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
					placeholder={undefined}
				>
					<div className="overflow-x-auto">
						<table className="w-full min-w-[980px] table-auto">
							<thead>
								<tr className="bg-blue-gray-50/60">
									{TABLE_HEAD.map((head) => (
										<th
											key={head}
											className={`border-b border-blue-gray-100 px-4 py-3 ${
												head === 'Acciones'
													? 'text-right'
													: 'text-left'
											}`}
										>
											<Typography
												variant="small"
												color="blue-gray"
												className="text-[11px] font-semibold uppercase tracking-wide opacity-70"
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
												placeholder={undefined}
											>
												{head}
											</Typography>
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{filteredUsers?.length ? (
									filteredUsers.map((rowUser, index) => {
										const roles = [
											rowUser.student?.id
												? rowUser.student.status === false
													? {
															label: 'Piloto (inactivo)',
															color: 'gray' as const,
														}
													: {
															label: 'Piloto',
															color: 'blue' as const,
														}
												: null,
											rowUser.instructor?.id
												? rowUser.instructor.status === false
													? {
															label: 'Instructor (inactivo)',
															color: 'gray' as const,
														}
													: {
															label: 'Instructor',
															color: 'amber' as const,
														}
												: null,
										].filter(Boolean) as {
											label: string;
											color: 'blue' | 'amber' | 'gray';
										}[];
										const isLast = index === filteredUsers.length - 1;
										const cellClass = `px-4 py-4 align-top ${
											isLast ? '' : 'border-b border-blue-gray-50'
										}`;
										const canImpersonateRow =
											canImpersonate &&
											rowUser.id !== auth.user?.id &&
											!rowUser.is_superuser;

										return (
											<tr
												key={rowUser.id}
												className="transition-colors hover:bg-blue-gray-50/40"
											>
												<td className={cellClass}>
													<div className="flex items-start gap-3">
														<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700">
															{getInitials(rowUser)}
														</div>
														<div className="min-w-0">
															<Typography
																variant="small"
																color="blue-gray"
																className="font-semibold leading-tight"
																onPointerEnterCapture={undefined}
																onPointerLeaveCapture={undefined}
																placeholder={undefined}
															>
																{rowUser.name} {rowUser.last_name}
															</Typography>
															<Typography
																variant="small"
																color="gray"
																className="mt-0.5 text-xs"
																onPointerEnterCapture={undefined}
																onPointerLeaveCapture={undefined}
																placeholder={undefined}
															>
																{rowUser.user_doc_type?.symbol ??
																	'Doc'}
																-{rowUser.doc_number}
															</Typography>
															{rowUser.rank && (
																<span className="mt-1 inline-flex rounded-md bg-blue-gray-50 px-2 py-0.5 text-[11px] font-medium text-blue-gray-600">
																	{rowUser.rank}
																</span>
															)}
														</div>
													</div>
												</td>

												<td className={cellClass}>
													<div className="flex flex-col gap-1.5 text-sm text-blue-gray-700">
														<div className="flex items-center gap-2">
															<Mail className="h-3.5 w-3.5 shrink-0 text-blue-gray-300" />
															<span className="break-all">
																{rowUser.email}
															</span>
														</div>
														<div className="flex items-center gap-2">
															<Phone className="h-3.5 w-3.5 shrink-0 text-blue-gray-300" />
															<span>
																{rowUser.phone || 'Sin teléfono'}
															</span>
														</div>
													</div>
												</td>

												<td className={cellClass}>
													<div className="flex flex-wrap gap-1.5">
														{roles.length > 0 ? (
															roles.map((role) => (
																<Chip
																	key={role.label}
																	value={role.label}
																	color={role.color}
																	size="sm"
																	variant="ghost"
																	className="rounded-full normal-case"
																/>
															))
														) : (
															<Chip
																value="Sin rol"
																color="blue-gray"
																size="sm"
																variant="ghost"
																className="rounded-full normal-case"
															/>
														)}
														{rowUser.is_superuser && (
															<Chip
																value="Admin"
																color="deep-purple"
																size="sm"
																variant="ghost"
																className="rounded-full normal-case"
															/>
														)}
													</div>
												</td>

												<td className={cellClass}>
													<Chip
														color={
															rowUser.is_active ? 'green' : 'red'
														}
														value={
															rowUser.is_active
																? 'Activo'
																: 'Inactivo'
														}
														size="sm"
														variant="ghost"
														className="w-fit rounded-full normal-case"
													/>
												</td>

												<td className={`${cellClass} text-right`}>
													<div className="flex items-center justify-end gap-2">
														<Button
															variant="text"
															size="sm"
															color="blue-gray"
															className="flex items-center gap-2 normal-case"
															onClick={() => handleOpen(rowUser)}
															placeholder={undefined}
															onPointerEnterCapture={undefined}
															onPointerLeaveCapture={undefined}
														>
															<Pencil className="h-4 w-4" />
															Editar
														</Button>

														<Menu placement="bottom-end">
															<MenuHandler>
																<IconButton
																	variant="text"
																	color="blue-gray"
																	aria-label="Más acciones"
																	placeholder={undefined}
																	onPointerEnterCapture={undefined}
																	onPointerLeaveCapture={undefined}
																>
																	<MoreVertical className="h-5 w-5" />
																</IconButton>
															</MenuHandler>
															<MenuList
																placeholder={undefined}
																onPointerEnterCapture={undefined}
																onPointerLeaveCapture={undefined}
																className="min-w-[240px]"
															>
																{(!rowUser.student?.id ||
																	rowUser.student.status ===
																		false) && (
																	<MenuItem
																		className="flex items-center gap-3"
																		onClick={() =>
																			setPendingAction({
																				kind: 'student',
																				user: rowUser,
																			})
																		}
																		placeholder={undefined}
																		onPointerEnterCapture={undefined}
																		onPointerLeaveCapture={undefined}
																	>
																		<Plane className="h-4 w-4 text-blue-500" />
																		<div>
																			<p className="text-sm font-medium text-blue-gray-800">
																				{rowUser.student?.status ===
																				false
																					? 'Reactivar piloto'
																					: 'Asignar piloto'}
																			</p>
																			<p className="text-xs text-blue-gray-400">
																				{rowUser.student?.status ===
																				false
																					? 'Restaura el rol de piloto'
																					: 'Habilita perfil de piloto'}
																			</p>
																		</div>
																	</MenuItem>
																)}
																{rowUser.student?.id &&
																	rowUser.student.status !==
																		false && (
																		<MenuItem
																			className="flex items-center gap-3 text-red-600 focus:bg-red-50 focus:text-red-700"
																			onClick={() =>
																				setPendingAction({
																					kind: 'disable-student',
																					user: rowUser,
																				})
																			}
																			placeholder={undefined}
																			onPointerEnterCapture={
																				undefined
																			}
																			onPointerLeaveCapture={
																				undefined
																			}
																		>
																			<Ban className="h-4 w-4" />
																			<div>
																				<p className="text-sm font-medium">
																					Desactivar rol de piloto
																				</p>
																				<p className="text-xs opacity-70">
																					Impide nuevas asignaciones
																					como piloto
																				</p>
																			</div>
																		</MenuItem>
																	)}
																{(!rowUser.instructor?.id ||
																	rowUser.instructor.status ===
																		false) && (
																	<MenuItem
																		className="flex items-center gap-3"
																		onClick={() =>
																			setPendingAction({
																				kind: 'instructor',
																				user: rowUser,
																			})
																		}
																		placeholder={undefined}
																		onPointerEnterCapture={undefined}
																		onPointerLeaveCapture={undefined}
																	>
																		<Presentation className="h-4 w-4 text-amber-500" />
																		<div>
																			<p className="text-sm font-medium text-blue-gray-800">
																				{rowUser.instructor
																					?.status === false
																					? 'Reactivar instructor'
																					: 'Asignar instructor'}
																			</p>
																			<p className="text-xs text-blue-gray-400">
																				{rowUser.instructor
																					?.status === false
																					? 'Restaura el rol de instructor'
																					: 'Habilita perfil de instructor'}
																			</p>
																		</div>
																	</MenuItem>
																)}
																{rowUser.instructor?.id &&
																	rowUser.instructor.status !==
																		false && (
																		<MenuItem
																			className="flex items-center gap-3 text-red-600 focus:bg-red-50 focus:text-red-700"
																			onClick={() =>
																				setPendingAction({
																					kind: 'disable-instructor',
																					user: rowUser,
																				})
																			}
																			placeholder={undefined}
																			onPointerEnterCapture={
																				undefined
																			}
																			onPointerLeaveCapture={
																				undefined
																			}
																		>
																			<Ban className="h-4 w-4" />
																			<div>
																				<p className="text-sm font-medium">
																					Desactivar rol de instructor
																				</p>
																				<p className="text-xs opacity-70">
																					Impide nuevas asignaciones
																					como instructor
																				</p>
																			</div>
																		</MenuItem>
																	)}
																{canImpersonateRow && (
																	<MenuItem
																		className="flex items-center gap-3"
																		onClick={() =>
																			setUserToImpersonate(rowUser)
																		}
																		placeholder={undefined}
																		onPointerEnterCapture={undefined}
																		onPointerLeaveCapture={undefined}
																	>
																		<UserRound className="h-4 w-4 text-purple-500" />
																		<div>
																			<p className="text-sm font-medium text-blue-gray-800">
																				Ver como usuario
																			</p>
																			<p className="text-xs text-blue-gray-400">
																				Suplantar por 1 hora
																			</p>
																		</div>
																	</MenuItem>
																)}
																<hr className="my-2 border-blue-gray-50" />
																<MenuItem
																	className={`flex items-center gap-3 ${
																		rowUser.is_active
																			? 'text-red-600 focus:bg-red-50 focus:text-red-700'
																			: 'text-green-600 focus:bg-green-50 focus:text-green-700'
																	}`}
																	onClick={() =>
																		setPendingAction({
																			kind: rowUser.is_active
																				? 'deactivate'
																				: 'activate',
																			user: rowUser,
																		})
																	}
																	placeholder={undefined}
																	onPointerEnterCapture={undefined}
																	onPointerLeaveCapture={undefined}
																>
																	{rowUser.is_active ? (
																		<PowerOff className="h-4 w-4" />
																	) : (
																		<Power className="h-4 w-4" />
																	)}
																	<div>
																		<p className="text-sm font-medium">
																			{rowUser.is_active
																				? 'Desactivar usuario'
																				: 'Activar usuario'}
																		</p>
																		<p className="text-xs opacity-70">
																			{rowUser.is_active
																				? 'Bloquea el acceso al sistema'
																				: 'Restaura el acceso al sistema'}
																		</p>
																	</div>
																</MenuItem>
															</MenuList>
														</Menu>
													</div>
												</td>
											</tr>
										);
									})
								) : (
									<tr>
										<td
											colSpan={TABLE_HEAD.length}
											className="px-4 py-14"
										>
											<div className="flex flex-col items-center justify-center text-center">
												<div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-gray-50 text-blue-gray-300">
													<Search className="h-6 w-6" />
												</div>
												<Typography
													variant="small"
													color="blue-gray"
													className="font-medium"
													onPointerEnterCapture={undefined}
													onPointerLeaveCapture={undefined}
													placeholder={undefined}
												>
													No se encontraron usuarios
												</Typography>
												<Typography
													variant="small"
													color="gray"
													className="mt-1 max-w-sm text-xs"
													onPointerEnterCapture={undefined}
													onPointerLeaveCapture={undefined}
													placeholder={undefined}
												>
													{searchTerm
														? 'Probá con otro nombre, correo, documento o teléfono.'
														: 'Creá un usuario para empezar a gestionar el acceso.'}
												</Typography>
											</div>
										</td>
									</tr>
								)}
							</tbody>
						</table>
					</div>
					{!isSearching && usersTotalPages > 1 && (
						<div className="px-4 pb-4">
							<TestListPagination
								active={active}
								totalPages={usersTotalPages}
								totalItems={usersTotalItems}
								getItemProps={getItemProps}
								onPrev={prev}
								onNext={next}
							/>
						</div>
					)}
					{isSearching && (
						<div className="px-4 pb-4 pt-2 text-center text-sm text-gray-600">
							Mostrando {filteredUsers?.length ?? 0} resultado(s) en búsqueda global
						</div>
					)}
				</CardBody>
			</Card>

			{/* Modal */}
			{openNewUser && userDocTypes && (
				<ModalFormUser
					userSelect={userSelect}
					openNewUser={openNewUser}
					handleOpen={handleOpen}
					userDocTypes={userDocTypes}
					module={0}
				/>
			)}

			{/* Confirmación de acciones de rol/estado. */}
			<Dialog
				open={!!pendingAction}
				handler={() => !isActionLoading && setPendingAction(null)}
				size="sm"
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
			>
				<DialogHeader
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					{pendingActionCopy?.title}
				</DialogHeader>
				<DialogBody
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<Typography
						variant="paragraph"
						className="text-sm text-blue-gray-600"
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						{pendingActionCopy?.body}
					</Typography>
				</DialogBody>
				<DialogFooter
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<Button
						variant="text"
						color="blue-gray"
						onClick={() => setPendingAction(null)}
						disabled={isActionLoading}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Cancelar
					</Button>
					<Button
						variant="gradient"
						color={pendingActionCopy?.color ?? 'blue'}
						onClick={runPendingAction}
						loading={isActionLoading}
						disabled={isActionLoading}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						{pendingActionCopy?.confirm}
					</Button>
				</DialogFooter>
			</Dialog>

			{/* Confirmación de suplantación: hermana del modal, no anidada. */}
			<Dialog
				open={!!userToImpersonate}
				handler={() => !isImpersonating && setUserToImpersonate(null)}
				size="sm"
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
			>
				<DialogHeader
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					Ver como usuario
				</DialogHeader>
				<DialogBody
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<div className="flex items-start gap-3">
						<div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-50 text-purple-600">
							<UserRound className="h-5 w-5" />
						</div>
						<div>
							<Typography
								variant="paragraph"
								className="text-sm text-blue-gray-700"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								Vas a ver la aplicación como{' '}
								<strong>
									{userToImpersonate?.name}{' '}
									{userToImpersonate?.last_name}
								</strong>
								.
							</Typography>
							<Typography
								variant="small"
								className="mt-2 text-xs text-blue-gray-500"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								La sesión dura 1 hora, no requiere contraseña y tu
								sesión de administrador se conserva. Podés volver en
								cualquier momento desde el banner superior.
							</Typography>
						</div>
					</div>
				</DialogBody>
				<DialogFooter
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<Button
						variant="text"
						color="blue-gray"
						onClick={() => setUserToImpersonate(null)}
						disabled={isImpersonating}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Cancelar
					</Button>
					<Button
						variant="gradient"
						color="purple"
						onClick={handleImpersonate}
						loading={isImpersonating}
						disabled={isImpersonating}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Ver como usuario
					</Button>
				</DialogFooter>
			</Dialog>
		</div>
	);
};

export default UserTable;
