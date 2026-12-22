# AI_LOG · Examen Mínimo 2

Herramienta: Claude (Anthropic). Modelo: Claude Sonnet 5.5, esfuerzo medio.

Ejercicio: notificaciones push con Firebase Cloud Messaging (FCM), por ejemplo cuando hay match. Solo en la app
del movil (en principio en web no es necesario, de momento). Rama feat/notificaciones-push en el back y en el front, salida de develop.

## 1. Plan y como encaja FCM con Expo

- **Pregunta:** como meter push con FCM en el proyecto tal y como esta, con la app en Expo y probandola en un iPhone
- **Prompt:** "hay que hacer notificaciones push con firebase cloud messaging, el ejemplo es avisar cuando hay
  match en la orla. solo el movil, la web no la tocaremos. Mira el back (OrlaService.vote y openDateIfMutual, que es
  donde se abre el Date) y apps/movil con expo-router. yo lo probare con expo go en un iphone, asi que piensa
  como sacar el token en ese caso y en android compilado con fcm. Dime que piezas van en back, packages/shared
  y apps/movil y en que orden, sin codigo todavia"
- **Incoherencias:** el plan mandaba todo por FCM directo, pero en expo go el token no es de nuestra app (la app
  que corre es expo go) y en iphone va por APNs, no por FCM. Tambien metia las llamadas a la api dentro de
  apps/movil en vez de en el userService de shared
- **Solución:** dos tipos de token. Los de FCM (android con la app compilada) se mandan con firebase-admin y los
  ExponentPushToken[...] por el servicio de push de expo. savePushToken y removePushToken van en
  packages/shared/src/services/user.service.ts como el resto de llamadas

## 2. Card con gherkin

- **Pregunta:** la card de la funcionalidad con los criterios de aceptacion
- **Prompt:** "crea la card con historia de usuario y criterios en gherkin (# language: es) con el mismo formato
  que las H del backend, la H13 de diego por ejemplo. escenarios: llega el aviso al que voto primero, el que
  vota segundo no lo recibe porque ya ve la pantalla del match, sin permiso no llega nada pero el match se
  crea igual, al cerrar sesion deja de llegar y al tocar el aviso se abre el chat del Date. estimacion y
  responsable al final"
- **Incoherencias:** los escenarios venian con pasos tecnicos (la api responde 204, se guarda el token) y en
  las del grupo los pasos son lo que ve el usuario
- **Solución:** pasos desde el punto de vista del estudiante con Antecedentes de sesion iniciada y permiso
  aceptado. Es la H14, issue #17 del backend

## 3. Token push en el usuario

- **Pregunta:** donde guardar el token del movil y las rutas para guardarlo y quitarlo
- **Prompt:** "en User un campo pushTokens: [String] con select: false como el password, que no salga en
  GET /users/me. rutas PUT y DELETE /users/me/push-token con VerifyToken y ValidateJoi, antes de /:userId que
  si no se las come. body { token }, responden 204 y 422 si el token no es valido. en UserService con $addToSet
  y $pull, y documentalo en swagger con j2s como los demas schemas"
- **Incoherencias:** si en el mismo movil cierras sesion y entras con otra cuenta el token se quedaba en las
  dos y le llegaban los avisos de la otra persona. El joi solo aceptaba ExponentPushToken[...] y los de FCM
  no tienen ese formato
- **Solución:** savePushToken primero hace updateMany con $pull del token en los demas usuarios y luego
  $addToSet en el suyo. La regex de Schemas.user.pushToken acepta los de expo y los de FCM ([\w:-]{100,}),
  con max(4096)

## 4. Aviso cuando hay match

- **Pregunta:** a quien mandar el aviso y que pasa si falla el envio
- **Prompt:** "cuando vote() abre el Date (A+ de dos usuarios ) que llame a notifyMatch de un PushService nuevo. el aviso
  solo para el que dio el A+ primero, que es el to del voto. que no se espere el envio, si expo o fcm fallan
  el voto tiene que devolver 201 igual. title 'Tienes un match!', el nombre del otro en el body y en data
  type: 'match' y el dateId para abrirlo desde el movil"
- **Incoherencias:** lo hacia con await dentro de vote, asi que un timeout de expo retrasaba el voto. Y no
  limpiaba los tokens muertos (DeviceNotRegistered)
- **Solución:** notifyMatch(...).catch(() => undefined) sin await. sendToUser nunca lanza, solo loguea, y hace
  $pull de los tokens que expo o fcm dicen que ya no existen

## 5. Probarlo en el iphone con expo go

- **Pregunta:** por que expo go no saca token y no conecta con el pc
- **Prompt:** "getExpoPushTokenAsync peta pidiendo projectId y con el wifi de la uni el iphone no llega al
  metro (timeout). como lo arreglo sin cambiar el codigo de la app? el EXPO_PUBLIC_API_URL tiene que apuntar
  a la ip del pc"
- **Incoherencias:** proponia usar --tunnel, que necesita ngrok y otra cuenta, y pasarle el projectId a mano en
  el codigo
- **Solución:** la red de la uni aisla los dispositivos, asi que el pc va por la zona wifi del iphone. Proyecto
  en expo con extra.eas.projectId en app.json y se lee con Constants.expoConfig. npx expo login con la misma
  cuenta que expo go. Con otro usuario dando A+ por fetch llega el aviso con el movil bloqueado

## 6. Envio por FCM con firebase-admin

- **Pregunta:** que la api hable con FCM de verdad sin subir las credenciales
- **Prompt:** "ahora FCM directo. proyecto de firebase con la app android edu.upc.studate, firebase-admin en el
  back y en PushService separar los tokens: los de expo como ya esta y los demas con
  getMessaging().sendEachForMulticast, android priority high. la clave de la cuenta de servicio fuera del repo,
  su ruta en FIREBASE_SERVICE_ACCOUNT en config.ts y en el .env.example comentada. si no esta la variable que la
  api arranque igual"
- **Incoherencias:** inicializaba firebase al importar el servicio, asi que sin la variable la api no arrancaba.
  Y ponia la clave dentro de src/config
- **Solución:** getFirebaseApp() perezoso que solo avisa en el log si falta la variable. Los tokens invalidos de
  fcm (messaging/registration-token-not-registered) tambien se borran. Comprobado con send(..., true) en dryRun
  que firebase acepta las credenciales. La variable tambien va en la tabla del README

## 7. Permiso y token en el movil

- **Pregunta:** pedir permiso y mandar el token al iniciar sesion, y quitarlo al cerrar
- **Prompt:** "en apps/movil un src/config/notificaciones.ts con setNotificationHandler y activarNotificaciones():
  nada en web ni en simulador (expo-device), canal default en android, pedir permiso y si lo da sacar el token
  y llamar a userService.savePushToken. en android compilado getDevicePushTokenAsync (fcm) y en expo go
  getExpoPushTokenAsync. se llama desde el _layout cuando hay user. cerrarSesion() que quite el token y luego
  authService.logout, y los dos botones de salir que lo usen"
- **Incoherencias:** para saber si esta en expo go miraba appOwnership, que esta deprecated. Y queria subir el
  google-services.json al repo dentro de apps/movil
- **Solución:** Constants.executionEnvironment === ExecutionEnvironment.StoreClient. El google-services.json se
  queda fuera y lo añade un app.config.js desde GOOGLE_SERVICES_JSON del .env, android.package en app.json

## 8. Abrir el Date al tocar el aviso

- **Pregunta:** que al tocar la notificacion se abra el chat del Date y no solo la app
- **Prompt:** "con useLastNotificationResponse en el _layout del movil: si data.type es 'match' ir a
  /dates/[dateId] (typedRoutes). tiene que funcionar con la app cerrada, cuando aun se esta recuperando la
  sesion con el refresh token"
- **Incoherencias:** navegaba nada mas montar el layout, antes de restoreSession, y el guard lo mandaba al login.
  Ademas cada vez que se volvia a renderizar el layout se abria el Date otra vez
- **Solución:** el efecto espera a listo y a user, y despues de router.push hace
  clearLastNotificationResponse(). Probado en el iphone: al tocar el aviso se abre el chat con Clara
