# RECIP Frontend — Agent Guide

Aviation training management system (Registro de Evaluación, Capacitación e Instrucción del Piloto).

## Quick Start

```bash
npm run dev      # Vite dev server → http://localhost:5200 (ver vite.config.ts)
npm run build    # TypeScript check + Vite build
npm run lint     # ESLint
```

## Tech Stack

React 18 + TypeScript + Vite | React Router v6 | Redux Toolkit | Material Tailwind v2 + Tailwind v4 | Lucide icons | react-hook-form | Axios | react-helmet-async

## Project Structure

```
src/
  components/       # Shared: NavBar, PageTitle, LoadingPage, ErrorPage, etc.
  features/         # Redux slices (auth, course, subject, test, assessment, user, theme)
  hooks/            # Custom hooks (useTheme)
  lib/              # utils.ts (cn helper)
  pages/            # Route pages
    dashboard.tsx   # Main dashboard layout with all nested routes
    dashboard/
      icons.tsx     # Home icon grid (permission-filtered)
      register/     # User registration
      users/        # Admin user management
      courses/      # Course scheduling
      students/     # Pilot management
      instructors/  # Instructor management
      instructorCourses/ # Instructor dashboard (my courses, schedule, groups, attendance, assessments, tests)
        tabs/       # Tab components for instructor course detail
      config/       # Course/subject/lesson/test config
      assessment/   # FSTD/ATD evaluations
      test/         # Exams/tests
      reports/      # Reports & suggestions
      suggestions/  # SuggestionDialog, SuggestionListDialog
  services/
    axios.ts        # Axios instance with Bearer token interceptor
    permissionsValidate.ts
  types/
    utilities.d.ts  # All TypeScript interfaces
  store.tsx         # Redux store + persist config
```

## Dashboard Routes

| Path | Component | Permission |
|------|-----------|------------|
| `/` | Icons | all |
| `users` | UsersTable | staff |
| `register` | Register | any |
| `courses` | GeneralCourses | staff |
| `my-courses` | StudentCourses | student |
| `students` | TableStudents | staff |
| `instructors` | TableInstructors | staff |
| `config` | GeneralConfig | staff |
| `config/course/:id` | CourseDetail | staff |
| `config/test/:id` | TestList | staff |
| `assessment` | GeneralAssessment | instructor |
| `course_assessment/:id/:course_id` | DetailAssessment | instructor |
| `test` | GeneralTest | student, instructor |
| `new_test/:id/:course_id/:test_id` | NewTest | student, instructor |
| `review_test/:CST_id/:test_id/:course_id/:CS_id/:user_id` | ReviewTest | student, instructor |
| `new_course/:id/:course_id` | NewCourse | staff |
| `view_course/:id/:course_id` | ViewCourseStudentSchedule | staff, instructor, student |
| `my-instructor-courses` | MyInstructorCourses | instructor |
| `reports` | Reports | super_user |

## Key Patterns

- **All MT components** (including `Button`) need `placeholder={undefined}` and `onPointerEnterCapture={undefined} onPointerLeaveCapture={undefined}` — with @types/react 18.3 these props are **required** by the MT Button type; `undefined` value causes no React DOM warnings
- **Switch**: el tamaño/posición del `Switch` se define una sola vez en `src/lib/materialTheme.ts` (tema pasado a `ThemeProvider` en `main.tsx`): track 44×24 (`w-11 h-6`), círculo `w-5 h-5` en `left-0.5` y `peer-checked:translate-x-full` (20 px) → queda 2 px dentro del track. No hace falta repetir `containerProps`/`circleProps` y **nunca** se debe compensar la posición con `left-6` (dejaba el círculo fuera del contenedor)
- **`ToggleSwitch`** (`src/components/ToggleSwitch.tsx`): interruptor propio (checkbox nativo estilizado con Tailwind, sin Material Tailwind) con la misma geometría que el `Switch` del tema (track `w-11 h-6` = 44×24, círculo 20×20 en `left-0.5` y `peer-checked:translate-x-5` = 2..42 px). Se usa en `assessment/detailAssessment.tsx` ("Aprobado / Por aprobar") y en `test/components/BypassMaxTriesSwitch.tsx`, donde el `Switch` de MT seguía pintando el círculo fuera del track. Props: `checked`/`defaultChecked`, `onChange(event)` (recibe el `ChangeEvent<HTMLInputElement>`, igual que antes), `disabled`, `id` (para `<label htmlFor>`) y `ariaLabel`; renderiza `role="switch"`
- **API**: Use `axiosGetSlice`, `axiosPostSlice`, `axiosPutSlice` from `services/axios.ts`
- **`PUT /api/users`**: usa `updateUser({ user, newPassword? })`. El thunk arma el payload con `buildUserUpdatePayload` (`src/utils/userPayload.ts`): no reenvía el hash de `password` que devuelve el GET ni los includes (`user_doc_type`, `student`, `instructor`), y solo manda `password` si `newPassword` trae una contraseña nueva. El backend ya usa `stripUnknown`, pero el front no depende de eso
- **Auth**: Token auto-injected; 403 triggers logout via Redux dispatch
- **Permissions**: `PermissionsValidate(['staff', 'instructor'])` returns boolean
- **Breadcrumbs**: `<PageTitle title="..." breadCrumbs={[{name, href}]} />` component
- **Theme**: `useTheme()` hook returns `{ theme, toggle }` with CSS variables
- **SEO**: `<SEO title="..." description="..." url="..." />` component in `src/components/SEO.tsx` — use on every public page for meta tags, Open Graph, Twitter Cards, JSON-LD structured data, and canonical URLs
- **HelmetProvider**: Wraps the app in `src/main.tsx` (required for `<SEO>` to work)
- **Título de la pestaña**: `<SEO>` setea el `<title>` solo en páginas públicas. En el dashboard, `<PageTitle title="..." />` renderiza `<DocumentTitle>` (`src/components/DocumentTitle.tsx`) y actualiza el título del documento en cada navegación SPA; la pantalla de inicio (`icons.tsx`) usa `<DocumentTitle title="Inicio" />` directamente. Ambos comparten `buildPageTitle()` de `src/lib/pageTitle.ts`, igual que `<SEO>`; sin esto, el título quedaba en "Iniciar Sesión | R.E.C.I.P." hasta recargar.
- **Sitemap**: `public/sitemap.xml` (update when adding public routes)
- **robots.txt**: `public/robots.txt`

## Adding a New Dashboard Page

1. Create component in `src/pages/dashboard/<section>/`
2. Add route in `src/pages/dashboard.tsx`
3. Add icon entry in `src/pages/dashboard/icons.tsx`
4. Add manual route in `src/components/NavBar.tsx` (`manualRoutes`)
5. Update this file and `CLAUDE.md`

## Important

- All suggestions functionality was moved from `generalCourses.tsx` to `reports/Reports.tsx` (expandable card, admin only)
- **Historial de correos** (`reports/EmailHistoryPanel.tsx`): la tabla muestra **Destinatario** (no el remitente) y **Enviado por**. `email_history.user_id` es el usuario que envió y `email_history.nombre_destinatario` (migración backend `20261205000000-add-nombre-destinatario-to-email-history.cjs`) guarda el nombre del receptor; las filas históricas quedan en `NULL`, así que el orden de resolución es `nombre_destinatario` → `email → "Nombre Apellido"` resuelto con `fetchUsers({ pageSize: -1 })` (case-insensitive) → dirección en gris/cursiva si no es un usuario del sistema. `SendEmailModal` llama `onSend(to, recipientName)`; en modo participante pasa el nombre del alumno y en envío manual `undefined` (se guarda `null`)
- **Filtro por usuario del historial de correos**: solo se renderiza si `userLogged?.is_superuser === true` (durante la suplantación es `false` y desaparece). Con `'all'` se hace `fetchEmailHistory({})` (el backend devuelve todo) y se añade la columna "Enviado por"; con un usuario concreto `fetchEmailHistory({ user_id })`. Un no admin siempre pide su propio `user_id` y el backend responde `403 { message }` si intenta leer el de otro. Los `400/401/403` del GET llegan legibles al panel porque `emailSlice` usa el mismo `backendErrorMessage` de `courseSlice`
- Redux slices use `createAsyncThunk` with automatic 403 handling
- Database IDs are numbers, route params are strings
- **Course cloning**: `POST /api/courses/clone/:course_id` (clon estructural: copia course + subject + subject_days + subject_lesson + subject_lesson_days; NO copia alumnos, schedules, asistencias, tests ni evaluaciones). Acción `cloneCourse` en `courseSlice.ts`, botón Copy en `generalConfig.tsx` con diálogo de confirmación. Ver `CONTRACTS.md` → `POST /clone/:course_id`

## Course Group Signatures

- Signatures are per-day (one signature per `course.days`) stored in `course_group_signatures` table
- Type: `courseGroupSignature` with `id`, `course_group_id`, `day_number`, `signature_url`
- State: `courseGroupSignatures: courseGroupSignature[]` in `courseGroupSlice`
- API: `POST /api/course_groups/signature` (`{ course_group_id, day_number, signature }`), `GET /api/course_groups/:id/signatures`
- UI: Collapsible day dropdowns in accordion body; `savedDays` local Set tracks saved state independently of backend

## Schedule Deletion

- Individual: `deleteSchedule(scheduleId)` → `DELETE /api/courses/schedule/:id` (`schedule.id`, not `course_student_id`)
- Bulk: `deleteAllCourseStudentSchedules(courseStudentId)` → `DELETE /api/courses/schedule/course-student/:course_student_id`
- Both cascade to `attendance` + `attendance_signature` of each `(date, day)` pair that had a schedule; the response carries `deleted_count`, `deleted_attendance_count`, `deleted_signature_count`
- UI: per-session `Trash2` in `newCourseStudentScheduleSubject.tsx`; bulk "Eliminar horarios" in `newCourseStudentSchedule.tsx` (next to Imprimir), both behind a confirm dialog
- Errors: `backendErrorMessage(error, fallback)` in `courseSlice.ts` unwraps the body (`{message}` on POST, `{error}` on the DELETE 400, plain text on 404/500) so the toast shows the real reason; the schedule thunks only handle `fulfilled`, so a failed save/delete no longer collapses the page into `ErrorPage`
- Hidden schedules: the grid only renders the first schedule of each active `(subject, subject_day)` pair inside the program, so schedules on an inactive day/subject, outside the program or duplicated are unreachable. `newCourseStudentSchedule.tsx` lists them in the amber "Horarios fuera de la grilla" section with a `Trash2` + confirm dialog (state `hiddenScheduleToDelete`); they must be deleted there, otherwise the backend answers 409 when re-scheduling that activity

## Orden de cursos (`course.row_order`)

- El orden es **manual y global** (no cuelga de otro registro), en la columna **`row_order`** `1..N`. No confundir con `subject.order` (secciones)
- `GET /api/courses` devuelve **ya ordenado** por `row_order ASC, id ASC`. **No ordenar en el cliente** (`sort` por nombre/fecha pisa el orden manual) y no hace falta retocar selects de matrícula/horarios/grupos/exámenes: todos consumen el mismo listado
- `PUT /api/courses/order` (`{ ids: [...] }` con la lista **completa**, incluidos los eliminados) es el **único** endpoint que reordena; responde el listado completo (con `course_type`/`course_level`) → el thunk `reorderCourses` reemplaza `courseList` entero, sin segundo `fetchCourses()`
- `POST /` y `POST /clone/:course_id` meten el curso al final; `PUT /api/courses` ignora `row_order`; `DELETE /:id` y `POST /:id/restore` conservan la posición (un inactivo mantiene su lugar)
- UI: flechas `ArrowUp`/`ArrowDown` solo en las tarjetas **activas** de `generalConfig.tsx`; `canReorder = !searchTerm.trim() && courseStateFilter === 'all'` porque con búsqueda/filtro los vecinos visibles no son los reales (habría que mover "salteando" ocultos). `fullIndex` se calcula sobre `courseList`, **no** sobre `filteredCourses`
- El `ButtonGroup` de las tarjetas activas se reparte en **dos filas** (`flex flex-col` + fragmento `<>` → cada `ButtonGroup` es una fila): fila 1 = Editar, Secciones, Exámenes, Clonar (con `className="flex-wrap justify-center"` para que no desborde en tarjetas estrechas); fila 2 = Subir, Bajar, Inactivar. Son dos `ButtonGroup` separados (no uno solo con `flex-wrap`) para que cada fila conserve sus bordes redondeados; al añadir/quitar botones, mantén el reparto. Las tarjetas inactivas tienen una sola fila (Clonar, Reactivar)
- Reducer `reorderCourses`: `fulfilled` reemplaza `courseList`; `rejected` solo guarda `error` (toast, no `ErrorPage`) y **no** toca `lastCreatedId` (reabriría el modal de edición)
- `row_order` es opcional en el tipo `course` y **no** se envía en create/update: el backend lo ignora

## Orden de temas (`subject_lesson.order`)

- El orden es **manual y por sección** (columna `subject_lesson.order`, `1..N`); no confundir con `subject.order` (secciones) ni con `course.row_order` (cursos)
- `PUT /api/subjects/lesson/order` (`{ subject_id, ids: [...] }` con la lista **completa** de temas de esa sección) es el **único** endpoint que reordena; reasigna `order = 1..N` y responde las lecciones ya ordenadas (`order ASC, id ASC`) → el thunk `reorderSubjectLessons` reemplaza `subjectSelected.subject_lessons` entero, sin segundo `fetchSubject()`
- Semántica tolerante: los temas de la sección que falten en `ids` no se pierden; se agregan al final conservando su orden relativo. `POST/PUT /api/subjects/lesson` **no** reordenan
- UI: flechas `ArrowUp`/`ArrowDown` por tema en `lessonDetail.tsx` (dentro del modal de sección de `config/course/:id`). `modalFormSubject.tsx` ordena una copia por `order ASC, id ASC` para pintar la lista y armar `ids` (solo cliente, no muta Redux), deshabilita la flecha del primer/último tema y bloquea el reordenamiento mientras el tema está en edición (`editLesson`), hay un `PUT` en vuelo (`movingLessonId`) o el filtro de estado esconde temas (`reorderDisabled`)
- Filtro de temas `lessonStateFilter` (`active` por defecto | `all`) en la cabecera de "Temas del módulo": con `active` solo se pintan los temas con `status = true`; si **no hay ningún** tema activo no se filtra (los inactivos quedarían inalcanzables) y el `<select>` solo aparece con mezcla de activos e inactivos (`showLessonStateFilter`). `visibleLessons` alimenta la grilla y `isFirst`/`isLast`, pero el reordenamiento sigue usando la lista completa (`orderedLessons`): con temas ocultos subir/bajar intercambiaría con un vecino invisible, así que `canReorderLessons = hiddenLessonCount === 0` y `lessonDetail` recibe `reorderDisabled`; con temas ocultos se muestra un aviso ámbar: "Para ordenar los temas selecciona el filtro «Todos los temas»…", con cuántos quedan ocultos
- Botones **en grupo** (`ButtonGroup`, `size="sm"`, `variant="outlined"`): en vista normal `[Subir | Bajar | Editar]`; en edición `[Subir | Bajar | Cancelar | Guardar]` (las flechas quedan deshabilitadas). Son dos `ButtonGroup` separados porque el número de hijos cambia (un grupo con un solo botón pierde los bordes redondeados); no metas fragmentos dentro del `ButtonGroup` (clona solo hijos directos). `handleEditLesson` devuelve `Promise<boolean>` y `lessonDetail` solo cierra la edición con `true`; `Cancelar` restaura `lessonName`/`isActive` desde `SL` y `useEffect` resincroniza ambos cuando cambia el tema
- Modal de sección: `Dialog` `max-h-[90vh] flex-col` + `DialogBody` scrollable; `Cancelar`/`Crear-Actualizar` viven en `DialogFooter` (el botón primario usa `isSubmitting`). El alta de tema usa "Agregar tema" → fila con `Input` (Enter guarda, Escape cancela) y `ButtonGroup [Guardar | Cancelar]`; `handleNewLesson`/`handleEditLesson`/`onSubmit` usan `.unwrap()` + toast con el `{ message }` del backend
- Reducer `reorderSubjectLessons`: `pending` **no** toca `status` (si lo pusiera en `loading`, `courseDetail.tsx` montaría `LoadingPage` y desmontaría el modal en cada clic); `fulfilled` actualiza `subjectSelected.subject_lessons`; `rejected` solo guarda `error` para el toast (un `400`/`404` no debe dejar la pantalla en error). La misma regla aplica a `createSubjectLesson`/`updateSubjectLesson` (sin `loading`/`failed`)
- El orden también se respeta en evaluación: `GET /api/assessment/fetchSubjectAssessment`, `GET /api/assessment/fetchAssessmentData`, la respuesta de `PUT /api/assessment/changeCourseStudentAssessmentLessonDay` y `GET /api/subjects/lesson/course/:id` **no** aplican `ORDER BY`. `assessmentSlice.ts` ordena con `sortAssessmentSubjects`/`sortSubjectLessons` (`src/utils/subjectOrder.ts`) antes de guardar en Redux (grilla, PDF y filas al calificar), y `courseAssessmentPreviewModal.tsx` hace lo mismo con la vista previa de `config/course/:id`. `lessonDetails.tsx` usa `key={SL.id}`/`key={SLE.id}` (con fallback al índice) para que React reutilice las filas al reordenar

## Secciones del curso (`courseDetail.tsx`)

- `fetchSubjects({ course_id, status: false, is_schedulable: false })` trae secciones activas e inactivas; cada fila muestra el badge "Inactivo" y fondo gris cuando `subject.status === false`
- Filtro `subjectStateFilter` (`active` por defecto | `all`) junto a "Secciones/ Modulos": con `active` solo se pintan las secciones con `status = true`; si **no queda ninguna** activa no se filtra (las inactivas serían inalcanzables, y es donde se reactivan) y el `<select>` solo aparece con mezcla (`showSubjectStateFilter`). La cabecera resume `visibleSubjects.length` + cuántas quedan ocultas
- `visibleSubjects` alimenta la grilla, pero `handleSwitchSubject(subject, index, 'up' | 'down')` toma la vecina de `subjectList[index + delta]` (lista completa): con secciones ocultas el índice no coincide y el intercambio sería con una vecina invisible. Por eso `canReorderSubjects = hiddenSubjectCount === 0` deshabilita `ArrowUp`/`ArrowDown` y aparece un aviso ámbar bajo la cabecera: "Para ordenar las secciones selecciona el filtro «Todas las secciones»…", con cuántas quedan ocultas
- El filtro es solo visual: `sumCourseHours` (horas totales), `hoursByOrdinals` y la vista previa de evaluación siguen usando la lista completa, porque el backend también las cuenta

## Course Soft Delete (`course.status`)

- Eliminar un curso es **reversible**: `DELETE /api/courses/:id` marca `status = false` + `deleted_at`/`deleted_by` (auditoría) y no borra matrículas, horarios, asistencias, exámenes, evaluaciones ni grupos
- Predicado: **Eliminado ⇔ `Number(course.status) === 0`** (`isCourseDeleted` en `src/utils/courseStatus.ts`). `deleted_at` solo informa cuándo; no lo uses como condición
- Vocabulario: la UI dice **Inactivar / Inactivo / Reactivar**; el código y la API conservan `delete` / soft delete (`deleteCourse`, `restoreCourse`, `isCourseDeleted`, `deleted_at`). No renombres esos identificadores: los `PATCH/POST` del backend y los audit fields hablan de delete
- `fetchCourses({ include_inactive: true })` solo en `generalConfig.tsx` (`GET /api/courses?include_inactive=true`). El resto de pantallas llaman `fetchCourses()` y el backend oculta los eliminados
- Thunks `deleteCourse(id)` (`DELETE`) y `restoreCourse(id)` (`POST /:id/restore`) **actualizan** el curso en `courseList`, no lo quitan: en Configuración debe seguir visible para poder reactivarlo. Sus reducers `rejected` no tocan `status` (toast, no `ErrorPage`) ni `lastCreatedId` (no reabrir el modal)
- `generalConfig.tsx`: tarjeta atenuada + badge "Inactivo", sin Editar/Secciones/Exámenes (responden `409`), con Clonar (el clon nace activo) y Reactivar/Inactivar. Diálogos de confirmación independientes (`courseToDelete`/`courseToRestore`). El filtro `courseStateFilter` (`all` | `active`, **por defecto `active`**) alterna "Todos los cursos" / "Solo activos" en cliente, junto al buscador por nombre/código; no toca el backend porque la lista ya llega con `include_inactive`. Con el default `active` las flechas de reordenamiento (§ *Orden de cursos*) arrancan deshabilitadas: `canReorder = !searchTerm.trim() && courseStateFilter === 'all'`, y se muestra la pista "Cambia el filtro a «Todos los cursos» para reordenar"; los cursos inactivos siguen accesibles cambiando el filtro a `all` (ahí se reactivan)
- `modalFormCourse.tsx` **no envía `status`**: `POST` lo ignora (nace activo) y `PUT` lo omite, así que conserva la auditoría; mandarlo al editar reactivaría un curso eliminado. Tipo `coursePayload` (`Omit<course,'status'> & {status?: boolean}`) documenta esa intención
- `courseDetail.tsx` y `testList.tsx` muestran un banner ámbar y deshabilitan la creación/edición cuando el curso está eliminado (`POST/PUT` de subjects y tests responden `409`): en secciones se bloquean `+`, switches de día, lápiz y orden; en exámenes se ocultan "Agregar examen"/"Subir Excel" y `TestParams`/`QuestionTest` reciben `disabled`. El historial sigue visible
- Un curso eliminado **bloquea creaciones nuevas** (`409` JSON `{ message }`) pero permite ver/cerrar lo existente: no filtres pantallas de historial, reportes ni asistencias por `course.status`
- Errores: todos los thunks de curso usan `backendErrorMessage`, así el `409`/`404` llega legible al toast

## Horas totales del curso (`course.hours`)

- `hours` es **derivado**, no se edita a mano: el backend lo calcula en `calculateCourseTotalHours` al crear/editar el curso, al clonarlo, al crear/editar secciones y al activar/desactivar un día (`POST /api/subjects/subjects_days`). `POST`/`PUT /api/courses` **descartan** el `hours` que mande el cliente y responden el valor recalculado
- Regla única para **Escuela en Tierra (1)** y **Entrenamiento (2)**: `Σ(subject.hours × días activos de la sección)`. No hay `8 × días/sesiones` ni excepción por `course_level`; `days`/`sessions` solo definen el tamaño del programa, no la carga horaria. Cambiar las horas de una sección o activar/desactivar un día sí mueve el total
- `courseDetail.tsx` replica la regla con `sumCourseHours` solo para reflejar el total sin esperar al `PUT`. No calcula hasta que `fetchSubjects` termina **para ese curso** (`subjectsCourseId`), porque `subjectList` arranca vacío y puede contener las secciones del curso anterior; si el total difiere del guardado dispara `updateCourseHours` (`PUT /api/courses`, sin overlay). El aviso ámbar de 0 h también espera a `subjectsReady`
- `modalFormCourse.tsx` solo muestra el valor persistido (input `disabled`); un curso nuevo arranca en 0 hasta que tenga secciones
- Cursos sin secciones o con `subject.hours = 0` quedan en **0 h** (es el resultado correcto de la regla). No hay fallback a `8 × días`
- `hoursByOrdinals` (en `courseDetail.tsx`) suma por día y marca en rojo los días con más de 8 h
- Los PDFs y listados (`PDFCourseScheduleDocument`, `AttendanceListPDF`, `viewCourseStudentSchedule`, `newCourseStudentSchedule`, `myInstructorCourseDetail`) solo leen `course.hours`; no recalculan

## Instructor Dashboard (`my-instructor-courses`)

Single general page for the instructor. There is **no** per-course detail route anymore: the tabs live inside `myInstructorCourses.tsx` and every request is oriented to the logged-in instructor, not to a `course_id`:

- `tabs/instructorShared.ts` — shared types/helpers (`courseIdOfSchedule`, `hasRealSession`, `buildSessions`, `buildRoster`, `buildCourseCatalog`, `draftKeyOf`, `sessionKey`, `isTheoreticalCourse`, `GROUPS_PAGE_SIZE`)
- Every tab takes `{ instructor_id, courses?, courseId? }`. `instructor_id` is the only thing sent to the API; `courseId` is a **client-side screen filter** coming from the course selector at the top. `courses` is the full catalog (`GET /api/courses/` from `fetchCourses()`) used to resolve each row's program (`days`/`sessions`) and `course_type`
- `InstructorScheduleTab` → `GET /api/instructor/schedule/:instructor_id`, grouped by course and then by `subject_day.day`
- `InstructorGroupsTab` / `InstructorSignaturesTab` → `GET /api/course_groups?instructor_id` (`pageSize: 500`). Never send `course_id` together with `instructor_id`: the repository replaces the filter with the instructor's course list
- `InstructorAttendanceTab` → builds one `InstructorAttendanceCourseSection` per course (see below)
- `InstructorAssessmentTab` → `GET /api/instructor/assessments?instructor_id`
- `InstructorTestsTab` → `GET /api/instructor/tests?instructor_id`
- The table row action (`Eye`) does not navigate: it selects that course in the filter and switches to the "Cronograma" tab

## Instructor Attendance Marking

- `tabs/InstructorAttendanceTab.tsx` (tab "Asistencia") loads everything by `instructor_id` and renders one `InstructorAttendanceCourseSection` per course, since the ordinal (día/sesión), the program size and the roster are per course; mixing them in one grid would mark the wrong session
- Roster: derived from `GET api/instructor/schedule/:instructor_id` and split by course. The course of a row comes from `course_student.course_id`, with `subject_day.course_id` / `subject.course_id` as fallback. Do **not** use `api/course_groups?instructor_id&course_id`: the repository overwrites the `course_id` filter with the instructor's course list, which leaks other courses' students
- Subjects: `fetchSubjects` is dispatched once per **distinct** course in the schedule (`GET /api/subjects/course/:id` is per course) so the `subject_days_id` fallback can resolve the ordinal
- Sessions: grouped by `courseId#YYYY-MM-DD#day`; the ordinal comes from `subject_day.day` with a fallback lookup on `subject_days_id`. Only rows with a **real session** reach the accordion, the roster or the history: `subject_day.status && subject.status` must be true and the ordinal must fall inside the program (`isWithinProgram` → `1..days`, or `1..sessions`). This mirrors `viewCourseStudentSchedule.tsx` and hides two kinds of phantom days that exist in the data: `subject_days` rows deactivated (`status = 0`) and `subject_days.day` greater than the course size (e.g. day 7 on a 6-day course)
- Existing records: `GET api/attendance?instructor_id` returns the attendance of **all** the instructor's courses, so every page is fetched (`pageSize: 500`, max 20 pages) and both the marking grid and the read-only "Registro de Asistencia" accordion are filtered client-side by the roster's `course_student_id`, with the accordion paginating client-side. The list response has no nested `student`/`course`, so name/code are resolved from the local roster map
- Draft key is `course_student_id#YYYY-MM-DD#day` (date alone collides when several sessions share a date); session keys carry the `courseId` prefix because the same day/session repeats across courses
- `attendances` is state in the tab but **not** an effect dependency: the sections read it from props and refresh through `onSaved={loadAttendances}`, otherwise the effect would re-trigger itself on every save
- Writes reuse `createAttendance`/`updateAttendance` with `usesSessions(course) ? { day, session_number: day } : { day }`: the backend validates `day` as required and resolves `session_number ?? day`, so both keys must be sent for session-based courses
- Courses with `course_type.id === 2` (theoretical) are dropped entirely, same rule as `viewCourseStudentSchedule.tsx`

## Exámenes: lista en `config/testList.tsx`

- El examen **activo** se pinta primero: `orderedTestList` ordena una copia de `test.testList` por `status` (`sort` estable, los inactivos conservan el orden del backend). El orden es solo visual; `testActive`, `ExcelUploadComponent` y `LinkTestModal` siguen usando la lista original
- Filtro de estado `testStateFilter` (`active` por defecto | `all`), solo visible si hay un activo (`hasActiveTest`). Con `active` la lista muestra únicamente el examen activo; sin activo **no se filtra** (`visibleTests === orderedTestList`), porque todos están inactivos y quedarían inalcanzables
- Consecuencia: al activar otro examen (o al inactivar el único) la lista cambia sola, pero el filtro no se resetea; el `<select>` desaparece mientras no haya activo y reaparece con el examen nuevo. Las tarjetas usan `key={test.id}` (no el índice) para no reutilizar el estado local de `TestParams` al filtrar/ordenar
- **Borrado por categoría** (`config/questionTestList.tsx`, ruta `config/testQuestion/:course_id/:test_id/:question_type_id/:test_question_type_id`): el botón de papelera y `setConfirmDeleteAll` borran solo las preguntas de la categoría visible. `deleteQuestionsByTest({ test_id, question_type_id, test_question_type_id })` agrega ambos ids como query params al `DELETE /api/test/questions/by-test/:test_id`; **nunca despachar sin ellos** desde esta pantalla, porque sin filtros el back borra todo el examen (el handler y el `disabled` del botón lo guardan). El reducer `fulfilled` vacía `questionList` (es solo la lista de esa categoría) y `rejected` no pone `status = 'failed'` para que un `409` por intentos llegue como toast y no como `ErrorPage`

## Exámenes: reabrir un intento (`/dashboard/test`)

- El **administrador** (`auth.user.is_superuser`) reabre un intento ya presentado desde `ExamsModal.tsx`: botón `RotateCcw` "Reabrir", visible solo si `cst.finished === true`, con diálogo de confirmación renderizado como **hermano** del Dialog principal (un `Dialog` dentro de otro duplica el overlay y bloquea los botones). El padre (`generalTest.tsx`) hace `dispatch(reactivateCourseStudentTest(cst.id))` + toasts.
- `reactivateCourseStudentTest` → `POST /api/test/courseStudentTest/:course_student_test_id/reactivate` (admin-only; contrato en el `CONTRACTS.md` del backend). Deja el intento en `finished = false`, `score = null`, `approve = null`. **No** activa `test.status`: se reabre el intento, no la definición del examen. Idempotente.
- Reducer `fulfilled`: actualiza en sitio `studentTestList` (badge → "En progreso", el botón "Reabrir" desaparece) sin refetch.
- Intento abierto ⇔ **`finished === false`**. La API lo serializa como `boolean` real (columna `tinyint(1)` con `DataTypes.BOOLEAN` en el modelo): no compares con `0`/`1`. Verificado tanto en `GET /api/test/student/:id` como en `course_student_tests[]` de `GET /api/courses/coursesStudents`.
- `TestListItem.tsx`: `openTest = (CL.course_student_tests ?? []).filter((t) => t.finished === false).slice(-1)[0]`; `canContinue = selfUser && !!openTest`. Ese flag **ignora** la ventana de 2 h del horario y el tope de `max_attempts`, que siguen aplicando a "Iniciar examen".
- `TestListItemActions.tsx`: `canResume = canContinue && !!openTest && !isGeneratingTest` → botón y menú "Continuar examen" (`PlayCircle`); `canStart = active && !isGeneratingTest` → "Iniciar examen" (`Pencil`). Ambos entran por `startOrResumeTest()`.
- `generalTest.tsx` → `continueCourseStudentTest(CS, cst)`: dispatch de `fetchSubjects` / `fetchCourse` / `fetchCourseStudent` + `fetchCourseStudentTest(cst.id)` + `fetchTest(cst.test_id)` y navega a `new_test/...` con `state: { resume: true }`. **No pasa por `POST /test/courseStudentTest/:course_student_id`**: ese endpoint exige examen activo y, fuera de la ventana de 2 h, crearía un intento nuevo (preguntas distintas y respuestas en blanco).
- `newTest.tsx` es solo el **cascarón** de la ruta: resuelve intento/examen/horario, aplica los guards y renderiza `<ExamRunner key={cst.id}>`. `isResume = location.state?.resume` omite el redirect de 2 h (`horas < 0 || horas > 2`). El `Countdown` se mantiene anclado al **horario original** del examen (decisión de producto) y nunca arranca en el pasado: si la hora ya pasó, corre al día siguiente.
- Las respuestas previas se precargan en `buildInitialAnswers` (servidor + borradores locales), no en los componentes de pregunta: al reanudar el alumno ve sus respuestas. Al finalizar, `POST /courseStudentTestEnd` recalcula `score`/`approve` del intento y de la matrícula.
- El alumno debe **refrescar** `/dashboard/test` para ver el intento reabierto: `courseStudentList` solo se pide al montar o al cambiar de página.
- `handleBeforeUnload` / `unload` / `popstate` viven en `ExamRunner` y finalizan el intento al abandonar la página: cerrar la pestaña después de reanudar vuelve a cerrar el intento y hay que reabrirlo otra vez.
- Reabrir **no** sirve para matrículas sin intentos: si `course_student_test` está vacío o el examen está inactivo (`test.status = 0`), primero hay que activar el examen e iniciar el intento.

## Monitoreo en vivo de exámenes (solo admin, `/dashboard/test`)

- Entrada: bloque azul "Supervisión en tiempo real" + botón **Monitoreo en vivo** en `generalTest.tsx`, visible solo con `auth.user.is_superuser` (durante la suplantación desaparece). Abre `components/TestMonitoringDialog.tsx`.
- Es **solo lectura** y usa los endpoints admin ya existentes (no hay cambios de backend):
  - `GET /api/test/reports/tests` para el selector de exámenes (se apoya en el `testList` de `testReportSlice`; **solo exámenes activos** `test.status === true`, ordenados por `attempt_count` DESC y luego `code`; preselecciona el activo con más intentos). Si no hay exámenes activos el modal lo indica y remite a Configuración.
  - `GET /api/test/reports/tests/:test_id/monitoring/attempts` con **polling cada 5 s** (`POLL_MS`). `active_only: true` por defecto ("Solo en curso"); al desactivarlo se muestran los últimos 100 (`pageSize: 100`, orden `updated_at DESC` del backend) y, si hay más, un aviso que remite a Reportes → Exámenes.
  - `GET /api/test/reports/tests/:test_id/monitoring/attempts/:course_student_test_id` para el detalle del intento abierto, también cada 5 s; el polling **se detiene** cuando `finished === true`.
- Thunks y estado en `testReportSlice`: `fetchMonitoringAttempts` / `fetchMonitoringAttempt` escriben en `monitoring` / `monitoringAttempt` con `monitoringStatus` / `monitoringAttemptStatus` / `monitoringError`, **separados** del `attempt`/`status` del reporte de resultados. `pending` no pisa el status cuando ya hay datos (evita que la tabla parpadee a "cargando" cada 5 s) y `rejected` conserva lo último bueno + el mensaje. `clearTestMonitoring` se dispara al abrir y al cerrar el diálogo; `clearMonitoringAttempt` al cambiar de examen o volver a la grilla.
- Grilla: alumno (nombre + email), intento (`attempt_code` / `#attempts`), última respuesta (`last_answer_at`), progreso (`answered_count/total_questions` + barra con `progress_percent`), estado (En curso / Finalizado) y "Ver respuestas".
- Detalle: cabecera con alumno, intento, hora de inicio, badge de estado y progreso derivado de las **preguntas del detalle** (el payload de detalle no trae `answered_count`/`progress_percent`); filtro "Solo respondidas"; `ReportQuestionCard` por pregunta (tipo, respuesta correcta, respuesta del alumno, `result`, `points_scored`).
- **Mientras `finished === false`, `result`/`points_scored` son preliminares**: se marcan con `(prelim.)` y un banner ámbar lo explica; al finalizar el intento el polling se detiene y la nota pasa a definitiva. Las preguntas sin responder muestran `—` en la respuesta y en los puntos (no `0`).
- `ReportQuestionCard` (`test/components/`) es la tarjeta compartida con el reporte de resultados (`reports/TestReportDetailDialog.tsx`); recibe `answered`/`preliminary` opcionales y conserva el número original de la pregunta aunque se filtre.

## Tomar un examen (`new_test/:id/:course_id/:test_id`)

La pantalla se partió en una capa `src/pages/dashboard/test/exam/` porque el objetivo es que **ninguna respuesta se pierda**. `newTest.tsx` ya no guarda nada: solo resuelve el contexto y aplica guards.

- `newTest.tsx` (cascarón): `LoadingPage`/`ErrorPage` según `test.status`; `<Navigate to="/dashboard/test" replace>` si falta `course.courseStudent`, no hay schedules, falta `courseStudentTestSelected`/`testSelected`, está fuera de la ventana de 2 h (salvo `isResume`) o `isAttemptFinishedHere(cst.id)`. Si el examen no tiene preguntas muestra una tarjeta ámbar que bloquea la rendición (no un examen vacío). El horario se parsea por partes (`date`/`hour` con formatos explícitos, WebKit) y se ancla en el schedule **más reciente que ya empezó** (en modo sesiones varias comparten fecha).
- `exam/ExamRunner.tsx` es el único dueño del intento: respuestas, temporizador (`Countdown` → `active`), cierre, diálogos (confirmación, guardado bloqueado, resultado) y handlers de salida. Fuerza tema claro mientras se rinde y lo restaura al desmontar.
- `exam/useExamAnswers.ts` es la **cola de guardado**: un solo `POST` en vuelo a la vez (el backend hace `findOne` + `create`, no es upsert atómico: dos POST simultáneos de la misma pregunta duplican la fila), debounce de 500 ms, reintento con backoff (`2s·2^n` hasta 15 s), reintento al volver `online`/`visibilitychange` y latido cada 20 s. `flush(n)` vacía la cola y devuelve si quedó limpia; `getPendingAnswers()` alimenta el guardado síncrono del `unload`.
- `exam/answerUtils.ts` centraliza el formato de `resp` (1/3 = id string, 2 = `[{id, check}]`, 4/5 = `string[]`), el parseo **defensivo** (`safeParseJson`: un `resp` corrupto ya no rompe la pantalla), el borrador en `localStorage` (`recip:exam-draft:v1:<cst_id>`) y `flushAnswersSync` / `endCourseStudentTestSync` (XHR síncrono con `Authorization`, solo para `unload`).
- Borradores: cada cambio se escribe en `localStorage` antes de enviarse; un borrador solo se borra cuando el `resp` enviado sigue siendo el vigente. Al cerrar con éxito se limpian **solo si no quedan pendientes** (un cierre forzado los conserva para una reapertura).
- `questionType*.tsx` son componentes **controlados** (`{ questionTest, resp, onChange, disabled }`): sin fetch propio, sin `setInterval` y sin estado duplicado. `ExamQuestionCard` está memoizado y despacha por tipo; los tipos desconocidos muestran un aviso en vez de una pregunta en blanco.
- Tipo 4 (completar): la tabla FSTD de 44 casillas se dibuja solo con `answers.length === 44` (`exam/FstdTable.tsx`, posición por dato, `input` únicos); cualquier otra cantidad usa campos numerados (`exam/TextAnswerFields.tsx`). Para 4/5 `answer.value` es la **respuesta correcta**: nunca se renderiza.
- Cierre (`finish`): guard `isEndingRef` (un solo cierre), `flush(3)` **antes** de `courseStudentTestEnd` (la nota se calcula con lo que hay en la base); si no se pudo guardar todo se abre el diálogo "No se pudieron guardar sus respuestas" con Reintentar / Finalizar de todos modos, y si falla el `POST` se muestra un banner con Reintentar. Solo se muestra el resultado cuando el cierre fue exitoso (`finishedAttempts` evita que "atrás" reabra el intento).
- Al agotarse el tiempo (`active === false`) el cierre es automático, las respuestas quedan deshabilitadas y el diálogo bloqueado ya no ofrece "Seguir respondiendo".
- `exam/ExamStatusBar.tsx`: panel `sticky` que sigue el alto real del navbar (`scrolled` a partir de 80 px: 84 px expandido / 60 px compacto) con `Countdown`, progreso, chip de estado de guardado (+ Reintentar), botón Finalizar y navegador de preguntas. **Responsive**: en móvil/tablet (`< lg`) es una barra horizontal sobre las preguntas con tiempo, progreso (`respondidas/total`), estado de guardado y Finalizar (textos cortos: `Finalizar`, `Guardadas`); **la numeración de preguntas se oculta** porque en pantallas estrechas no queda espacio. En desktop (`>= lg`) es una **columna vertical fija a la derecha** (`lg:flex lg:flex-col`, 272 px, `lg:order-2`) junto a las preguntas (`lg:order-1 lg:flex-1`), con la numeración siempre visible (`hidden lg:block`, `max-h-[45vh]`). La barra publica su altura en `--exam-bar-offset` (en desktop solo el navbar, porque no tapa la pregunta) y las tarjetas la usan como `scroll-margin-top`, así el salto a una pregunta nunca queda tapado. La tabla FSTD (860 px mínimos) se desplaza en horizontal dentro de su tarjeta y muestra un aviso en móvil. Todos los elementos del examen son **sin bordes**: superficies `bg-white` + sombra suave, inputs `bg-slate-100` + `focus:ring`, opciones y navegador con tintes de fondo (`bg-sky-100` seleccionado, `bg-slate-100` normal) y tabla FSTD con filas alternas.
- **Puntos por pregunta = `test_question_type.value`**, no `question_type.value`. El backend califica con `answer.question.test_question_type.value` (`evaluateAnswers` en `src/controller/test.js`) y cada examen puede configurar un valor distinto para el mismo tipo (ej. tipo 1 con `test_question_type.value = 2` y `question_type.value = 1`). `GET /test/courseStudentTest/:id` **no** incluye `test_question_type` en la pregunta, así que el máximo se resuelve por `question_type_id` contra `testSelected.test_question_types` (fallback: `question.test_question_type?.value` → `question_type.value` → `0`). Lo aplican `resultsTestPdf.tsx` (`maxScoreOf()` + `Puntaje :score/max`) y `reviewItemList.tsx` (prop `testTypes` que pasa `reviewTest.tsx`); por eso `seeReults` en `generalTest.tsx` hace `fetchTest(testData.test_id)` antes de imprimir: sin los `test_question_types` el PDF imprimiría `2/1` en vez de `2/2`.

## Calificaciones de evaluación: borrar (`course_student_assessment_lesson_day`)

- Endpoint: `DELETE /api/assessment/courseStudentAssessmentLessonDay` con query `id` (un detalle puntual) o `course_student_assessment_day_id` (todos los del día). Al menos uno es obligatorio; borrado **físico** (la tabla no tiene `status`). Responde `{ success, deleted, ids }`. Ver `CONTRACTS.md` → *DELETE /courseStudentAssessmentLessonDay*.
- Thunk `deleteCourseStudentAssessmentLessonDay({ id?, course_student_assessment_day_id? })` en `assessmentSlice.ts`; arma el query con `URLSearchParams` y usa `backendErrorMessage` (el backend responde `{ error }` en el `400`/`404`) para que el toast muestre el motivo real.
- Reducer `fulfilled`: filtra los `ids` devueltos de `subjectList` (`subject_lessons → subject_lesson_days → course_student_assessment_lesson_days`) sin refetch. `pending` no toca `status` y `rejected` solo guarda `error` (si marcara `failed`, `detailAssessment.tsx` montaría `ErrorPage`).
- UI en `lessonDetails.tsx`: `Trash2` por tema (solo si hay detalle guardado) y botón "Limpiar calificaciones del día" (solo si el día tiene detalles). Ambos con `Dialog` de confirmación y ocultos cuando `disabled` (día bloqueado por firmas/takeoff/landing; el superusuario puede desbloquear con "Editar").
- `scoreDetail.tsx` mantiene estado local optimista para los radios, pero lo resincroniza desde el detalle cuando cambia su `id` (incluye pasar a `undefined` al borrar), así los radios se vacían sin refetch. Los `Radio` están **controlados** (`checked={score === N}`): con `defaultChecked` el navegador conservaba la opción marcada tras el borrado hasta remontar el componente. El `score_average`/`course_score_average` del encabezado solo se recalculan al recargar (igual que al editar una nota).

## Firmas de evaluación en Cloudinary (`course_assessment/:id/:course_id`)

- El backend sube a `CLOUDINARY_SIGNATURES_FOLDER` (`firmas_beta` en beta, `firmas` por defecto) con `public_id = signature_<slot>_<CSAD_id>` y `format: 'webp'`. El front **no** debe construir `firmas/firmas/signature_N_*` (daba 404 aunque el POST funcionara): usa `signaturePublicId()` / `signatureUrl()` de `src/lib/utils.ts`, que leen `VITE_CLOUDINARY_SIGNATURES_FOLDER` (definida en `.env`; documentada en `.env.example`). `detailAssessment.tsx` usa el mismo helper para el PDF (`getCloudinaryPngBase64`).
- `saveSignatures` devuelve `{ success, data: { studentSignatureUrl, instructorSignatureUrl, fcaaSignatureUrl } }`. El reducer `fulfilled` guarda esas URLs reales en `assessment.signatureUrlsByCsad[CSAD_id]` y `useCsadSignatures.ts` las prefiere sobre la URL construida. Así se ven las firmas minutos después de guardar y al volver a entrar en la misma sesión.
- Los reducers de `saveSignatures` **no** tocan `status`: `pending` solo marca `signatureStatus = 'saving'` (si pusiera `loading`, `detailAssessment.tsx` montaría `LoadingPage` y desmontaría el formulario a mitad del POST) y `rejected` solo guarda `error` para el toast (si pusiera `failed`, montaría `ErrorPage`). `CSAD_form.tsx` muestra toast de éxito/error y usa `updatedCSAD.id` (nunca `-1`) como `CSAD_id`.
- `detailAssessment.tsx` lee `useParams()`: con `course_assessment/81/27`, `81` es `course_student_id` y `27` es `course_id`. Redux no persiste `assessment`, así que al abrir la URL directo/recargar no hay evaluación seleccionada: se busca el `course_student_assessment.id` en `GET /api/courses/coursesStudents?course_id=27` y se dispara `fetchAssessmentData` antes que `fetchCourseStudentAssessmentDay`. El efecto del día se salta mientras `CSA_id === -1`; eso evita el 500 previo con todos los IDs en `-1` que bloqueaba el guardado de firmas.

## Paginación compartida (`state.courses.currentPage`)

- `currentPage`, `pageSize`, `totalPages` y `totalItems` viven en `courseSlice` y los escriben `fetchCoursesStudents`, `fetchCoursesStudentsByInstructor`, `fetchMyCoursesStudents` y `fetchCoursesStudentsTests`. El listado de matrículas es uno solo, así que data y totales se reutilizan entre pantallas (montadas de a una), pero **la página no debe compartirse**.
- `generalAssessment.tsx` (`/dashboard/assessment`) y `generalTest.tsx` (`/dashboard/test`) usan paginación propia: `active` local que arranca en 1, piden siempre `currentPage: 1` al montar y usan `fixedPageSize = 10`. Antes leían `course.currentPage`/`course.pageSize`, así que entrar desde la página 3 de `/dashboard/courses` pedía la página 3 de evaluaciones/exámenes (y heredaba el `pageSize` 5 de cursos).
- `generalCourses.tsx` y `StudentCourses.tsx` ya piden página 1 al montar (`fetchWithFilter(1)`); su `useEffect(() => setActive(currentPage))` solo sincroniza el indicador con la respuesta (en cursos además resetea el indicador al cambiar de filtro).
- Consecuencia intencional: la posición de página no se recuerda al cambiar de pantalla (cada una arranca en 1). Para recordarla por pantalla habría que separar el estado por feature; no reutilizar `course.currentPage`.

## Suplantación de usuarios (impersonate)

- Entrada: botón «Suplantar» en `usersTable.tsx`, **solo** si `auth.user.is_superuser === true` (se oculta para uno mismo y para otros admins; usuarios inactivos sí se pueden suplantar). Confirmación en un `Dialog` hermano del modal de usuario.
- `impersonateUser(id)` → `POST /auth/impersonate/:user_id` con el token del admin, sin body y **sin contraseña**. El thunk guarda la sesión original antes de sobreescribir nada.
- `auth.token`/`auth.user` pasan a ser el usuario destino (JWT de 1 h). `auth.impersonation` guarda `{ token, user, originalToken, originalUser, targetId, adminId, targetName, expiresIn, expiresAt, expired }`.
- **El admin nunca se pierde**: `store.tsx` tiene un transform de redux-persist que, mientras hay suplantación, sigue escribiendo `token`/`user` originales en localStorage y no persiste `auth.impersonation`. El estado de suplantación se espeja en **sessionStorage** (`utils/impersonationSession.ts`) y `ImpersonationBootstrap` lo re-aplica tras la rehidratación. Al cerrar el navegador muere la suplantación y queda la sesión admin.
- `ImpersonationBanner` (montado en `App.tsx`) muestra «Estás viendo como X · 1 h» y el botón «Salir de la suplantación» → `exitImpersonation()` restaura token/user originales y hace `location.assign('/dashboard')` para invalidar cachés que filtran por `user.id`. El backend **no revoca** el JWT temporal.
- El interceptor de `services/axios.ts` **nunca hace logout durante la suplantación**: en 401 o 403 con error JWT marca `impersonation.expired` (el banner ofrece volver al admin) y no intenta `/auth/refresh`. Las validaciones del propio `impersonate` usan `skipAuthErrorHandling` para que un 403 no cierre la sesión del admin.
- Durante la suplantación `auth.user.is_superuser` es false: `RouteGuard`/`PermissionsValidate` y las acciones de admin desaparecen solas; hay que salir para usarlas.
- `PermissionsValidate` es un **hook** (`useSelector`): no llamarlo dentro de `map`/`filter` ni después de un `return` condicional. `pages/dashboard/icons.tsx` lee `auth.user` una vez con `useSelector` y usa la función pura `checkPermissions` para filtrar los íconos; si no, al suplantar a un usuario sin permisos de staff se saltan hooks y React tira `Rendered fewer hooks than expected`.


