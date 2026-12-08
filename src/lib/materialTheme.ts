/**
 * Ajustes sobre el tema por defecto de Material Tailwind.
 *
 * `@material-tailwind/react` 2.1.10 dibuja el `Switch` con un track de 32×16 px
 * (`w-8 h-4`) y un círculo de 20×20 px (`w-5 h-5`) posicionado en `-left-1`.
 * Al activarse, `peer-checked:translate-x-full` lo desplaza 20 px (el 100% de
 * su propio ancho), así que el círculo termina fuera del track por la derecha.
 *
 * El proyecto usa el switch grande (44×24 px) en todas sus pantallas, así que
 * fijamos ese tamaño en el tema y dejamos el círculo dentro: 2 px de margen a
 * cada lado (left 2 px + translate 20 px = 2..42 sobre un track de 44 px).
 * De este modo cualquier `Switch` queda correcto sin tener que repetir
 * `containerProps`/`circleProps` en cada uso.
 */
export const materialTailwindTheme = {
	switch: {
		styles: {
			base: {
				container: {
					width: 'w-11',
					height: 'h-6',
				},
				input: {
					width: 'w-11',
					height: 'h-6',
				},
				circle: {
					left: 'left-0.5',
				},
			},
		},
	},
};
