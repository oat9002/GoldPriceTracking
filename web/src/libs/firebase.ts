import { Analytics, AnalyticsCallOptions, getAnalytics, logEvent } from "firebase/analytics";
import { FirebaseApp, initializeApp } from "firebase/app";
import { getFirestore, Firestore } from "firebase/firestore";

let firebaseApp: FirebaseApp = null;
let firestore: Firestore = null;
let analyticsApp: Analytics = null;

export const eventName = {
    screenView: "screen_view",
    click: "click",
};

// The price collection is public, read-only data. Access is controlled by
// Firestore security rules (see web/firestore.rules), not by a shared login:
// anything in a VITE_* variable ends up in the public JS bundle.
function initializeFirebase(): FirebaseApp {
    if (firebaseApp) {
        return firebaseApp;
    }

    const firebaseConfig = {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
        measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
    };

    firebaseApp = initializeApp(firebaseConfig);

    return firebaseApp;
}

export async function getAnalyticsApp() {
    if (!analyticsApp) {
        analyticsApp = getAnalytics(initializeFirebase());
    }

    return analyticsApp;
}

export async function getDb() {
    if (!firestore) {
        firestore = getFirestore(initializeFirebase());
    }

    return firestore;
}

export async function logAnalyticEvent(
    eventName: string,
    eventParams: { [key: string]: any },
    options: AnalyticsCallOptions = null
) {
    const analytics = await getAnalyticsApp();

    logEvent(analytics, eventName, eventParams, options);
}
