import {
	Button,
	Dialog,
	DialogBody,
	DialogFooter,
	DialogHeader,
	Input,
	Option,
	Select,
	Switch,
	Typography,
} from '@material-tailwind/react';
import 'react-phone-input-2/lib/style.css';
import { user, userDocType } from '../../../types/utilities';
import { Controller, SubmitHandler, useForm } from 'react-hook-form';
import { useEffect, useRef, useState } from 'react';
import { EyeIcon, EyeOff } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '../../../store';
import {
	createUser,
	fetchInstructors,
	fetchStudents,
	updateUser,
	userInstructor,
	userStudent,
} from '../../../features/userSlice';
import PhoneInput, { CountryData } from 'react-phone-input-2';
import countries from 'world-countries';
import { getFlagEmoji } from '../../../services/utilities';
import { axiosGetDefault } from '../../../services/axios';
import toast from 'react-hot-toast';

type Inputs = {
	name: string;
	doc_number: number;
	user_doc_type: string;
	last_name: string;
	phone: string;
	email: string;
	password: string;
	password2: string;
	country_name: string;
	rank: string;
};

const MODULE_NAME = ['Usuario', 'Piloto / Participante', 'Instructor'] as const;

const defaultCountry = { name: '', flag: '' };

const buildDefaultValues = (userSelect: user | null): Inputs => ({
	name: userSelect?.name ?? '',
	doc_number: userSelect?.doc_number ?? ('' as unknown as number),
	last_name: userSelect?.last_name ?? '',
	phone: userSelect?.phone ?? '',
	email: userSelect?.email ?? '',
	country_name: userSelect?.country_name ?? '',
	rank: userSelect?.rank ?? '',
	password: '',
	password2: '',
	user_doc_type: userSelect?.user_doc_type?.id
		? `${userSelect.user_doc_type.id}`
		: '',
});

const ModalFormUser = ({
	userSelect,
	openNewUser,
	handleOpen,
	userDocTypes,
	module,
	onSuccess,
}: {
	userSelect: user | null;
	openNewUser: boolean;
	handleOpen: (user?: user | null) => void;
	userDocTypes: userDocType[];
	module: number;
	onSuccess?: () => void;
}) => {
	const dispatch = useDispatch<AppDispatch>();
	const isEditing = Boolean(userSelect);

	const [countryInfo, setCountryInfo] = useState<{
		name: string;
		flag: string;
	}>(
		userSelect?.country_name
			? { name: userSelect.country_name, flag: userSelect.flag ?? '' }
			: defaultCountry,
	);
	const [isActive, setIsActive] = useState(userSelect?.is_active ?? true);
	const [isStaff, setIsStaff] = useState(userSelect?.is_staff ?? false);
	const [isSuperuser, setIsSuperuser] = useState(
		userSelect?.is_superuser ?? false,
	);
	const [passwordShown, setPasswordShown] = useState(false);
	const [passwordConfShown, setPasswordConfShown] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	const countryOptions = countries.map((country) => ({
		value: country.cca2.toLowerCase(),
		label: `${getFlagEmoji(country.cca2.toLowerCase())} ${country.name.common}`,
		name: country.name.common,
	}));

	const {
		register,
		handleSubmit,
		watch,
		control,
		setValue,
		reset,
		formState: { errors },
	} = useForm<Inputs>({
		defaultValues: buildDefaultValues(userSelect),
	});

	const password = useRef('');
	password.current = watch('password', '');

	// El modal se reutiliza para crear/editar distintos usuarios: resetear al abrir.
	useEffect(() => {
		if (!openNewUser) return;
		reset(buildDefaultValues(userSelect));
		setCountryInfo(
			userSelect?.country_name
				? {
						name: userSelect.country_name,
						flag: userSelect.flag ?? '',
					}
				: defaultCountry,
		);
		setIsActive(userSelect?.is_active ?? true);
		setIsStaff(userSelect?.is_staff ?? false);
		setIsSuperuser(userSelect?.is_superuser ?? false);
		setPasswordShown(false);
		setPasswordConfShown(false);
	}, [openNewUser, userSelect, reset]);

	const validateUserEmail = async (value: string) => {
		const response = await axiosGetDefault(
			`api/users/userEmailValidate/${value}`,
		);
		return Boolean(response?.resp?.exist);
	};

	const close = () => {
		if (isSaving) return;
		handleOpen(null);
	};

	const onSubmit: SubmitHandler<Inputs> = async (data) => {
		if (!data.user_doc_type) return;
		setIsSaving(true);

		const req: user = {
			uuid: userSelect?.uuid ?? null,
			id: userSelect?.id ?? null,
			user_doc_type_id: parseInt(data.user_doc_type, 10),
			name: data.name.trim(),
			doc_number: data.doc_number,
			last_name: data.last_name.trim(),
			phone: data.phone,
			country_name: data.country_name,
			flag: countryInfo.flag,
			email: data.email.trim(),
			is_active: isActive,
			is_staff: isStaff,
			is_superuser: isSuperuser,
			rank: data.rank?.trim() ? data.rank.trim() : null,
			password: data.password,
		};

		try {
			if (userSelect) {
				await dispatch(
					updateUser({ user: req, newPassword: data.password }),
				).unwrap();
				toast.success('Usuario actualizado');
				onSuccess?.();
				handleOpen(null);
				return;
			}

			const created = await dispatch(createUser(req)).unwrap();
			if (module === 1 && created.id != null) {
				await dispatch(userStudent(created.id)).unwrap();
				await dispatch(fetchStudents());
			}
			if (module === 2 && created.id != null) {
				await dispatch(userInstructor(created.id)).unwrap();
				await dispatch(fetchInstructors());
			}
			toast.success(`${MODULE_NAME[module] ?? 'Usuario'} creado`);
			onSuccess?.();
			handleOpen(null);
		} catch (error) {
			toast.error(
				typeof error === 'string'
					? error
					: isEditing
						? 'No se pudo actualizar el usuario'
						: 'No se pudo crear el usuario',
			);
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<Dialog
			placeholder={undefined}
			onPointerEnterCapture={undefined}
			onPointerLeaveCapture={undefined}
			open={openNewUser}
			handler={close}
			size="xl"
			className="overflow-hidden"
		>
			<form onSubmit={handleSubmit(onSubmit)} className="flex max-h-[90vh] flex-col">
				<DialogHeader
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
					className="flex-col items-start gap-1 border-b border-blue-gray-100"
				>
					<Typography
						variant="h5"
						color="blue-gray"
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						{isEditing
							? `Editar ${MODULE_NAME[module] ?? 'usuario'}`
							: `Nuevo ${MODULE_NAME[module] ?? 'usuario'}`}
					</Typography>
					<Typography
						variant="small"
						color="gray"
						className="font-normal"
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						{isEditing
							? `${userSelect?.name ?? ''} ${userSelect?.last_name ?? ''}`.trim()
							: 'Completa los datos para registrar el usuario en el sistema.'}
					</Typography>
				</DialogHeader>

				<DialogBody
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
					className="overflow-y-auto p-4 md:p-6"
				>
					<div className="space-y-6">
						<section>
							<Typography
								variant="small"
								color="blue-gray"
								className="mb-3 font-semibold uppercase tracking-wide opacity-70"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								Datos personales
							</Typography>
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
								<div>
									<Input
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
										label="Nombre"
										maxLength={20}
										crossOrigin={undefined}
										{...register('name', {
											required: 'El nombre es requerido',
										})}
										error={!!errors.name}
									/>
									{errors.name && (
										<p className="mt-1 text-xs text-red-500">
											{errors.name.message}
										</p>
									)}
								</div>
								<div>
									<Input
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
										label="Apellido"
										maxLength={20}
										crossOrigin={undefined}
										{...register('last_name', {
											required: 'El apellido es requerido',
										})}
										error={!!errors.last_name}
									/>
									{errors.last_name && (
										<p className="mt-1 text-xs text-red-500">
											{errors.last_name.message}
										</p>
									)}
								</div>
								<div>
									<Input
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
										label="Rango (opcional)"
										maxLength={30}
										crossOrigin={undefined}
										{...register('rank')}
									/>
								</div>
								<div>
									<Controller
										name="country_name"
										control={control}
										rules={{ required: 'La nacionalidad es obligatoria' }}
										render={({ field }) => (
											<Select
												label="Nacionalidad"
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
												{...field}
												placeholder={undefined}
												error={!!errors.country_name}
											>
												{countryOptions.map((country) => (
													<Option key={country.value} value={country.name}>
														{country.label}
													</Option>
												))}
											</Select>
										)}
									/>
									{errors.country_name && (
										<p className="mt-1 text-xs text-red-500">
											{errors.country_name.message}
										</p>
									)}
								</div>
							</div>
						</section>

						<section>
							<Typography
								variant="small"
								color="blue-gray"
								className="mb-3 font-semibold uppercase tracking-wide opacity-70"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								Documento y contacto
							</Typography>
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
								<div>
									<Controller
										name="user_doc_type"
										control={control}
										rules={{ required: 'El tipo de documento es requerido' }}
										render={({ field }) => (
											<Select
												placeholder={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
												{...field}
												label="Tipo de documento"
												error={!!errors.user_doc_type}
											>
												{userDocTypes.map((docType) => (
													<Option key={docType.id} value={`${docType.id}`}>
														{docType.name}
													</Option>
												))}
											</Select>
										)}
									/>
									{errors.user_doc_type && (
										<p className="mt-1 text-xs text-red-500">
											{errors.user_doc_type.message}
										</p>
									)}
								</div>
								<div>
									<Input
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
										label="Número de documento"
										maxLength={20}
										crossOrigin={undefined}
										{...register('doc_number', {
											required: 'El número de documento es requerido',
										})}
										error={!!errors.doc_number}
									/>
									{errors.doc_number && (
										<p className="mt-1 text-xs text-red-500">
											{errors.doc_number.message}
										</p>
									)}
								</div>
								<div className="md:col-span-2">
									<Controller
										name="phone"
										control={control}
										rules={{ required: 'El número de teléfono es obligatorio' }}
										render={({ field }) => (
											<PhoneInput
												{...field}
												country={'ve'}
												inputStyle={{
													width: '100%',
													paddingLeft: '3rem',
													height: '2.625rem',
													borderRadius: '0.5rem',
													borderColor: errors.phone ? '#f44336' : '#b0bec5',
												}}
												dropdownStyle={{ borderRadius: '0.5rem' }}
												onChange={(value, countryData: CountryData) => {
													field.onChange(value);
													setValue('phone', value);
													setCountryInfo({
														name: countryData.name,
														flag: getFlagEmoji(countryData.countryCode),
													});
												}}
											/>
										)}
									/>
									{errors.phone && (
										<p className="mt-1 text-xs text-red-500">
											{errors.phone.message}
										</p>
									)}
								</div>
								<div className="md:col-span-2 xl:col-span-4">
									<Input
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
										type="email"
										label="Correo electrónico"
										maxLength={254}
										crossOrigin={undefined}
										{...register('email', {
											required: 'El correo electrónico es requerido',
											validate: async (value: string) => {
												if (isEditing && userSelect?.email === value) {
													return true;
												}
												const exists = await validateUserEmail(value);
												return !exists || 'Ya existe un usuario con este correo';
											},
										})}
										error={!!errors.email}
									/>
									{errors.email && (
										<p className="mt-1 text-xs text-red-500">
											{errors.email.message}
										</p>
									)}
								</div>
							</div>
						</section>

						<section>
							<Typography
								variant="small"
								color="blue-gray"
								className="mb-1 font-semibold uppercase tracking-wide opacity-70"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								Acceso
							</Typography>
							<Typography
								variant="small"
								color="gray"
								className="mb-3 text-xs"
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								{isEditing
									? 'Deja la contraseña en blanco si no deseas cambiarla.'
									: 'Define una contraseña para el nuevo usuario.'}
							</Typography>
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
								<div>
									<Input
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
										label="Contraseña"
										maxLength={20}
										type={passwordShown ? 'text' : 'password'}
										icon={
											<button
												type="button"
												onClick={() => setPasswordShown((cur) => !cur)}
												className="text-blue-gray-400 hover:text-blue-gray-700"
												aria-label={
													passwordShown
														? 'Ocultar contraseña'
														: 'Mostrar contraseña'
												}
											>
												{passwordShown ? (
													<EyeIcon className="h-4 w-4" />
												) : (
													<EyeOff className="h-4 w-4" />
												)}
											</button>
										}
										crossOrigin={undefined}
										{...register('password', {
											required: !isEditing
												? 'La contraseña es requerida'
												: false,
										})}
										error={!!errors.password}
									/>
									{errors.password && (
										<p className="mt-1 text-xs text-red-500">
											{errors.password.message}
										</p>
									)}
								</div>
								<div>
									<Input
										onPointerEnterCapture={undefined}
										onPointerLeaveCapture={undefined}
										label="Confirmar contraseña"
										maxLength={20}
										type={passwordConfShown ? 'text' : 'password'}
										icon={
											<button
												type="button"
												onClick={() => setPasswordConfShown((cur) => !cur)}
												className="text-blue-gray-400 hover:text-blue-gray-700"
												aria-label={
													passwordConfShown
														? 'Ocultar confirmación'
														: 'Mostrar confirmación'
												}
											>
												{passwordConfShown ? (
													<EyeIcon className="h-4 w-4" />
												) : (
													<EyeOff className="h-4 w-4" />
												)}
											</button>
										}
										crossOrigin={undefined}
										{...register('password2', {
											validate: (value) => {
												if (value !== password.current) {
													return 'Las contraseñas no coinciden';
												}
												if (value.length > 0 && value.length < 8) {
													return 'La contraseña debe tener al menos 8 caracteres';
												}
												return true;
											},
										})}
										error={!!errors.password2}
									/>
									{errors.password2 && (
										<p className="mt-1 text-xs text-red-500">
											{errors.password2.message}
										</p>
									)}
								</div>
							</div>
						</section>

						{module === 0 && (
							<section>
								<Typography
									variant="small"
									color="blue-gray"
									className="mb-3 font-semibold uppercase tracking-wide opacity-70"
									placeholder={undefined}
									onPointerEnterCapture={undefined}
									onPointerLeaveCapture={undefined}
								>
									Permisos y estado
								</Typography>
								<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
									{[
										{
											label: 'Activo',
											description: 'Puede ingresar al sistema',
											value: isActive,
											onChange: () => setIsActive((v) => !v),
										},
										{
											label: 'Staff',
											description: 'Acceso a funciones administrativas',
											value: isStaff,
											onChange: () => setIsStaff((v) => !v),
										},
										{
											label: 'Superusuario',
											description: 'Control total del sistema',
											value: isSuperuser,
											onChange: () => setIsSuperuser((v) => !v),
										},
									].map((item) => (
										<label
											key={item.label}
											className="flex items-start justify-between gap-3 rounded-lg border border-blue-gray-100 p-3"
										>
											<div>
												<p className="text-sm font-medium text-blue-gray-800">
													{item.label}
												</p>
												<p className="text-xs text-blue-gray-400">
													{item.description}
												</p>
											</div>
											<Switch
												className="h-full w-full checked:bg-[#134475]"
												containerProps={{ className: 'w-11 h-6 shrink-0' }}
												circleProps={{
													className: 'before:hidden left-0.5 border-none',
												}}
												checked={item.value}
												onChange={item.onChange}
												crossOrigin={undefined}
												onPointerEnterCapture={undefined}
												onPointerLeaveCapture={undefined}
											/>
										</label>
									))}
								</div>
							</section>
						)}
					</div>
				</DialogBody>

				<DialogFooter
					placeholder={undefined}
					onPointerEnterCapture={undefined}
					onPointerLeaveCapture={undefined}
					className="gap-2 border-t border-blue-gray-100"
				>
					<Button
						variant="text"
						color="blue-gray"
						onClick={close}
						disabled={isSaving}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						Cancelar
					</Button>
					<Button
						variant="gradient"
						color="blue"
						type="submit"
						loading={isSaving}
						disabled={isSaving}
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						{isEditing ? 'Guardar cambios' : 'Crear usuario'}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
};

export default ModalFormUser;
