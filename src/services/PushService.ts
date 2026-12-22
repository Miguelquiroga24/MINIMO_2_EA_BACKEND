import Logging from '../library/Logging';
import User from '../models/User';

// Notificaciones push al movil. La app guarda en el usuario el token que le da Expo en el telefono
// (PUT /users/me/push-token) y aqui se le envia el aviso al servicio de push de Expo, que lo entrega:
// en Android a traves de Firebase Cloud Messaging (FCM) y en iPhone a traves del servicio de Apple.
// Asi la API no necesita las claves de Firebase ni las de Apple: las tiene el proyecto de Expo.

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

// Lo que se ve en la notificacion. data viaja con ella y la app lo lee al tocarla (por ejemplo, que Date abrir)
interface PushMessage {
    title: string;
    body: string;
    data?: Record<string, string>;
}

// Lo que responde Expo por cada mensaje (el "ticket"). Si el token ya no vale (han desinstalado la app),
// status es error y details.error es DeviceNotRegistered
interface PushTicket {
    status: 'ok' | 'error';
    message?: string;
    details?: { error?: string };
}

// Envia un aviso a todos los moviles del usuario. Nunca lanza un error: si el envio falla, se apunta en
// el log y ya esta. Un aviso que no llega no puede hacer fallar el voto de La Orla
export const sendToUser = async (userId: string, message: PushMessage) => {
    try {
        // Los tokens no salen en las consultas (select: false), hay que pedirlos a proposito
        const user = await User.findById(userId).select('+pushTokens');
        const tokens = user?.pushTokens ?? [];

        if (tokens.length === 0) {
            return;
        }

        const response = await fetch(EXPO_PUSH_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(tokens.map((to) => ({ to, sound: 'default', ...message })))
        });

        if (!response.ok) {
            Logging.warning(`Push: Expo ha respondido ${response.status}`);
            return;
        }

        // Expo devuelve un ticket por token, en el mismo orden. Los tokens que ya no valen se quitan
        const { data: tickets } = (await response.json()) as { data: PushTicket[] };
        const invalid = tokens.filter((_token, i) => tickets[i]?.details?.error === 'DeviceNotRegistered');

        if (invalid.length > 0) {
            await User.updateOne({ _id: userId }, { $pull: { pushTokens: { $in: invalid } } });
        }

        tickets.forEach((ticket) => {
            if (ticket.status === 'error') {
                Logging.warning(`Push: ${ticket.message}`);
            }
        });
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

export default { sendToUser, notifyMatch };
