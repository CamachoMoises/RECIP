import { question, subject } from './utilities.d';
export type dataResponseTypeAxios = {
    resp: any;
    status: number;
};
export type userDocType = {
    id: number;
    name: string;
    symbol: string;
    createdAt: string;
    updatedAt: string;
}
export type participante = {
    id: number;
    name: string;
    lastName: string;
    nro_doc: number;
    email: string;
    country: string;
    tipo: number;
};

export type searchedStudentItem = {
    student_id: number;
    name: string;
    email: string;
};

export type moduloTeoria = {
    id: number;
    name: string;
    hours: number;
}

export type courseType = {
    id: number;
    name: string;
    createdAt?: string;
    updatedAt?: string;
}
export type courseLevel = {
    id: number;
    name: string;
    createdAt?: string;
    updatedAt?: string;
}

// Resumen de curso que devuelven los endpoints de exámenes compartidos
// (`test.course`, `test.courses`): el backend solo envía estos atributos.
export type courseSummary = {
    id: number;
    name: string;
    code: string;
    color?: string | null;
}
export type subject = {
    id: number | null;
    name: string;
    order: number;
    status: boolean;
    is_schedulable: boolean;
    hours: number;
    course?: course;
    course_id: number;
    subject_days?: subjectDays[];
    subject_lessons?: subjectLesson[];
    createdAt?: string;
    updatedAt?: string;
}
export type subjectDays = {
    id: number | null;
    course_id: number;
    subject_id: number;
    day: number;
    classTime: number;
    subject?: subject;
    status: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export type subjectLesson = {
    id?: number;
    course_id: number;
    course?: course;
    subject_id: number;
    subject?: subject;
    subject_lesson_days?: subjectLessonDays[];
    name: string;
    order: number;
    status: boolean;
    createdAt?: string;
    updatedAt?: string;
}
export type subjectLessonDays = {
    id?: number;
    course_id: number;
    course?: course;
    subject_id: number;
    subject?: subject;
    subject_lesson_id: number;
    subject_lesson?: subjectLesson;
    course_student_assessment_lesson_days?: courseStudentAssessmentLessonDay[]
    subject_days_id: number;
    subject_days?: subjectDays;
    day: number;
    classTime: number;
    status: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export type test = {
    id: number;
    course_id: number;
    min_score: number;
    duration: number;
    // Dueño del examen (autoría). No decide visibilidad: un examen puede
    // estar vinculado a varios cursos vía `course_test`.
    course?: courseSummary;
    // Cursos vinculados. El backend los devuelve en `GET /tests/:course_id`
    // y `GET /test/:test_id`.
    courses?: courseSummary[];
    // `courses.length > 1`: el examen se comparte con otros cursos.
    is_shared?: boolean;
    code: string;
    status: boolean;
    test_question_types: testQuestionType[];
    createdAt?: string;
    updatedAt?: string;
}

export type testQuestionType = {
    id: number;
    amount: number;
    value: number;
    course_id: number;
    question_type_id: number;
    question_type?: questionType;
    test_id: number;
    status: boolean;
    createdAt?: string;
    updatedAt?: string;
}
export type questionType = {
    id: number;
    name: string;
    value: number;
    max_answer: number;
    createdAt?: string;
    updatedAt?: string;
}

export type question = {
    answers?: answer[];
    id: number;
    header: string;
    course_id: number;
    course?: course;
    question_type_id: number;
    question_type?: questionType;
    test_question_type_id: number;
    test_question_type?: testQuestionType;
    test_id: number;
    test?: test;
    status: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export type answer = {
    id: number;
    value: string;
    question_id: number;
    question?: question;
    test_id: number;
    test?: test;
    course_id: number;
    course?: course;
    is_correct: boolean;
    status: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export type testImportResult = {
    message: string;
    questionsImported: number;
    answersImported: number;
    skippedRows: number;
}

// El endpoint DELETE /questions/:question_id responde 204 sin body, así que se
// ecoa el id para poder limpiar el store.
export type questionDeleteResult = {
    question_id: number;
}

// Borrado masivo de todas las preguntas de un test.
export type testQuestionsDeleteResult = {
    test_id: number;
    message?: string;
    deleted_count: number;
    deleted_answers_count: number;
}

// POST /api/test/tests/:course_id/link — vincula exámenes existentes al curso
// sin duplicarlos. `tests` es el listado actualizado del curso.
export type testLinkResult = {
    course_id: number;
    linked: number[];
    skipped: number[];
    tests: test[];
}

// DELETE /api/test/tests/:course_id/link/:test_id — desvincula sin borrar el
// examen, sus preguntas, respuestas ni intentos.
export type testUnlinkResult = {
    course_id: number;
    test_id: number;
    removed: boolean;
    tests: test[];
}

// GET /api/test/test/:test_id/courses — cursos vinculados a un examen.
export type testLinkedCourse = {
    id: number;
    name: string;
    code: string;
    color?: string | null;
    status: boolean;
    course_type_id: number;
    is_owner: boolean;
}

export type testCoursesResult = {
    test_id: number;
    owner_course_id: number;
    courses: testLinkedCourse[];
}

// POST /api/test/clone/:test_id — variante independiente del examen en otro
// curso. Devuelve el `test` clonado (shape de `GET /test/:test_id`) más el
// origen y los conteos de lo copiado. El clon siempre nace inactivo.
export type cloneTestResult = test & {
    cloned_from_test_id: number;
    test_question_types_cloned: number;
    questions_cloned: number;
    answers_cloned: number;
}

export type instructor = {
    id: number | null;
    user_id: number;
    status: boolean;
    user?: user;
    createdAt?: string;
    updatedAt?: string;
}
export type student = {
    id: number | null;
    user_id: number;
    status: boolean;
    user?: user;
    photo?: string;
    createdAt?: string;
    updatedAt?: string;
}
export type course = {
    id: number | null;
    name: string;
    tests?: test[];
    description: string;
    code: string;
    hours: number;
    days: number;
    uses_sessions?: boolean;
    sessions?: number;
    type?: number;
    level?: number;
    status: boolean;
    // Orden manual global (1..N). El backend siempre lo devuelve y ordena el
    // listado por él (`row_order ASC, id ASC`). Opcional para no romper
    // objetos `course` construidos en el front (create/update lo ignoran).
    // No confundir con `subject.order` (orden de secciones).
    row_order?: number;
    plane_model?: string;
    color?: string | null;
    // Auditoría del soft delete. Eliminado ⇔ `status === false` (o 0).
    // `deleted_at` solo dice cuándo se eliminó: no lo uses como predicado.
    deleted_at?: string | null;
    deleted_by?: number | null;
    course_type: courseType;
    course_level: courseLevel;
    createdAt?: string;
    updatedAt?: string;
}

// Payload de alta/edición de curso. `status` es opcional y NO debe enviarse:
// POST lo ignora (el curso siempre nace activo) y PUT omite el campo, así que
// la auditoría del soft delete se conserva. Mandarlo reactivaría un curso
// eliminado sin querer.
export type coursePayload = Omit<course, 'status'> & { status?: boolean };

// Resultado de POST /api/courses/clone/:course_id: el curso clonado
// (shape GET /course/:id) más los conteos de filas copiadas.
export type courseCloneResult = course & {
    subjects_cloned: number;
    subject_days_cloned: number;
    subject_lessons_cloned: number;
    subject_lesson_days_cloned: number;
}

export type schedule = {
    id?: number;
    course_id?: number;
    course_student?: courseStudent;
    course_student_id: number;
    instructor?: instructor;
    instructor_id: number | null;
    student_id: number;
    subject_days_id: number;
    subject_day?: subjectDays;
    subject_id: number;
    subject?: subject;
    date: string;
    hour: string;
    classTime: number;
    createdAt?: string;
    updatedAt?: string;
}

export type scheduleDeleteResult = {
    id: number;
    message: string;
    deleted_count: number;
    deleted_attendance_count: number;
    deleted_signature_count: number;
}

// Borrado masivo de todos los schedules de un course_student.
// El endpoint no devuelve el id de un schedule, así que se ecoa el
// course_student_id para poder limpiar el store.
export type courseStudentScheduleDeleteResult = {
    course_student_id: number;
    message: string;
    deleted_count: number;
    deleted_attendance_count: number;
    deleted_signature_count: number;
}

export interface breadCrumbsItems {
    name: string;
    href: string;
    parametros?: [];
}
export type StatusParam = {
	status?: boolean;
	pageSize?: number;
	currentPage?: number;
};

export type paginatedResponse<T> = {
	data: T[];
	totalItems: number;
	currentPage: number;
	pageSize: number;
	totalPages: number;
};
export interface user {
    doc_number: number;
    email: string;
    id: number | null;
    is_active: boolean;
    is_staff: boolean;
    is_superuser: boolean;
    last_name: string;
    name: string;
    student?: student | null;
    instructor?: instructor | null;
    password?: string;
    phone: string;
    rank?: string | null;
    photo?: string;
    country_name?: string;
    flag: string | null;
    uuid: string | null;
    user_doc_type_id?: number;
    user_doc_type?: userDocType;
    createdAt?: string;
    updatedAt?: string;
}

export type courseGroupSignature = {
    id: number;
    course_group_id: number;
    day_number: number;
    signature_number: number;
    signature_url: string;
    createdAt?: string;
    updatedAt?: string;
}

export type courseGroup = {
    id: number;
    title: string;
    code: string;
    user_code: string | null;
    date: string | null;
    course_id: number | null;
    course?: course | null;
    course_students?: courseStudent[];
    course_group_signatures?: courseGroupSignature[];
    status: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export type signatureGroupStudent = {
    id: number;
    code: string;
    student: { name: string | null; last_name: string | null };
}

export type signatureGroupCourse = {
    id: number;
    name: string;
    code: string;
    uses_sessions?: boolean;
    days?: number;
    sessions?: number;
    course_type?: { id: number; name: string } | null;
    course_level?: string | null;
}

export type signatureGroup = {
    course_group_id: number;
    title: string;
    code: string;
    course: signatureGroupCourse | null;
    course_students?: signatureGroupStudent[];
    days: number[];
    signatures?: courseGroupSignature[];
}

export type courseStudent = {
    id: number;
    course_group_id?: number | null;
    course_id: number;
    course?: course
    student_id: number | null;
    course_student_tests?: courseStudentTest[];
    course_student_assessment?: courseStudentAssessment;
    student?: student;
    type_trip: number;
    license: number;
    schedules?: schedule[];
    regulation: number;
    date: string | null;
    score?: number;
    approve?: boolean;
    code: string;
    highest_score?: number;
    status?: boolean;
    max_attempts: number | null;
    instructor_code?: string;
    client?: string;
    courseGroupId?: number | null;
    courseGroup?: courseGroup | null;
    createdAt: string;
    updatedAt: string;
}

export type courseStudentTest = {
    id: number;
    course_id: number;
    course?: course;
    score: number;
    approve?: boolean;
    test_id: number;
    test?: test;
    attempts: number;
    course_student_id: number;
    course_student_test_questions?: courseStudentTestQuestion[];
    course_student?: courseStudent;
    date: string;
    student_id: number;
    student?: student;
    code: string;
    status: boolean;
    finished: boolean;
    createdAt: string;
    updatedAt: string;
}

export type courseStudentTestQuestion = {
    id: number;
    course_student_test_id: number;
    course_student_test?: courseStudentTest;
    course_student_test_answer?: courseStudentTestAnswer;
    course_student_id: number;
    student_id: number;
    student?: student;
    course_student?: courseStudent;
    question_id: number;
    question?: question;
    Answered: boolean;
    test_id: number;
    test?: test;
    course_id: number;
    course?: course;
    createdAt: string;
    updatedAt: string;
}

export type courseStudentTestAnswer = {
    id?: number;
    course_student_test_id: number;
    course_student_test?: courseStudentTest;
    course_student_test_question_id: number;
    course_student_test_question?: courseStudentTestQuestion;
    course_student_id: number;
    course_student?: courseStudent;
    question_id: number;
    question?: question;
    resp: string;
    test_id: number;
    score?: number;
    test?: test;
    student_id: number;
    student?: student;
    course_id: number;
    course?: course;
    createdAt?: string;
    updatedAt?: string;
}

export type courseStudentAssessment = {
    id?: number;
    course_id: number;
    course?: course;
    student_id: number;
    student?: student;
    course_student_id: number;
    course_student?: courseStudent;
    CourseStudentAssessmentDays?: courseStudentAssessmentDay[],
    score: number;
    approve: boolean;
    date: string;
    code: string;
    status: boolean;
    finished: boolean;
    comments: string;
    course_score_average?: number;
    createdAt?: string;
    updatedAt?: string;
}

export type CsadInputs = {
	airport: string;
	airstrip: string;
	elevation: number;
	meteorology: string;
	temperature: number;
	qnh: string;
	wind: string;
	weight: number;
	flaps: string;
	power: string;
	takeoff: number;
	landing: number;
	takeoff_day: number;
	takeoff_night: number;
	landing_day: number;
	landing_night: number;
	landing_precision: number;
	landing_non_precision: number;
	landing_gps: number;
	landing_circuit: number;
	landing_visual: number;
	training_time: number;
	check_time: number;
	ifr_time: number;
	vfr_time: number;
	type: string;
	seat: string;
	comments: string;
	consent: boolean;
};

export type CsadFieldConfig = {
	name: Extract<keyof CsadInputs, string>;
	label: string;
	requiredMessage?: string;
	numericPattern?: boolean;
	valueAsNumber?: boolean;
	min?: number;
	step?: string;
	placeholder?: string;
};

export type CsadFormFieldProps = {
	register: UseFormRegister<CsadInputs>;
	errors: FieldErrors<CsadInputs>;
	control?: Control<CsadInputs>;
	isFormDisabled: boolean;
	lockedClass: string;
	lockedLabelClass: string;
};

export type courseStudentAssessmentDay = {
    id?: number;
    course_id: number;
    course?: course;
    student_id: number;
    student?: student;
    course_student_id: number;
    course_student?: courseStudent;
    course_student_assessment_id: number;
    course_student_assessment?: courseStudentAssessment;
    day: number;
    airport: string;
    airstrip: string;
    elevation: number;
    meteorology: string;
    temperature: number;
    qnh: string;
    wind: string;
    weight: number;
    flaps: string;
    power: string;
    takeoff?: number;
    landing?: number;
    takeoff_day?: number;
    takeoff_night?: number;
    landing_day?: number;
    landing_night?: number;
    landing_precision?: number;
    landing_non_precision?: number;
    landing_gps?: number;
    landing_circuit?: number;
    landing_visual?: number;
    training_time?: number;
    check_time?: number;
    ifr_time?: number;
    vfr_time?: number;
    type?: string;
    score_average?: number;
    seat: string;
    comments: string;
    createdAt?: string;
    updatedAt?: string;
}

export type courseStudentAssessmentLessonDay = {
    id?: number;
    course_id: number;
    course?: course;
    student_id: number;
    student?: student;
    course_student_id: number;
    course_student?: courseStudent;
    course_student_assessment_id: number;
    course_student_assessment?: courseStudentAssessment;
    course_student_assessment_day_id: number;
    course_student_assessment_day?: courseStudentAssessmentDay;
    subject_id: number;
    subject?: subject;
    subject_lesson_id: number;
    subject_lesson?: subjectLesson;
    subject_days_id: number;
    subject_days?: subjectDays;
    subject_lesson_days_id: number;
    subject_lesson_days?: subjectLessonDays;
    item: string;
    score: number;
    score_2?: number;
    score_3?: number
    day?: number;
    createdAt?: string;
    updatedAt?: string;
}

// Filtros de `DELETE /assessment/courseStudentAssessmentLessonDay`: al menos
// uno es obligatorio. `id` borra un detalle puntual y
// `course_student_assessment_day_id` todos los del día (si llegan ambos, se
// combinan).
export type courseStudentAssessmentLessonDayDeleteParams = {
    id?: number;
    course_student_assessment_day_id?: number;
}

// El endpoint responde `{ success, deleted, ids }` (borrado físico).
export type courseStudentAssessmentLessonDayDeleteResult =
    courseStudentAssessmentLessonDayDeleteParams & {
        deleted: number;
        ids: number[];
    }

export interface credentials {
    email: string;
    password?: string;
    rememberMe?: boolean;
    user?: user | null;
    token?: string | null;
}


export type suggestion = {
    id: number;
    user_id: number;
    title: string;
    description: string;
    user?: user;
    createdAt?: string;
    updatedAt?: string;
}

export interface UserState {
	userLogged: user | null;
	userSelected: user | null;
	usersList: user[];
	usersTotalItems: number;
	usersCurrentPage: number;
	usersPageSize: number;
	usersTotalPages: number;
	studentList: user[];
	studentsTotalItems: number;
	studentsCurrentPage: number;
	studentsPageSize: number;
	studentsTotalPages: number;
	instructorList: user[];
	instructorsTotalItems: number;
	instructorsCurrentPage: number;
	instructorsPageSize: number;
	instructorsTotalPages: number;
	searchedStudent: searchedStudentItem[];
	suggestionList: suggestion[];
	suggestionSelected: suggestion | null;
	status: 'idle' | 'loading' | 'succeeded' | 'failed';
	error: string | null;
}
export interface SignatureUrls {
    student?: string;
    instructor?: string;
    fcaa?: string;
}
/** Respuesta de POST /api/assessment/saveSignatures. */
export interface saveSignaturesResponse {
    success: boolean;
    message?: string;
    data?: {
        studentSignatureUrl?: string;
        instructorSignatureUrl?: string;
        fcaaSignatureUrl?: string;
    };
}
export interface CourseGroupState {
    courseGroupList: courseGroup[];
    courseGroupSelected: courseGroup | null;
    courseGroupStudents: courseStudent[];
    courseGroupSignatures: courseGroupSignature[];
    courseGroupReportList: courseGroupReportItem[];
    courseGroupReportTotalItems: number;
    courseGroupReportCurrentPage: number;
    courseGroupReportPageSize: number;
    courseGroupReportTotalPages: number;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}

export interface CourseState {
    courseList: course[];
    day: number;
    courseSelected: course | null;
    courseStudent: courseStudent | null;
    courseStudentList: courseStudent[] | null;
    scheduleList: schedule[];
    lastCourseStudentCreatedId: number | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    lastCreatedId: number | null;
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
    emailStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    emailError: string | null;
}

export interface subjectState {
    subjectList: subject[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    lastCreatedId: number | null;
    error: string | null;
    maxOrderSubject: number | null;
    maxOrderLesson: number | null;
    subjectSelected: subject | null;
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
}

export interface testState {
    testList: test[];
    questionTypes: questionType[];
    testSelected: test | null;
    questionList: question[];
    questionSelected: question | null;
    answerList: answer[];
    courseStudentTestSelected: courseStudentTest | null;
    courseStudentTestQuestionList: courseStudentTestQuestion[];
    courseStudentTestQuestionSelected: courseStudentTestQuestion | null;
    studentTestList: courseStudentTest[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    lastCreatedId: number | null;
    error: string | null;
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
}

// Sesión temporal creada por POST /auth/impersonate/:user_id.
// `originalToken`/`originalUser` son la sesión del administrador y nunca se
// sobreescriben: permiten volver sin revocar el JWT suplantado.
export interface impersonationSession {
    token: string;
    user: user;
    originalToken: string;
    originalUser: user | null;
    targetId: number;
    adminId: number | null;
    targetName: string;
    expiresIn: string;
    expiresAt: number | null;
    expired: boolean;
}

export interface impersonationResponse {
    email: string;
    user: user;
    token: string;
    impersonated_by: number;
    expires_in: string;
}

export interface authState {
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    token: string | null | undefined,
    user?: user | null;
    impersonation?: impersonationSession | null;
}
export interface assessmentState {
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    courseStudentAssessmentSelected: courseStudentAssessment | null;
    courseStudentAssessmentDayList: courseStudentAssessmentDay[];
    courseStudentAssessmentDaySelected: courseStudentAssessmentDay | null;
    courseStudentAssessmentLessonDayList: courseStudentAssessmentLessonDay[];
    courseStudentAssessmentLessonDaySelected: courseStudentAssessmentLessonDay | null;
    subjectList: subject[] | null;
    daysSubjectList: subject[] | null;
    day: number;
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
    signatureStatus?: 'idle' | 'saving' | 'saved' | 'failed';
    /** URLs reales devueltas por el backend, indexadas por CSAD id. */
    signatureUrlsByCsad: Record<number, SignatureUrls>;

}

export type attendanceStatus = {
    id: number;
    name: string;
    description?: string;
    createdAt?: string;
    updatedAt?: string;
}

export type attendanceSignatureRecord = {
    id: number;
    attendance_id: number;
    signature_url: string;
    createdAt?: string;
    updatedAt?: string;
}

export type attendance = {
    id: number;
    course_student_id: number;
    course_student?: courseStudent;
    day?: number;
    date: string;
    attendance_status_id: number;
    attendance_status?: attendanceStatus;
    comments?: string;
    signature_url?: string;
    AttendanceSignature?: attendanceSignatureRecord;
    attendance_signature?: attendanceSignatureRecord;
    createdAt?: string;
    updatedAt?: string;
}

type attendanceOrdinalBase = {
    course_student_id: number;
    date: string;
    attendance_status_id: number;
    comments?: string;
}

/**
 * El ordinal del horario va siempre en la columna `day`, y el backend exige `day`
 * en el alta (Joi `required`). Cuando el curso usa `uses_sessions` se manda además
 * `session_number` como alias, porque el repositorio resuelve `session_number ?? day`.
 * `session_number` es solo alias de entrada; el backend nunca lo devuelve en respuestas.
 */
export type attendanceOrdinalPayload = {
    day: number;
    session_number?: number;
} & attendanceOrdinalBase;

export type attendanceCreatePayload = attendanceOrdinalPayload;

export type attendanceUpdatePayload = attendanceOrdinalPayload & { id: number };

export type courseGroupReportCourse = {
    id: number;
    name: string;
    description?: string;
    code: string;
    hours: number;
    days: number;
    uses_sessions?: boolean;
    sessions?: number;
    plane_model?: string | null;
    color?: string | null;
    status: boolean;
    course_type: courseType;
    course_level: courseLevel;
}

export type courseGroupReportStudent = {
    id: number;
    user_id: number;
    status?: boolean;
    user: user;
}

export type courseGroupReportSchedule = {
    id: number;
    course_student_id: number;
    instructor_id: number | null;
    student_id: number;
    subject_id: number;
    subject_days_id: number;
    date: string;
    hour: string;
    classTime: number;
    instructor?: instructor | null;
    subject?: subject | null;
    subject_day?: subjectDays | null;
}

export type courseGroupReportAttendance = {
    id: number;
    course_student_id: number;
    day: number;
    date: string;
    attendance_status_id: number;
    comments?: string;
    attendance_status?: attendanceStatus | null;
    attendance_signature?: attendanceSignatureRecord | null;
}

export type courseGroupReportCourseStudent = {
    id: number;
    course_id: number;
    student_id: number;
    course_group_id: number;
    code: string;
    date: string | null;
    score: number | null;
    approve: boolean | null;
    type_trip: number;
    license: number;
    regulation: number;
    status: boolean;
    max_attempts: number | null;
    instructor_code: string | null;
    client?: string | null;
    student?: courseGroupReportStudent;
    course?: course;
    schedules: courseGroupReportSchedule[];
    attendances: courseGroupReportAttendance[];
}

export type courseGroupReportItem = {
    id: number;
    title: string;
    code: string;
    user_code?: string | null;
    date?: string | null;
    status: boolean;
    createdAt?: string;
    updatedAt?: string;
    course?: courseGroupReportCourse | null;
    course_group_signatures: courseGroupSignature[];
    course_students: courseGroupReportCourseStudent[];
}

export type courseGroupAttendanceReport = {
    data: courseGroupReportItem[];
    totalItems: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
}

export interface AttendanceState {
    attendanceList: attendance[] | null;
    attendanceSelected: attendance | null;
    attendanceStatusList: attendanceStatus[];
    attendanceStatusSelected: attendanceStatus | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
}

export type emailHistory = {
    id: number;
    user_id: number;
    user?: user;
    email: string;
    /** Nombre del destinatario (máx 255). `null` en filas históricas previas a la migración. */
    nombre_destinatario?: string | null;
    nombre_archivo: string;
    fecha: string;
    tipo: string;
    descripcion: string;
    modulo: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface EmailHistoryState {
    emailList: emailHistory[];
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
}

export type testReportResult = 'CORRECTA' | 'PARCIAL' | 'INCORRECTA' | 'SIN_RESPUESTA';

export type testReportCorrectAnswer = {
    id: number;
    value: string;
}

export type testReportQuestionAnswer = {
    id: number;
    value: string;
    is_correct: boolean;
    status: boolean;
}

export type testReportQuestion = {
    id: number;
    header: string;
    test_id: number;
    question_type_id: number;
    question_type?: questionType | null;
    test_question_type_id: number;
    points: number | null;
    status: boolean;
    answers: testReportQuestionAnswer[];
    correct_answer_ids: number[];
    correct_answers: testReportCorrectAnswer[];
}

export type testReportQuestionType = {
    id: number;
    question_type_id: number;
    amount: number;
    value: number;
    status: boolean;
    question_type?: questionType | null;
}

export type testReportQuestions = {
    test: test;
    question_types: testReportQuestionType[];
    total_questions: number;
    questions: testReportQuestion[];
}

export type testReportAttemptAnswer = {
    id: number;
    question_id: number;
    resp: string;
    score: number | null;
    status: boolean;
}

export type testReportAttemptQuestion = testReportQuestion & {
    course_student_test_question_id: number;
    answered: boolean;
    course_student_test_answer: testReportAttemptAnswer | null;
}

export type testReportAnsweredQuestion = testReportAttemptQuestion & {
    student_response: string;
    student_selected_ids: number[];
    student_response_raw: string;
    correct_answers_text: string;
    result: testReportResult;
    points_possible: number | null;
    points_scored: number | null;
}

export type testReportAttempt = courseStudentTest & {
    student?: student | null;
    test?: test | null;
    total_questions: number;
    questions: testReportAttemptQuestion[];
}

export type testReportAttemptAnswers = Omit<testReportAttempt, 'questions'> & {
    questions: testReportAnsweredQuestion[];
}

export type testReportRow = {
    id: number;
    course_id: number;
    code: string;
    duration: number;
    min_score: number;
    status: boolean;
    course?: courseSummary | null;
    courses?: courseSummary[];
    is_shared?: boolean;
    question_count: number;
    attempt_count: number;
}

export type testReportResultRow = {
    attempt_id: number;
    attempt_code: string;
    test_id: number;
    attempts: number;
    date: string;
    finished: boolean;
    approve: boolean;
    status: boolean;
    student?: student | null;
    course_student_id: number;
    score: number | null;
    score_computed: number | null;
    total_possible: number | null;
}

export type testReportResults = {
    data: testReportResultRow[];
    totalItems: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
    min_score: number | null;
}

// Supervisión en tiempo real (`GET /api/test/reports/tests/:test_id/monitoring/attempts`).
// El backend solo devuelve `student` (con `user`) en este endpoint; puede ser `null`.
export type testMonitoringStudent = {
    id: number | null;
    user_id: number | null;
    status: boolean;
    user?: {
        id: number;
        name: string;
        last_name: string;
        email: string;
    } | null;
}

export type testMonitoringAttempt = {
    attempt_id: number;
    attempt_code: string;
    test_id: number;
    course_student_id: number;
    attempts: number;
    date: string;
    finished: boolean;
    approve: boolean | null;
    status: boolean;
    score: number | null;
    student: testMonitoringStudent | null;
    total_questions: number;
    answered_count: number;
    pending_count: number;
    progress_percent: number;
    last_answer_at: string | null;
    started_at: string | null;
    updated_at: string | null;
}

export type testMonitoringAttempts = {
    data: testMonitoringAttempt[];
    totalItems: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
}

export interface TestReportState {
    testList: testReportRow[];
    questions: testReportQuestions | null;
    attempt: testReportAttemptAnswers | null;
    results: testReportResults | null;
    status: 'idle' | 'loading' | 'succeeded' | 'failed';
    error: string | null;
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
    // Estado independiente del monitoreo para que el polling no comparta
    // `status` ni el `attempt` del reporte de resultados.
    monitoring: testMonitoringAttempts | null;
    monitoringAttempt: testReportAttemptAnswers | null;
    monitoringStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    monitoringAttemptStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
    monitoringError: string | null;
}


