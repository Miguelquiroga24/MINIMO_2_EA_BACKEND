import express from 'express';
import controller from '../controllers/Users';
import { Schemas, ValidateId, ValidateJoi, ValidateUserList } from '../middleware/Joi';
import { RequireRole } from '../middleware/RequireRole';
import { VerifyToken } from '../middleware/VerifyToken';

// Agrupa las rutas relacionadas con los usuarios.
// /me sirve a cualquier usuario con sesion. El resto es la gestion de usuarios del backoffice:
// cada ruta pasa primero por VerifyToken (401 si no hay un token valido) y despues por
// RequireRole('admin') (403 si el usuario no es admin). Solo entonces se valida la peticion.
const router = express.Router();

/**
 * @openapi
 * /users/me:
 *   get:
 *     tags: [Users]
 *     summary: Devuelve el usuario con sesión
 *     description: El usuario se saca del token (req.user, que rellena VerifyToken), no de la URL.
 *     responses:
 *       200:
 *         description: El usuario con sesión
 *         content:
 *           application/json:
 *             example: { user: { _id: 6ab3f2fe9c500204a7d5f8a3, name: Laia Puig, email: laia@example.com, role: user, degree: Grau en Enginyeria Telemàtica, trustedContacts: [{ name: Marta Puig (hermana), email: marta.puig@example.com }] } }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   put:
 *     tags: [Users]
 *     summary: Edita el perfil del usuario con sesión (Mi perfil)
 *     description: >
 *       El estudiante edita su nombre, su perfil, su foto y sus contactos de confianza (opcionales, 3 como mucho).
 *       Ni el email, ni el rol, ni active: enviarlos responde 422.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/MyProfileInput' }
 *     responses:
 *       200: { $ref: '#/components/responses/UserOne' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       422: { $ref: '#/components/responses/Unprocessable' }
 */

// Devuelve y edita el usuario con sesion a partir de req.user.
// Van antes que /:userId: si no, Express pensaria que "me" es un id
router.get('/me', VerifyToken, controller.readMe);
router.put('/me', VerifyToken, ValidateJoi(Schemas.user.updateMe), controller.updateMe);

/**
 * @openapi
 * /users/me/push-token:
 *   put:
 *     tags: [Users]
 *     summary: Guarda el token push del móvil del usuario con sesión
 *     description: >
 *       La app del móvil lo envía al iniciar sesión, después de que el usuario acepte las notificaciones.
 *       Con él la API le avisa en el móvil, por ejemplo cuando hay match en La Orla. Si ese móvil tenía
 *       sesión con otra cuenta, el token se le quita a la otra.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/PushTokenInput' }
 *     responses:
 *       204:
 *         description: Token guardado
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       422: { $ref: '#/components/responses/Unprocessable' }
 *   delete:
 *     tags: [Users]
 *     summary: Quita el token push del móvil
 *     description: La app lo llama al cerrar sesión, para que a ese móvil no le lleguen más avisos de esta cuenta.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/PushTokenInput' }
 *     responses:
 *       204:
 *         description: Token quitado (también si no estaba)
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       422: { $ref: '#/components/responses/Unprocessable' }
 */

// El token push del movil. Tambien van antes que /:userId
router.put('/me/push-token', VerifyToken, ValidateJoi(Schemas.user.pushToken), controller.savePushToken);
router.delete('/me/push-token', VerifyToken, ValidateJoi(Schemas.user.pushToken), controller.removePushToken);

/**
 * @openapi
 * /users/directory:
 *   get:
 *     tags: [Users]
 *     summary: Usuarios con los que se puede abrir un Date
 *     description: >
 *       Cualquier usuario con sesión. Los demás usuarios normales activos, ordenados por nombre, solo con su nombre,
 *       su titulación y su foto.
 *     responses:
 *       200:
 *         description: Los usuarios
 *         content:
 *           application/json:
 *             example: { users: [{ _id: 6ab3f2fe9c500204a7d5f8a3, name: Laia Puig, degree: Grau en Enginyeria Telemàtica }] }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */

// Con quien se puede abrir un Date. Tambien va antes que /:userId
router.get('/directory', VerifyToken, controller.readDirectory);

/**
 * @openapi
 * /users:
 *   get:
 *     tags: [Users]
 *     summary: Lista los usuarios (backoffice)
 *     description: >
 *       Una página de usuarios ordenados por nombre. El admin ve también a los inactivos; los archivados
 *       salen solo con archived=true.
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *         description: Número de página
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 10 }
 *         description: Número de usuarios por página
 *       - in: query
 *         name: search
 *         schema: { type: string, maxLength: 100 }
 *         description: Buscar por nombre o email
 *       - in: query
 *         name: role
 *         schema: { type: string, enum: [user, admin] }
 *         description: Solo los usuarios de este rol
 *       - in: query
 *         name: active
 *         schema: { type: boolean }
 *         description: true para ver solo los activos, false para ver solo los inactivos
 *       - in: query
 *         name: degree
 *         schema: { type: string, maxLength: 100 }
 *         description: Solo los de esta titulación (el texto entero, por ejemplo Grau en Enginyeria Telemàtica)
 *       - in: query
 *         name: archived
 *         schema: { type: boolean, default: false }
 *         description: true para ver solo los archivados
 *     responses:
 *       200: { $ref: '#/components/responses/UserList' }
 *       400: { $ref: '#/components/responses/InvalidPagination' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       500: { $ref: '#/components/responses/ServerError' }
 */

// Ruta para obtener una pagina de usuarios con sus filtros
router.get('/', VerifyToken, RequireRole('admin'), ValidateUserList, controller.listUsers);

/**
 * @openapi
 * /users/{userId}:
 *   get:
 *     tags: [Users]
 *     summary: Devuelve un usuario (backoffice)
 *     description: También si está inactivo o archivado.
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
 *         example: 6ab3f2fe9c500204a7d5f8a3
 *     responses:
 *       200: { $ref: '#/components/responses/UserOne' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */

// Ruta para buscar un usuario usando su ID
router.get('/:userId', VerifyToken, RequireRole('admin'), ValidateId('userId'), controller.readUser);

/**
 * @openapi
 * /users:
 *   post:
 *     tags: [Users]
 *     summary: Crea un usuario (backoffice)
 *     description: A diferencia del registro, el admin puede elegir el rol y si el usuario está activo.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/UserInput' }
 *     responses:
 *       201: { $ref: '#/components/responses/UserOne' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *       422: { $ref: '#/components/responses/Unprocessable' }
 *       500: { $ref: '#/components/responses/ServerError' }
 */

// Ruta para crear un usuario. Primero se comprueba el body con Joi
router.post('/', VerifyToken, RequireRole('admin'), ValidateJoi(Schemas.user.create), controller.createUser);

/**
 * @openapi
 * /users/{userId}:
 *   put:
 *     tags: [Users]
 *     summary: Edita un usuario, su rol y si está activo (backoffice)
 *     description: >
 *       La contraseña no se cambia desde aquí. Un usuario archivado no se puede editar (404): primero hay que
 *       restaurarlo. Un admin no puede cambiarse su propio rol ni desactivarse (403).
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/UserUpdateInput' }
 *     responses:
 *       200: { $ref: '#/components/responses/UserOne' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/OwnUser' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *       422: { $ref: '#/components/responses/Unprocessable' }
 */

// Ruta para editar un usuario
router.put('/:userId', VerifyToken, RequireRole('admin'), ValidateId('userId'), ValidateJoi(Schemas.user.update), controller.updateUser);

/**
 * @openapi
 * /users/{userId}/archive:
 *   post:
 *     tags: [Users]
 *     summary: Archiva un usuario (borrado lógico, backoffice)
 *     description: >
 *       El usuario no se elimina: se marca como archivado (deleted y deletedAt) y ya no puede iniciar sesión.
 *       Se puede restaurar. Un admin no puede archivarse a sí mismo (403).
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
 *     responses:
 *       200: { $ref: '#/components/responses/UserOne' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/OwnUser' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */

// Ruta para archivar un usuario
router.post('/:userId/archive', VerifyToken, RequireRole('admin'), ValidateId('userId'), controller.archiveUser);

/**
 * @openapi
 * /users/{userId}/restore:
 *   post:
 *     tags: [Users]
 *     summary: Restaura un usuario archivado (backoffice)
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
 *     responses:
 *       200: { $ref: '#/components/responses/UserOne' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */

// Ruta para restaurar un usuario archivado
router.post('/:userId/restore', VerifyToken, RequireRole('admin'), ValidateId('userId'), controller.restoreUser);

/**
 * @openapi
 * /users/{userId}:
 *   delete:
 *     tags: [Users]
 *     summary: Elimina un usuario para siempre (borrado físico, backoffice)
 *     description: >
 *       Solo se puede eliminar un usuario archivado (si no, 409). No se puede deshacer: se borran también
 *       sus votos de La Orla, sus Dates (con sus Planes y mensajes), sus bloqueos, sus partes y sus alertas. Un admin no puede eliminarse a sí mismo (403).
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
 *     responses:
 *       204:
 *         description: Usuario eliminado
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/OwnUser' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/NotArchived' }
 */

// Ruta para eliminar un usuario para siempre
router.delete('/:userId', VerifyToken, RequireRole('admin'), ValidateId('userId'), controller.deleteUser);

export = router;
