import { Typography } from '@material-tailwind/react';
import ToggleSwitch from '../../../../components/ToggleSwitch';

interface BypassMaxTriesSwitchProps {
	checked: boolean;
	onChange: () => void;
}

const BypassMaxTriesSwitch = ({ checked, onChange }: BypassMaxTriesSwitchProps) => {
	return (
		<div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
			<div className="flex flex-col gap-1">
				<label htmlFor="bypass-max-tries" className="text-sx text-black">
					Bypass intentos maximos
				</label>
				<ToggleSwitch
					id="bypass-max-tries"
					checked={checked}
					onChange={onChange}
					ariaLabel="Bypass intentos maximos"
				/>
			</div>
			<Typography
				variant="small"
				className="text-xs text-gray-500"
				placeholder={undefined}
				onPointerEnterCapture={undefined}
				onPointerLeaveCapture={undefined}
			>
				Visible solo para superadmin
			</Typography>
		</div>
	);
};

export default BypassMaxTriesSwitch;