'use client';
import cn from '../lib/utils';
import { useTransition } from 'react';
import {
	Breadcrumbs,
	Button,
	Card,
	CardBody,
	Typography,
} from '@material-tailwind/react';
import { ChevronLeft, Home } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import DocumentTitle from './DocumentTitle';

type breadCrumbsItems = {
	name: string;
	href: string;
	parametros?: [];
};
type Props = {
	title: string;
	classname?: string;
	breadCrumbs?: breadCrumbsItems[];
};

export default function PageTitle({
	title,
	classname,
	breadCrumbs = [],
}: Props) {
	const navigate = useNavigate();
	const location = useLocation();
	// console.log(location.pathname);
	const pathName = location.pathname;
	const [isPending, startTransition] = useTransition();
	const handleBack = () => {
		navigate(-1);
	};
	if (isPending) {
		console.log('Is pending');
	}

	return (
		<>
			<DocumentTitle title={title} />
			<div className="flex flex-col py-3 gap-3">
				<div className="flex-auto px-1">
					<Card
						placeholder={undefined}
						onPointerEnterCapture={undefined}
						onPointerLeaveCapture={undefined}
					>
						<CardBody
							className="pt-4"
							placeholder={undefined}
							onPointerEnterCapture={undefined}
							onPointerLeaveCapture={undefined}
						>
							<Typography
								className={cn('text-2xl font-semibold', classname)}
								placeholder={undefined}
								onPointerEnterCapture={undefined}
								onPointerLeaveCapture={undefined}
							>
								{title}
							</Typography>
							<div className="flex flex-row gap-2">
								{pathName !== '/' && breadCrumbs.length > 0 && (
									<>
										<Button onPointerEnterCapture={undefined} onPointerLeaveCapture={undefined}
											onClick={handleBack}
											variant="text"
											title="Volver"
											className="text-xs bg-blue-gray-50"
											size="sm"
											placeholder={undefined}
										>
											<ChevronLeft size={13} />
										</Button>
										<Breadcrumbs
											placeholder={undefined}
											onPointerEnterCapture={undefined}
											onPointerLeaveCapture={undefined}
										>
											<a
												onClick={() => navigate('/dashboard')}
												className="opacity-60"
											>
												<Home size={13} />
											</a>
											{breadCrumbs.map((item: breadCrumbsItems) => (
												<a
													onClick={() =>
														item.parametros
															? startTransition(() =>
																	navigate(
																		`${item.href}?${new URLSearchParams(
																			item.parametros,
																		).toString()}`,
																	),
																)
															: startTransition(() =>
																	navigate(item.href),
																)
													}
													className="opacity-60"
													key={item.name}
												>
													{item.name}
												</a>
											))}
											<span>{title ? title : 'Desconocido'}</span>
										</Breadcrumbs>
									</>
								)}
							</div>
						</CardBody>
					</Card>
				</div>
			</div>
		</>
	);
}
