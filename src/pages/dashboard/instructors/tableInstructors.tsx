import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../store';
import { fetchInstructors } from '../../../features/userSlice';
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
	Plus,
	Search,
} from 'lucide-react';
import {
	axiosGetDefault,
	axiosPutDefault,
} from '../../../services/axios';
import toast from 'react-hot-toast';
import PageTitle from '../../../components/PageTitle';
import ModalFormUser from '../users/modalFormUser';
import { PermissionsValidate } from '../../../services/permissionsValidate';
import LoadingPage from '../../../components/LoadingPage';
import ErrorPage from '../../../components/ErrorPage';
import TestListPagination from '../test/components/TestListPagination';
import {
	breadCrumbsItems,
	user,
	userDocType,
} from '../../../types/utilities';

const breadCrumbs: breadCrumbsItems[] = [
	{ name: 'Inicio', href: '/dashboard' },
];

const TABLE_HEAD = ['Instructor', 'Contacto', 'Estado', 'Acciones'];

const getInitials = (u: user) =>
	`${u.name?.[0] ?? ''}${u.last_name?.[0] ?? ''}`.toUpperCase() ||
	'?';

const PAGE_SIZE = 20;

const TableInstructors = () => {
	const dispatch = useDispatch<AppDispatch>();
	const [openNewUser, setOpenNewUser] = useState(false);
	const [userSelect, setUserSelect] = useState<user | null>(null);
	const [userDocTypes, setUserDocTypes] = useState<userDocType[] | null>(
		null,
	);
	const [searchTerm, setSearchTerm] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const [active, setActive] = useState(1);
	const [pendingDisable, setPendingDisable] = useState<user | null>(
		null,
	);
	const [isDisabling, setIsDisabling] = useState(false);

	const {
		instructorList,
		instructorsTotalItems,
		instructorsTotalPages,
		instructorsCurrentPage,
		status,
		error,
	} = useSelector((state: RootState) => state.users);
	const validated = PermissionsValidate(['staff']);

	const isSearching = debouncedSearch.trim() !== '';
	const query = debouncedSearch.trim().toLowerCase();

	const filteredInstructors = isSearching
		? instructorList?.filter((instructor) => {
				return (
					`${instructor.name} ${instructor.last_name}`
						.toLowerCase()
						.includes(query) ||
					instructor.email.toLowerCase().includes(query) ||
					instructor.rank?.toLowerCase().includes(query) ||
					instructor.phone?.toLowerCase().includes(query) ||
					`${instructor.user_doc_type?.symbol}-${instructor.doc_number}`
						.toLowerCase()
						.includes(query)
				);
			})
		: instructorList;

	const loadInstructors = (page = 1, searching = isSearching) => {
		if (searching) {
			dispatch(fetchInstructors({ status: true, pageSize: -1 }));
			return;
		}
		dispatch(
			fetchInstructors({
				status: true,
				currentPage: page,
				pageSize: PAGE_SIZE,
			}),
		);
	};

	useEffect(() => {
		const t = setTimeout(() => setDebouncedSearch(searchTerm), 350);
		return () => clearTimeout(t);
	}, [searchTerm]);

	useEffect(() => {
		const searching = debouncedSearch.trim() !== '';
		setActive(1);
		loadInstructors(1, searching);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [debouncedSearch, dispatch]);

	useEffect(() => {
		if (!isSearching) setActive(instructorsCurrentPage || 1);
	}, [isSearching, instructorsCurrentPage]);

	const handleOpen = async (user: user | null = null) => {
		const { resp, status: s } = await axiosGetDefault(
			'api/users/userDocType',
		);
		if (s > 199 && s < 400) {
			setUserDocTypes(resp);
			setUserSelect(user);
			setOpenNewUser(!openNewUser);
		} else {
			toast.error('Ocurrió un error al consultar el servidor');
		}
	};

	const handleRefreshData = () => {
		loadInstructors(isSearching ? 1 : active, isSearching);
	};

	const handleDisableInstructor = async () => {
		if (!pendingDisable?.id) return;
		setIsDisabling(true);
		try {
			await axiosPutDefault('api/users/disable-role', {
				user_id: pendingDisable.id,
				role: 'instructor',
			});
			toast.success('Rol de instructor desactivado');
			setPendingDisable(null);
			handleRefreshData();
		} catch {
			toast.error('No se pudo desactivar el rol de instructor');
		} finally {
			setIsDisabling(false);
		}
	};

	const getItemProps = (index: number) =>
		({
			variant: active === index ? 'filled' : 'text',
			color: 'gray',
			onClick: () => {
				setActive(index);
				loadInstructors(index, false);
			},
			className: 'rounded-full',
		}) as any;

	const next = () => {
		if (active === instructorsTotalPages) return;
		const nextPage = active + 1;
		setActive(nextPage);
		loadInstructors(nextPage, false);
	};

	const prev = () => {
		if (active === 1) return;
		const prevPage = active - 1;
		setActive(prevPage);
		loadInstructors(prevPage, false);
	};


	if (
		status === 'loading' &&
		(!instructorList || instructorList.length === 0)
	) {
		return <LoadingPage />;
	}
	if (
		status === 'failed' &&
		(!instructorList || instructorList.length === 0)
	) {
		return <ErrorPage error={error || 'Error indefinido'} />;
	}

	return (
		<>
			<div className="container mx-auto px-4 pb-8">
				<PageTitle title="Instructores" breadCrumbs={breadCrumbs} />

				<Card
					className="w-full overflow-hidden border border-blue-gray-100 shadow-sm"
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
				>
					<div className="border-b border-blue-gray-100 p-4 md:p-6">
						<div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
							<div>
								<Typography
									variant="h5"
									color="blue-gray"
									className="font-semibold"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									Gestión de Instructores
								</Typography>
								<Typography
									variant="small"
									color="gray"
									className="mt-1"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									{isSearching ? (filteredInstructors?.length ?? 0) : instructorsTotalItems} instructor
									{(isSearching ? (filteredInstructors?.length ?? 0) : instructorsTotalItems) === 1
										? ''
										: 'es'}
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
									disabled={!validated}
									onClick={() => handleOpen(null)}
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									<Plus size={18} />
									Nuevo instructor
								</Button>
							</div>
						</div>
					</div>

					<CardBody
						className="p-0"
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						<div className="overflow-x-auto">
							<table className="w-full min-w-[860px] table-auto">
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
													placeholder={undefined}
													onPointerEnterCapture={undefined}
													onPointerLeaveCapture={undefined}
												>
													{head}
												</Typography>
											</th>
										))}
									</tr>
								</thead>
								<tbody>
									{filteredInstructors?.length ? (
										filteredInstructors.map((instructor, index) => {
											const isLast =
												index === filteredInstructors.length - 1;
											const cellClass = `px-4 py-4 align-top ${
												isLast ? '' : 'border-b border-blue-gray-50'
											}`;
											return (
												<tr
													key={instructor.id}
													className="transition-colors hover:bg-blue-gray-50/40"
												>
													<td className={cellClass}>
														<div className="flex items-start gap-3">
															<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-sm font-semibold text-amber-800">
																{getInitials(instructor)}
															</div>
															<div className="min-w-0">
																<Typography
																	variant="small"
																	color="blue-gray"
																	className="font-semibold leading-tight"
																	placeholder={undefined}
																	onPointerEnterCapture={undefined}
																	onPointerLeaveCapture={undefined}
																>
																	{instructor.name}{' '}
																	{instructor.last_name}
																</Typography>
																<Typography
																	variant="small"
																	color="gray"
																	className="mt-0.5 text-xs"
																	placeholder={undefined}
																	onPointerEnterCapture={undefined}
																	onPointerLeaveCapture={undefined}
																>
																	{instructor.user_doc_type?.symbol ??
																		'Doc'}
																	-{instructor.doc_number}
																</Typography>
																{instructor.rank && (
																	<span className="mt-1 inline-flex rounded-md bg-blue-gray-50 px-2 py-0.5 text-[11px] font-medium text-blue-gray-600">
																		{instructor.rank}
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
																	{instructor.email}
																</span>
															</div>
															<div className="flex items-center gap-2">
																<Phone className="h-3.5 w-3.5 shrink-0 text-blue-gray-300" />
																<span>
																	{instructor.phone || 'Sin teléfono'}
																</span>
															</div>
														</div>
													</td>

													<td className={cellClass}>
														<Chip
															color={
																instructor.is_active ? 'green' : 'red'
															}
															value={
																instructor.is_active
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
																disabled={!validated}
																onClick={() => handleOpen(instructor)}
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
																		disabled={!validated}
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
																	<MenuItem
																		className="flex items-center gap-3 text-red-600 focus:bg-red-50 focus:text-red-700"
																		onClick={() =>
																			setPendingDisable(instructor)
																		}
																		placeholder={undefined}
																		onPointerEnterCapture={undefined}
																		onPointerLeaveCapture={undefined}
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
														placeholder={undefined}
														onPointerEnterCapture={undefined}
														onPointerLeaveCapture={undefined}
													>
														No se encontraron instructores
													</Typography>
													<Typography
														variant="small"
														color="gray"
														className="mt-1 max-w-sm text-xs"
														placeholder={undefined}
														onPointerEnterCapture={undefined}
														onPointerLeaveCapture={undefined}
													>
														{searchTerm
															? 'Probá con otro nombre, correo, documento o teléfono.'
															: 'Creá un instructor para empezar a gestionarlos.'}
													</Typography>
												</div>
											</td>
										</tr>
									)}
								</tbody>
							</table>
						</div>
						{!isSearching && instructorsTotalPages > 1 && (
							<div className="px-4 pb-4">
								<TestListPagination
									active={active}
									totalPages={instructorsTotalPages}
									totalItems={instructorsTotalItems}
									getItemProps={getItemProps}
									onPrev={prev}
									onNext={next}
								/>
							</div>
						)}
						{isSearching && (
							<div className="px-4 pb-4 pt-2 text-center text-sm text-gray-600">
								Mostrando {filteredInstructors?.length ?? 0} resultado(s) en búsqueda global
							</div>
						)}
					</CardBody>
				</Card>
			</div>

			<Dialog
				open={!!pendingDisable}
				handler={() => !isDisabling && setPendingDisable(null)}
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
					Desactivar rol de instructor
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
						¿Desactivar el rol de instructor de{' '}
						<strong>
							{pendingDisable?.name} {pendingDisable?.last_name}
						</strong>
						? No se borrará su historial, pero no podrá ser asignado
						en nuevos horarios u operaciones como instructor.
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
						onClick={() => setPendingDisable(null)}
						disabled={isDisabling}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Cancelar
					</Button>
					<Button
						variant="gradient"
						color="red"
						onClick={handleDisableInstructor}
						loading={isDisabling}
						disabled={isDisabling}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Desactivar rol
					</Button>
				</DialogFooter>
			</Dialog>

			{openNewUser && userDocTypes && (
				<ModalFormUser
					userSelect={userSelect}
					openNewUser={openNewUser}
					handleOpen={handleOpen}
					userDocTypes={userDocTypes}
					module={2}
					onSuccess={handleRefreshData}
				/>
			)}
		</>
	);
};

export default TableInstructors;
