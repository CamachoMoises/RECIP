import cn from '../lib/utils';

export interface ToggleSwitchProps {
	/** Id del input, para asociarlo a un `<label htmlFor>` externo. */
	id?: string;
	checked?: boolean;
	defaultChecked?: boolean;
	disabled?: boolean;
	onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
	/** Texto accesible cuando no hay un `<label>` asociado. */
	ariaLabel?: string;
	className?: string;
}

/**
 * Interruptor propio (checkbox nativo estilizado) que reemplaza al `Switch` de
 * Material Tailwind en los puntos donde ese componente dibujaba el círculo
 * fuera del track.
 *
 * Geometría fija, igual a la del resto de la app: track de 44×24 px (`w-11 h-6`)
 * y círculo de 20×20 px con 2 px de margen; encendido avanza 20 px
 * (`translate-x-5`), así que queda siempre entre 2 y 42 px del track.
 */
const ToggleSwitch = ({
	id,
	checked,
	defaultChecked,
	disabled,
	onChange,
	ariaLabel,
	className,
}: ToggleSwitchProps) => {
	const isControlled = checked !== undefined;

	return (
		<span
			className={cn(
				'relative inline-flex h-6 w-11 shrink-0 items-center',
				disabled && 'opacity-50',
				className,
			)}
		>
			<input
				id={id}
				type="checkbox"
				role="switch"
				aria-label={ariaLabel}
				checked={isControlled ? checked : undefined}
				defaultChecked={isControlled ? undefined : defaultChecked}
				disabled={disabled}
				onChange={onChange}
				className={cn(
					'peer absolute h-full w-full cursor-pointer appearance-none rounded-full',
					'bg-blue-gray-100 transition-colors duration-300 checked:bg-[#134475]',
					'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#134475]/40',
					'disabled:cursor-not-allowed',
				)}
			/>
			<span
				aria-hidden="true"
				className="pointer-events-none absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-300 peer-checked:translate-x-5"
			/>
		</span>
	);
};

export default ToggleSwitch;
