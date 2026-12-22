import path from 'node:path';
import swaggerJsdoc from 'swagger-jsdoc';
import j2s from 'joi-to-swagger';
import { Schemas } from '../middleware/Joi';
import { DATE_CLOSED_REASONS, DATE_STATUSES } from '../models/Date';
import { PLAN_STATUSES } from '../models/Plan';
import { REPORT_REASONS, REPORT_SEVERITIES, REPORT_STATUSES } from '../models/Report';
import { ALERT_STATUSES, ALERT_TYPES } from '../models/SafetyAlert';
import { MAX_TRUSTED_CONTACTS } from '../models/User';
import { config } from './config';

// La documentación de cada endpoint está escrita en un comentario /** @openapi */
// encima de su ruta, en src/routes/. Aquí solo se montan las piezas comunes.

// Los esquemas del body salen de los mismos esquemas de Joi que validan las
// peticiones, así que no se pueden quedar desfasados.
const { swagger: registerInput } = j2s(Schemas.auth.register);
const { swagger: loginInput } = j2s(Schemas.auth.login);
const { swagger: refreshInput } = j2s(Schemas.auth.refresh);
const { swagger: userInput } = j2s(Schemas.user.create);
const { swagger: userUpdateInput } = j2s(Schemas.user.update);
const { swagger: myProfileInput } = j2s(Schemas.user.updateMe);
const { swagger: pushTokenInput } = j2s(Schemas.user.pushToken);
const { swagger: gradeInput } = j2s(Schemas.grade.create);
const { swagger: gradeUpdateInput } = j2s(Schemas.grade.update);
const { swagger: orlaVoteInput } = j2s(Schemas.orla.vote);
const { swagger: dateInput } = j2s(Schemas.date.create);
const { swagger: dateUpdateInput } = j2s(Schemas.date.update);
const { swagger: planInput } = j2s(Schemas.plan.create);
const { swagger: planUpdateInput } = j2s(Schemas.plan.update);
const { swagger: messageInput } = j2s(Schemas.message.create);
const { swagger: blockInput } = j2s(Schemas.block.create);
const { swagger: reportInput } = j2s(Schemas.report.create);
const { swagger: reportReviewInput } = j2s(Schemas.report.review);
const { swagger: safetyAlertInput } = j2s(Schemas.safetyAlert.create);
const { swagger: safetyAlertAttendInput } = j2s(Schemas.safetyAlert.attend);

// Lo que devuelve la API no es igual a lo que se envía: lleva el _id y las fechas que
// pone MongoDB, y el usuario nunca devuelve la contraseña.
const storedFields = {
    _id: { type: 'string', example: '6ab3f2fe9c500204a7d5f80b' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
};

const { password: _password, ...userFields } = registerInput.properties;

// El usuario tal como lo devuelve la API: los datos del registro (sin contraseña), el rol, el perfil
// y el estado de la cuenta (activo y archivado)
const userSchema = {
    type: 'object',
    properties: {
        ...storedFields,
        ...userFields,
        role: { type: 'string', enum: ['user', 'admin'] },
        birthDate: { type: 'string', format: 'date-time' },
        degree: { type: 'string' },
        lookingFor: { type: 'string', maxLength: 100 },
        bio: { type: 'string', maxLength: 500 },
        photo: { type: 'string', description: 'Foto en base64 (data:image/jpeg;base64,...)' },
        active: { type: 'boolean' },
        deleted: { type: 'boolean', description: 'true si el usuario está archivado' },
        deletedAt: { type: 'string', format: 'date-time' }
    }
};

// Un contacto de confianza. Son datos privados: no van dentro del usuario en ninguna respuesta normal
// (select: false en el modelo), solo donde se pidan a propósito
const trustedContactSchema = {
    type: 'object',
    description: `Contacto de confianza para el botón de ayuda. Opcionales, ${MAX_TRUSTED_CONTACTS} como mucho por usuario`,
    properties: {
        name: { type: 'string', maxLength: 100, example: 'Marta Puig (hermana)' },
        email: { type: 'string', format: 'email', example: 'marta.puig@example.com' },
        phone: { type: 'string', maxLength: 20, example: '600 111 222' }
    },
    required: ['name', 'email']
};

// Una respuesta correcta: el esquema de lo que se devuelve y un ejemplo con datos de verdad
const okResponse = (description: string, schema: object, example: object) => ({
    description,
    content: { 'application/json': { schema, example } }
});

// Una respuesta de error: siempre un message, con un ejemplo del mensaje real
const errorResponse = (description: string, message: string) => ({
    description,
    content: {
        'application/json': {
            schema: {
                type: 'object',
                properties: { message: { type: 'string' } }
            },
            example: { message }
        }
    }
});

const userExample = {
    _id: '6ab3f2fe9c500204a7d5f8a3',
    name: 'Laia Puig',
    email: 'laia@example.com',
    role: 'user',
    birthDate: '2003-02-20T00:00:00.000Z',
    degree: 'Grau en Enginyeria Telemàtica',
    lookingFor: 'Tomar algo después de clase',
    bio: 'Siempre en la biblioteca de la EETAC, casi siempre con café.',
    active: true,
    deleted: false,
    createdAt: '2026-11-03T10:00:00.000Z',
    updatedAt: '2026-11-03T10:00:00.000Z'
};

// Un voto de La Orla: from y to llegan con los datos del usuario (populate), no solo con su id
const userSummary = {
    type: 'object',
    properties: { _id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' }, photo: { type: 'string' } }
};

const gradeSchema = {
    type: 'object',
    properties: {
        ...storedFields,
        from: userSummary,
        to: userSummary,
        value: { type: 'string', enum: ['A+', 'F'] }
    }
};

const gradeExample = {
    _id: '6ab3f2fe9c500204a7d5f901',
    from: { _id: '6ab3f2fe9c500204a7d5f8a3', name: 'Laia Puig', email: 'laia@example.com' },
    to: { _id: '6ab3f2fe9c500204a7d5f8a4', name: 'Pau Ferrer', email: 'pau@example.com' },
    value: 'A+',
    createdAt: '2026-11-03T10:00:00.000Z',
    updatedAt: '2026-11-03T10:00:00.000Z'
};

// Una entrada del historial de un Date: un cambio de estado, quién lo hizo y cuándo
const dateEventSchema = {
    type: 'object',
    properties: {
        status: { type: 'string', enum: [...DATE_STATUSES], description: 'El estado al que pasó el Date' },
        by: { type: 'string', description: 'Id de quien hizo el cambio. Si no viene, lo hizo el servidor' },
        reason: { type: 'string', maxLength: 200 },
        at: { type: 'string', format: 'date-time' }
    }
};

// Un Date: users llega con los datos de los dos usuarios; firstTurn es el id del que escribe primero
const dateSchema = {
    type: 'object',
    properties: {
        ...storedFields,
        users: { type: 'array', items: userSummary },
        status: { type: 'string', enum: [...DATE_STATUSES] },
        firstTurn: { type: 'string', description: 'Id del usuario al que le toca escribir primero' },
        expiresAt: { type: 'string', format: 'date-time' },
        extended: { type: 'boolean', description: 'Si ya se ha usado la prórroga' },
        startedAt: { type: 'string', format: 'date-time', description: 'Cuándo pasó a En curso (el primer mensaje)' },
        closedAt: { type: 'string', format: 'date-time' },
        closedReason: { type: 'string', enum: [...DATE_CLOSED_REASONS], description: 'Por qué se cerró' },
        history: { type: 'array', items: dateEventSchema, description: 'Cada cambio de estado, del más antiguo al más nuevo' }
    }
};

const dateExample = {
    _id: '6ab3f2fe9c500204a7d5fa01',
    users: [gradeExample.from, gradeExample.to],
    status: 'pending',
    firstTurn: '6ab3f2fe9c500204a7d5f8a4',
    expiresAt: '2026-11-04T10:00:00.000Z',
    extended: false,
    history: [{ status: 'pending', reason: 'A+ mutuo', at: '2026-11-03T10:00:00.000Z' }],
    createdAt: '2026-11-03T10:00:00.000Z',
    updatedAt: '2026-11-03T10:00:00.000Z'
};

// Una tirada de la ruleta, tal como la devuelve la API (con su _id)
const spinSchema = {
    type: 'object',
    properties: {
        _id: { type: 'string' },
        place: { type: 'string', maxLength: 100 },
        walkingMinutes: { type: 'integer', minimum: 0, maximum: 120 },
        scheduledAt: { type: 'string', format: 'date-time' },
        accepted: { type: 'boolean' }
    }
};

// Un Plan: date llega con el Date y, dentro, los dos usuarios (populate anidado)
const planSchema = {
    type: 'object',
    properties: {
        ...storedFields,
        date: {
            type: 'object',
            properties: {
                _id: { type: 'string' },
                users: { type: 'array', items: userSummary },
                status: { type: 'string', enum: [...DATE_STATUSES] },
                expiresAt: { type: 'string', format: 'date-time' }
            }
        },
        status: { type: 'string', enum: [...PLAN_STATUSES] },
        spins: { type: 'array', items: spinSchema, minItems: 1, maxItems: 3 },
        deleted: { type: 'boolean', description: 'true si el Plan está archivado' },
        deletedAt: { type: 'string', format: 'date-time' }
    }
};

const planExample = {
    _id: '6ab3f2fe9c500204a7d5fb01',
    date: { _id: dateExample._id, users: dateExample.users, status: 'ongoing', expiresAt: '2026-11-06T16:00:00.000Z' },
    status: 'confirmed',
    spins: [
        { _id: '6ab3f2fe9c500204a7d5fc01', place: 'Cafetería de la EETAC', walkingMinutes: 1, scheduledAt: '2026-11-06T10:00:00.000Z', accepted: false },
        {
            _id: '6ab3f2fe9c500204a7d5fc02',
            place: 'Biblioteca del Campus del Baix Llobregat',
            walkingMinutes: 4,
            scheduledAt: '2026-11-07T16:00:00.000Z',
            accepted: true
        }
    ],
    deleted: false,
    createdAt: '2026-11-05T10:00:00.000Z',
    updatedAt: '2026-11-05T10:00:00.000Z'
};

// ---- Modelos del Sprint 2 ----

// Un mensaje del chat de un Date. Los nuevos viajan por socket.io (evento date:message); el historial se
// lee con GET /dates/{dateId}/messages
const messageSchema = {
    type: 'object',
    properties: {
        _id: storedFields._id,
        date: { type: 'string', description: 'Id del Date (la sala del chat)' },
        from: { type: 'string', description: 'Id de quien lo ha escrito' },
        text: { type: 'string', maxLength: 1000 },
        readAt: { type: 'string', format: 'date-time', description: 'Cuándo lo leyó la otra persona' },
        createdAt: storedFields.createdAt
    }
};

const messageExample = {
    _id: '6ab3f2fe9c500204a7d5fd01',
    date: dateExample._id,
    from: gradeExample.to._id,
    text: '¡Hola! Me ha tocado empezar a mí. ¿Qué tal los parciales?',
    createdAt: '2026-11-03T12:00:00.000Z'
};

// Un bloqueo: quién bloquea y a quién. En GET /blocks, blocked llega con los datos de la persona
const blockSchema = {
    type: 'object',
    properties: {
        _id: storedFields._id,
        blocker: { type: 'string', description: 'Id de quien bloquea' },
        blocked: { type: 'string', description: 'Id del usuario bloqueado (en GET /blocks, { _id, name, degree?, photo? })' },
        createdAt: storedFields.createdAt
    }
};

const blockExample = {
    _id: '6ab3f2fe9c500204a7d5fe01',
    blocker: gradeExample.from._id,
    blocked: gradeExample.to._id,
    createdAt: '2026-11-03T12:30:00.000Z'
};

// Un parte sobre un usuario. Solo lo ve el admin, que le pone la gravedad y anota lo que ha hecho
const reportSchema = {
    type: 'object',
    properties: {
        ...storedFields,
        reporter: userSummary,
        reported: userSummary,
        date: { type: 'string', description: 'Id del Date, si el parte se mandó desde un chat' },
        reason: { type: 'string', enum: [...REPORT_REASONS] },
        text: { type: 'string', maxLength: 500 },
        status: { type: 'string', enum: [...REPORT_STATUSES] },
        severity: { type: 'string', enum: [...REPORT_SEVERITIES], description: 'La pone el admin al revisarlo' },
        resolution: { type: 'string', maxLength: 500, description: 'Lo que ha hecho el admin' },
        reviewedBy: { type: 'string', description: 'Id del admin que lo revisó' },
        reviewedAt: { type: 'string', format: 'date-time' }
    }
};

const reportExample = {
    _id: '6ab3f2fe9c500204a7d5ff01',
    reporter: gradeExample.from,
    reported: gradeExample.to,
    date: dateExample._id,
    reason: 'inappropriate',
    text: 'Me ha escrito cosas fuera de lugar nada más abrir el chat.',
    status: 'open',
    createdAt: '2026-11-03T13:00:00.000Z',
    updatedAt: '2026-11-03T13:00:00.000Z'
};

// Una alerta del botón de ayuda. Queda guardado qué admin la atendió y cuándo
const safetyAlertSchema = {
    type: 'object',
    properties: {
        ...storedFields,
        user: userSummary,
        date: { type: 'string', description: 'Id del Date desde el que se pidió ayuda' },
        plan: { type: 'string', description: 'Id del Plan desde el que se pidió ayuda' },
        type: { type: 'string', enum: [...ALERT_TYPES] },
        message: { type: 'string', maxLength: 300 },
        status: { type: 'string', enum: [...ALERT_STATUSES] },
        attendedBy: { type: 'string', description: 'Id del admin que la atendió' },
        attendedAt: { type: 'string', format: 'date-time' }
    }
};

const alertExample = {
    _id: '6ab3f2fe9c500204a7d5ff81',
    user: gradeExample.from,
    date: dateExample._id,
    type: 'sos',
    message: 'Me siento incómoda, ¿podéis llamarme?',
    status: 'open',
    createdAt: '2026-11-03T20:10:00.000Z',
    updatedAt: '2026-11-03T20:10:00.000Z'
};

const swaggerPath = (filePath: string) => filePath.replace(/\\/g, '/');

const swaggerDocument = swaggerJsdoc({
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Studate API',
            version: '1.0.0',
            description: 'API de Studate, proyecto del Grupo 3 de EA (Node.js, Express, TypeScript y MongoDB).'
        },
        servers: [{ url: `http://localhost:${config.server.port}` }],
        tags: [
            { name: 'Health', description: 'Comprobar que la API responde' },
            { name: 'Auth', description: 'Registro, login, renovación del token y logout' },
            { name: 'Users', description: 'Usuarios: el de la sesión, con quién abrir un Date y la gestión de usuarios del backoffice (solo admin)' },
            { name: 'Grades', description: 'Votos de La Orla: A+ o F de un usuario a otro (solo admin)' },
            { name: 'Orla', description: 'La Orla del estudiante: siguiente Expediente, votar, cupo del día y deshacer' },
            {
                name: 'Dates',
                description:
                    'Citas entre dos usuarios que se han dado A+ (el admin ve todas; un usuario, las suyas) y el historial de su chat. Los mensajes en tiempo real van por socket.io (eventos date:join, date:message, date:read, date:updated), con el mismo token en el handshake'
            },
            { name: 'Plans', description: 'Cambio de Aula: los Planes de un Date con las tiradas de la ruleta (solo admin)' },
            { name: 'Blocks', description: 'Bloqueos del estudiante: a quién no quiere volver a ver (ni en La Orla ni en los chats)' },
            { name: 'Reports', description: 'Partes: el estudiante los manda y solo el admin los ve y los revisa, con su gravedad' },
            {
                name: 'Alerts',
                description:
                    'El botón de ayuda: el estudiante pide ayuda y los admin la reciben al momento (socket, eventos alert:new y alert:updated) y la atienden'
            }
        ],
        // Por defecto todas las rutas piden el token (el candado de Swagger).
        // Las rutas públicas lo quitan con security: [] en su comentario @openapi.
        security: [{ bearerAuth: [] }],
        components: {
            // Cómo se envía el token: en la cabecera Authorization: Bearer <token>.
            // En la página de Swagger se pega con el botón Authorize.
            securitySchemes: {
                bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
                // El refresh token va en una cookie HttpOnly que deja el login; la usan /auth/refresh y /auth/logout.
                // Desde la propia página de Swagger funciona sola, porque el navegador la envía.
                // La app del móvil no usa la cookie: manda el refresh token en el body de /auth/refresh.
                refreshCookie: { type: 'apiKey', in: 'cookie', name: 'refreshToken' }
            },
            schemas: {
                RegisterInput: registerInput,
                LoginInput: loginInput,
                RefreshInput: refreshInput,
                UserInput: userInput,
                UserUpdateInput: userUpdateInput,
                MyProfileInput: myProfileInput,
                PushTokenInput: pushTokenInput,
                User: userSchema,
                GradeInput: gradeInput,
                GradeUpdateInput: gradeUpdateInput,
                OrlaVoteInput: orlaVoteInput,
                Grade: gradeSchema,
                DateInput: dateInput,
                DateUpdateInput: dateUpdateInput,
                Date: dateSchema,
                PlanInput: planInput,
                PlanUpdateInput: planUpdateInput,
                Plan: planSchema,
                TrustedContact: trustedContactSchema,
                DateEvent: dateEventSchema,
                MessageInput: messageInput,
                Message: messageSchema,
                BlockInput: blockInput,
                Block: blockSchema,
                ReportInput: reportInput,
                ReportReviewInput: reportReviewInput,
                Report: reportSchema,
                SafetyAlertInput: safetyAlertInput,
                SafetyAlertAttendInput: safetyAlertAttendInput,
                SafetyAlert: safetyAlertSchema
            },
            responses: {
                LoginOk: okResponse(
                    'Sesión iniciada: el access token y el usuario. El refresh token va en la cookie; solo con X-Client: movil va en el JSON',
                    {
                        type: 'object',
                        properties: {
                            token: { type: 'string' },
                            refreshToken: { type: 'string', description: 'Solo si la petición lleva X-Client: movil' },
                            user: userSchema
                        }
                    },
                    { token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', user: userExample }
                ),
                BadCredentials: errorResponse('El email o la contraseña no son correctos', 'Email o contraseña incorrectos'),
                Unauthorized: errorResponse(
                    'Falta el token, ha caducado, no es válido o la cuenta ya no está activa ("Tu cuenta no está activa")',
                    'El token ha caducado'
                ),
                Forbidden: errorResponse('El usuario no tiene el rol necesario', 'Necesitas el rol admin'),
                GradeOne: okResponse('Un voto, con los datos de los dos usuarios', { type: 'object', properties: { grade: gradeSchema } }, { grade: gradeExample }),
                GradeList: okResponse(
                    'Una página de votos y los datos de paginación',
                    {
                        type: 'object',
                        properties: {
                            grades: { type: 'array', items: gradeSchema },
                            total: { type: 'integer', example: 25 },
                            page: { type: 'integer', example: 1 },
                            pages: { type: 'integer', example: 3 }
                        }
                    },
                    { grades: [gradeExample], total: 25, page: 1, pages: 3 }
                ),
                DateOne: okResponse('Un Date, con los datos de los dos usuarios', { type: 'object', properties: { date: dateSchema } }, { date: dateExample }),
                DateList: okResponse(
                    'Una página de Dates y los datos de paginación',
                    {
                        type: 'object',
                        properties: {
                            dates: { type: 'array', items: dateSchema },
                            total: { type: 'integer', example: 4 },
                            page: { type: 'integer', example: 1 },
                            pages: { type: 'integer', example: 1 }
                        }
                    },
                    { dates: [dateExample], total: 4, page: 1, pages: 1 }
                ),
                PlanOne: okResponse('Un Plan, con su Date y los dos usuarios', { type: 'object', properties: { plan: planSchema } }, { plan: planExample }),
                PlanList: okResponse(
                    'Una página de Planes y los datos de paginación',
                    {
                        type: 'object',
                        properties: {
                            plans: { type: 'array', items: planSchema },
                            total: { type: 'integer', example: 2 },
                            page: { type: 'integer', example: 1 },
                            pages: { type: 'integer', example: 1 }
                        }
                    },
                    { plans: [planExample], total: 2, page: 1, pages: 1 }
                ),
                PlanConflict: errorResponse('El Date está cerrado o ya tiene un Plan (también si está archivado)', 'Este Date ya tiene un Plan'),
                PlanArchived: errorResponse('El Plan está archivado: hay que restaurarlo antes', 'El Plan está archivado: restáuralo antes de editarlo'),
                PlanNotArchived: errorResponse('El Plan no está archivado (para eliminarlo, primero se archiva)', 'Archiva el Plan antes de eliminarlo'),
                AlreadyExtended: errorResponse('La prórroga solo se puede usar una vez, y no en un Date cerrado ("Este Date está cerrado")', 'La prórroga de este Date ya se ha usado'),
                GradeConflict: errorResponse('Ese usuario ya ha votado ese perfil (para cambiar la nota, PUT)', 'Este usuario ya ha votado ese perfil'),
                DateConflict: errorResponse('Ya hay un Date entre esos dos usuarios', 'Ya hay un Date entre estos dos usuarios'),
                MessageList: okResponse(
                    'Una página del chat de un Date (la página 1, los más nuevos) y los datos de paginación',
                    {
                        type: 'object',
                        properties: {
                            messages: { type: 'array', items: messageSchema },
                            total: { type: 'integer', example: 4 },
                            page: { type: 'integer', example: 1 },
                            pages: { type: 'integer', example: 1 }
                        }
                    },
                    { messages: [messageExample], total: 4, page: 1, pages: 1 }
                ),
                BlockOne: okResponse(
                    'El bloqueo creado y el Date que se ha cerrado con él (null si no había)',
                    { type: 'object', properties: { block: blockSchema, date: { ...dateSchema, nullable: true } } },
                    { block: blockExample, date: null }
                ),
                BlockList: okResponse(
                    'Mis bloqueos, con los datos de cada persona bloqueada',
                    { type: 'object', properties: { blocks: { type: 'array', items: blockSchema } } },
                    { blocks: [blockExample] }
                ),
                ReportOne: okResponse('Un parte, con los datos de los dos usuarios', { type: 'object', properties: { report: reportSchema } }, { report: reportExample }),
                ReportList: okResponse(
                    'Una página de partes y los datos de paginación',
                    {
                        type: 'object',
                        properties: {
                            reports: { type: 'array', items: reportSchema },
                            total: { type: 'integer', example: 2 },
                            page: { type: 'integer', example: 1 },
                            pages: { type: 'integer', example: 1 }
                        }
                    },
                    { reports: [reportExample], total: 2, page: 1, pages: 1 }
                ),
                AlertOne: okResponse('Una alerta, con los datos de quien pide ayuda', { type: 'object', properties: { alert: safetyAlertSchema } }, { alert: alertExample }),
                AlertCreated: okResponse(
                    'La alerta creada y a cuántos contactos de confianza se ha avisado (0 si no tiene)',
                    { type: 'object', properties: { alert: safetyAlertSchema, contactsNotified: { type: 'integer' } } },
                    { alert: alertExample, contactsNotified: 2 }
                ),
                AlertList: okResponse(
                    'Una página de alertas y los datos de paginación',
                    {
                        type: 'object',
                        properties: {
                            alerts: { type: 'array', items: safetyAlertSchema },
                            total: { type: 'integer', example: 2 },
                            page: { type: 'integer', example: 1 },
                            pages: { type: 'integer', example: 1 }
                        }
                    },
                    { alerts: [alertExample], total: 2, page: 1, pages: 1 }
                ),
                AlreadyBlocked: errorResponse('Ya había un bloqueo a esa persona', 'Ya tienes bloqueada a esta persona'),
                NotArchived: errorResponse('Solo se puede eliminar para siempre un usuario archivado', 'Archiva el usuario antes de eliminarlo'),
                OwnUser: errorResponse('Un admin no puede hacer esto con su propio usuario', 'No puedes hacer esto con tu propio usuario'),
                UserOne: okResponse('Un usuario', { type: 'object', properties: { user: userSchema } }, { user: userExample }),
                UserList: okResponse(
                    'Una página de usuarios y los datos de paginación',
                    {
                        type: 'object',
                        properties: {
                            users: { type: 'array', items: userSchema },
                            total: { type: 'integer', example: 12 },
                            page: { type: 'integer', example: 1 },
                            pages: { type: 'integer', example: 2 }
                        }
                    },
                    { users: [userExample], total: 12, page: 1, pages: 2 }
                ),
                BadRequest: errorResponse('El id de la URL no tiene forma de id de MongoDB', 'userId no es un id válido'),
                InvalidPagination: errorResponse('Los parámetros de paginación o búsqueda no son válidos', '"page" must be greater than or equal to 1'),
                NotFound: errorResponse('No existe ningún recurso con ese id', 'not found'),
                Conflict: errorResponse('Ya existe otro recurso con ese email', 'email ya existe'),
                Unprocessable: errorResponse('El body no cumple el esquema', '"email" is required'),
                ServerError: errorResponse('Error inesperado del servidor', 'Internal server error')
            }
        }
    },
    // __dirname es src/config con npm run dev y build/config con npm start:
    // en los dos casos se leen las rutas, porque al compilar se conservan los comentarios
    apis: [
        swaggerPath(path.join(__dirname, '../routes/*.ts')),
        swaggerPath(path.join(__dirname, '../routes/*.js')),
        swaggerPath(path.join(__dirname, '../server.ts')),
        swaggerPath(path.join(__dirname, '../server.js'))
    ]
});

export default swaggerDocument;
