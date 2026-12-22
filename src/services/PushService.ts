import { cert, initializeApp } from 'firebase-admin/app';
import type { App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

import { config } from '../config/config';
import Logging from '../library/Logging';
import User from '../models/User';

// Notificaciones push al movil. La app guarda en el usuario el token push del telefono
// (PUT /users/me/push-token) y aqui se le envia el aviso. Hay dos tipos de token:
//   - el de Firebase Cloud Messaging (FCM), que da un Android con la app compilada: se envia directamente
//     a FCM con firebase-admin y las credenciales del proyecto de Firebase (FIREBASE_SERVICE_ACCOUNT)
//   - el de Expo (ExponentPushToken[...]), que da la app abierta en Expo Go: se envia al servicio de push
//     de Expo, que lo entrega (en Android tambien a traves de FCM, en iPhone a traves de Apple)

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

// Lo que se ve en la notificacion. data viaja con ella y la app lo lee al tocarla (por ejemplo, que Date abrir)
interface PushMessage {
    title: string;
    body: string;
    data?: Record<string, string>;
}

// Lo que responde Expo por cada mensaje (el "ticket"). Si el token ya no vale, details.error es DeviceNotRegistered
interface ExpoTicket {
    status: 'ok' | 'error';
    message?: string;
    details?: { error?: string };
}

export const isExpoToken = (token: string) => /^Expo(nent)?PushToken\[.+\]$/.test(token);

// firebase-admin se inicia una sola vez, la primera vez que hace falta. Sin FIREBASE_SERVICE_ACCOUNT en el
// .env no se inicia (null): la API funciona igual, solo que los tokens de FCM no reciben avisos
let firebaseApp: App | null | undefined;

const getFirebaseApp = () => {
    if (firebaseApp === undefined) {
        const serviceAccount = config.firebase.serviceAccount;

        if (serviceAccount) {
            firebaseApp = initializeApp({ credential: cert(serviceAccount) });
        } else {
            Logging.warning('Push: falta FIREBASE_SERVICE_ACCOUNT en el .env, no se envian avisos por FCM');
            firebaseApp = null;
        }
    }

    return firebaseApp;
};

// Envia el aviso a tokens de FCM. Devuelve los tokens que FCM dice que ya no existen (app desinstalada)
const sendWithFcm = async (tokens: string[], message: PushMessage) => {
    const app = getFirebaseApp();

    if (!app || tokens.length === 0) {
        return [];
    }

    const result = await getMessaging(app).sendEachForMulticast({
        tokens,
        notification: { title: message.title, body: message.body },
        data: message.data,
        android: { priority: 'high' }
    });

    result.responses.forEach((response) => {
        if (response.error) {
            Logging.warning(`Push FCM: ${response.error.code}`);
        }
    });

    return tokens.filter((_token, i) => result.responses[i].error?.code === 'messaging/registration-token-not-registered');
};

// Envia el aviso a tokens de Expo. Devuelve los tokens que Expo dice que ya no valen
const sendWithExpo = async (tokens: string[], message: PushMessage) => {
    if (tokens.length === 0) {
        return [];
    }

    const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(tokens.map((to) => ({ to, sound: 'default', ...message })))
    });

    if (!response.ok) {
        Logging.warning(`Push Expo: ha respondido ${response.status}`);
        return [];
    }

    // Expo devuelve un ticket por token, en el mismo orden
    const { data: tickets } = (await response.json()) as { data: ExpoTicket[] };

    tickets.forEach((ticket) => {
        if (ticket.status === 'error') {
            Logging.warning(`Push Expo: ${ticket.message}`);
        }
    });

    return tokens.filter((_token, i) => tickets[i]?.details?.error === 'DeviceNotRegistered');
};

// Envia un aviso a todos los moviles del usuario. Nunca lanza un error: si el envio falla, se apunta en
// el log y ya esta. Un aviso que no llega no puede hacer fallar el voto de La Orla
export const sendToUser = async (userId: string, message: PushMessage) => {
    try {
        // Los tokens no salen en las consultas (select: false), hay que pedirlos a proposito
        const user = await User.findById(userId).select('+pushTokens');
        const tokens = user?.pushTokens ?? [];

        const [invalidFcm, invalidExpo] = await Promise.all([
            sendWithFcm(tokens.filter((token) => !isExpoToken(token)), message),
            sendWithExpo(tokens.filter(isExpoToken), message)
        ]);

        // Los tokens que ya no valen se quitan, para no volver a intentarlo
        const invalid = [...invalidFcm, ...invalidExpo];

        if (invalid.length > 0) {
            await User.updateOne({ _id: userId }, { $pull: { pushTokens: { $in: invalid } } });
        }
    } catch (error) {
        Logging.error(error);
    }
};

// El aviso del match: a "to" (la persona que ya habia dado A+ y no esta mirando la pantalla) se le dice
// quien le ha devuelto el A+. Quien acaba de votar ya ve la pantalla del match en la app
export const notifyMatch = async (from: string, to: string, dateId: string) => {
    const sender = await User.findById(from).select('name');

    await sendToUser(to, {
        title: '¡Tienes un match!',
        body: `${sender?.name ?? 'Alguien'} también te ha puesto un A+. Ya tenéis un Date abierto`,
        data: { type: 'match', dateId }
    });
};

export default { sendToUser, notifyMatch, isExpoToken };
